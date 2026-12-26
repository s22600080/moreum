"""모름도 괜찮아 서버. 화면 파일을 내주고, 잠긴 기록을 보관한다. 기록의 내용은 읽을 수 없다."""
import hashlib
import html
import hmac
import os
import re
import secrets
import time
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .db import Store

SRC = Path(__file__).parent.parent / "src"
MAX_BODY = 3_000_000
CREATE_PER_HOUR = 10
TOKEN = re.compile(r"Bearer ([0-9a-f]{64})")
BLOB = r"^[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]+={0,2}$"
HEADERS = {
    "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; "
    "font-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
}


class NewVault(BaseModel):
    blob: str = Field(pattern=BLOB, max_length=MAX_BODY)


class Update(NewVault):
    base: int = Field(ge=1)


class LimitBody:
    """본문을 끝까지 받기 전에 크기를 센다. Content-Length가 없거나 거짓이어도 막는다."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] in ("GET", "HEAD"):
            return await self.app(scope, receive, send)
        parts, size = [], 0
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            size += len(message.get("body", b""))
            if size > MAX_BODY:
                return await JSONResponse({"detail": "기록이 너무 커요."}, 413)(scope, receive, send)
            parts.append(message.get("body", b""))
            if not message.get("more_body"):
                break
        sent = False

        async def replay():
            nonlocal sent
            if sent:
                return await receive()
            sent = True
            return {"type": "http.request", "body": b"".join(parts), "more_body": False}

        await self.app(scope, replay, send)


def client_address(request: Request, trust_proxy: bool) -> str:
    """프록시 뒤에서는 프록시가 덧붙인 맨 오른쪽 주소만 믿는다. 왼쪽 값은 보내는 사람이 꾸밀 수 있다."""
    if trust_proxy:
        last = request.headers.get("x-forwarded-for", "").rsplit(",", 1)[-1].strip()
        if last:
            return last
    return request.client.host if request.client else "?"


def kept_salt(file: Path) -> bytes:
    """다시 켜도 같은 값을 써서, 재시작으로 시간당 만들기 제한이 풀리지 않게 한다."""
    file.parent.mkdir(parents=True, exist_ok=True)
    try:
        with open(os.open(file, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "wb") as f:
            f.write(secrets.token_bytes(32))
    except FileExistsError:
        pass
    value = file.read_bytes()
    return value if len(value) == 32 else secrets.token_bytes(32)


def create_app(db_path: str | None = None) -> FastAPI:
    path = db_path or os.environ.get("MOREUM_DB", "data/moreum.db")
    trust_proxy = os.environ.get("TRUST_PROXY") == "1"
    contact = os.environ.get("CONTACT_EMAIL", "").strip()
    salt = kept_salt(Path(path).parent / "salt")  # 주소는 원문으로 남기지 않는다

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.store = Store(path)
        yield

    app = FastAPI(title="모름도 괜찮아", version="1.0.0", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)

    @app.middleware("http")
    async def headers(request: Request, call_next):
        response = await call_next(request)
        response.headers.update(HEADERS)
        response.headers["Cache-Control"] = "no-store" if request.url.path.startswith("/api/") else "no-cache"
        return response

    app.add_middleware(LimitBody)

    def store(request: Request) -> Store:
        return request.app.state.store

    def owner(authorization: str = Header(default="")) -> str:
        m = TOKEN.fullmatch(authorization)
        if not m:
            raise HTTPException(401, "열쇠가 필요해요.")
        return hashlib.sha256(m[1].encode()).hexdigest()

    @app.get("/api/health")
    def health(db: Store = Depends(store)):
        db.ping()
        return {"service": "moreum", "status": "ok"}

    @app.post("/api/vault", status_code=201)
    def create(body: NewVault, request: Request, me: str = Depends(owner), db: Store = Depends(store)):
        address = client_address(request, trust_proxy)
        who = hmac.new(salt, address.encode(), "sha256").hexdigest()
        result = db.create(me, body.blob, who, int(time.time()), CREATE_PER_HOUR)
        if result == "limited":
            raise HTTPException(429, "잠시 뒤에 다시 해주세요.")
        if result == "exists":
            raise HTTPException(409, "이미 있는 보관함이에요.")
        return {"rev": 1}

    @app.get("/api/vault")
    def read(me: str = Depends(owner), db: Store = Depends(store)):
        row = db.get(me)
        if not row:
            raise HTTPException(404, "보관함이 없어요.")
        return {"blob": row[0], "rev": row[1]}

    @app.put("/api/vault")
    def update(body: Update, me: str = Depends(owner), db: Store = Depends(store)):
        rev = db.put(me, body.blob, body.base)
        if rev is None:
            raise HTTPException(404, "보관함이 없어요.")
        if rev == "conflict":
            raise HTTPException(409, "다른 기기가 먼저 저장했어요.")
        return {"rev": rev}

    @app.delete("/api/vault")
    def remove(me: str = Depends(owner), db: Store = Depends(store)):
        if not db.delete(me):
            raise HTTPException(404, "보관함이 없어요.")
        return {"ok": True}

    @app.get("/privacy.html", response_class=HTMLResponse)
    def privacy():
        page = (SRC / "privacy.html").read_text("utf-8")
        mail = html.escape(contact) if re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", contact) else ""
        return page.replace("<!--CONTACT-->", f'<a href="mailto:{mail}">{mail}</a>' if mail else "아직 정해지지 않았습니다.")

    fonts = SRC.parent / "dist" / "fonts"
    if fonts.is_dir():
        app.mount("/fonts", StaticFiles(directory=fonts), name="fonts")
    app.mount("/", StaticFiles(directory=SRC, html=True), name="site")
    return app


app = create_app()
