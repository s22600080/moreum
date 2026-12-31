"""src/를 파일 하나(dist/index.html)로 합친다. Vercel에 올리거나 서버 없이 열 때 쓴다."""
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).parent
SRC = ROOT / "src"


STYLE = '<link rel="stylesheet" href="style.css">'


def build() -> Path:
    css = "<style>\n" + (SRC / "style.css").read_text("utf-8") + "</style>"
    html = (SRC / "index.html").read_text("utf-8")
    html = html.replace(STYLE, css)
    html = re.sub(r'<script src="([\w.]+)"></script>', lambda m: "<script>\n" + (SRC / m[1]).read_text("utf-8") + "</script>", html)
    out = ROOT / "dist" / "index.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(html, "utf-8")
    shutil.copy(SRC / "og.jpg", out.parent / "og.jpg")
    privacy = (SRC / "privacy.html").read_text("utf-8").replace(STYLE, css)
    privacy = re.sub(r'<script src="([\w.]+)"></script>', lambda m: "<script>\n" + (SRC / m[1]).read_text("utf-8") + "</script>", privacy)
    # 저장소가 비공개라 공개 저장소의 이슈를 문의처로 쓴다. 이메일이 정해지면 여기만 바꾼다.
    privacy = privacy.replace("<!--CONTACT-->", '<a href="https://github.com/s22600080/bbok-alarm/issues">GitHub 이슈</a>에 제목을 \'모름도 괜찮아 문의\'로 남겨 주세요. 누구나 볼 수 있는 곳이니 이름이나 건강 이야기 같은 개인적인 내용은 적지 말아 주세요.')
    (out.parent / "privacy.html").write_text(privacy, "utf-8")
    return out


FONTS = {"gowun-batang": ["700"], "ibm-plex-sans-kr": ["400", "500", "700"]}


def build_fonts() -> Path:
    """글꼴을 dist/fonts에 담는다. 구글에 접속하지 않게 한다. 글꼴을 바꿀 때만: npm i --prefix android/fonts && python build.py fonts"""
    out = ROOT / "dist" / "fonts"
    shutil.rmtree(out, ignore_errors=True)
    out.mkdir(parents=True)
    css = ""
    for name, weights in FONTS.items():
        src = ROOT / "android/fonts/node_modules/@fontsource" / name
        for w in weights:
            rules = re.sub(r",\s*url\([^)]*\.woff\) format\('woff'\)", "", (src / f"{w}.css").read_text("utf-8"))
            for f in re.findall(r"url\(\./files/([^)]+)\)", rules):
                shutil.copy(src / "files" / f, out / f)
            css += rules.replace("./files/", "./")
    (out / "fonts.css").write_text(css, "utf-8")
    return out


def build_app() -> Path:
    """안드로이드 앱에 넣을 것(android/site). dist를 글꼴까지 그대로 옮긴다."""
    build()
    site = ROOT / "android" / "site"
    shutil.rmtree(site, ignore_errors=True)
    shutil.copytree(ROOT / "dist", site)
    return site


if __name__ == "__main__":
    print({"app": build_app, "fonts": build_fonts}.get("".join(sys.argv[1:]), build)())
