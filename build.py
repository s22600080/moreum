"""src/를 파일 하나(dist/index.html)로 합친다. Vercel에 올리거나, Claude에 올리거나, 서버 없이 열 때 쓴다."""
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
    # 서버가 없는 곳에서는 이어보기가 꺼지므로 서버로 보내는 것이 없다
    privacy = (SRC / "privacy.html").read_text("utf-8").replace(STYLE, css)
    privacy = re.sub(r"<!--SERVER-->.*?<!--/SERVER-->", "<article><p><strong>서버로 보내지 않아요</strong></p><p>이 주소에서는 '이어보기'가 꺼져 있습니다. 누른 답과 적은 글은 이 브라우저 밖으로 나가지 않습니다. 사이트를 놓은 회사(Vercel)가 운영을 위해 접속 기록을 가질 수 있습니다.</p></article>", privacy, flags=re.S)
    privacy = privacy.replace("이 기기와 서버의 기록을 지웁니다. 서버의 백업에는 백업을 지울 때까지 잠긴 채로 남을 수 있습니다. 열쇠를 잃어버리면 누구의 기록인지 알 수 없어 대신 지워 드리지 못합니다.", "이 기기의 기록을 지웁니다. 브라우저의 사이트 자료를 지워도 됩니다.")
    # 저장소가 비공개라 공개 저장소의 이슈를 문의처로 쓴다. 이메일이 정해지면 여기만 바꾼다.
    privacy = privacy.replace("<!--CONTACT-->", '<a href="https://github.com/s22600080/bbok-alarm/issues">GitHub 이슈</a>에 제목을 \'모름도 괜찮아 문의\'로 남겨 주세요. 누구나 볼 수 있는 곳이니 이름이나 건강 이야기 같은 개인적인 내용은 적지 말아 주세요.')
    (out.parent / "privacy.html").write_text(privacy, "utf-8")
    return out


FONTS = {"gowun-batang": ["700"], "ibm-plex-sans-kr": ["400", "500", "700"]}


def build_app() -> Path:
    """안드로이드 앱에 넣을 것(android/site). 글꼴까지 안에 담아 인터넷 없이 열린다. 먼저 npm i --prefix android/fonts"""
    build()
    site = ROOT / "android" / "site"
    shutil.rmtree(site, ignore_errors=True)
    shutil.copytree(ROOT / "dist", site)
    css = ""
    for name, weights in FONTS.items():
        src = ROOT / "android/fonts/node_modules/@fontsource" / name
        for w in weights:
            rules = re.sub(r",\s*url\([^)]*\.woff\) format\('woff'\)", "", (src / f"{w}.css").read_text("utf-8"))
            for f in re.findall(r"url\(\./files/([^)]+)\)", rules):
                (site / "fonts").mkdir(exist_ok=True)
                shutil.copy(src / "files" / f, site / "fonts" / f)
            css += rules.replace("./files/", "/fonts/")
    page = (site / "index.html").read_text("utf-8")
    page, n = re.subn(r'<link rel="stylesheet" href="https://fonts\.googleapis\.com[^>]*>', '<link rel="stylesheet" href="/fonts/fonts.css">', page)
    assert n == 1
    (site / "index.html").write_text(page, "utf-8")
    (site / "fonts" / "fonts.css").write_text(css, "utf-8")
    return site


if __name__ == "__main__":
    print(build_app() if sys.argv[1:] == ["app"] else build())
