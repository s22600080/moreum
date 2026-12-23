"""src/를 파일 하나(dist/index.html)로 합친다. Claude에 올리거나 서버 없이 열 때 쓴다."""
import re
from pathlib import Path

ROOT = Path(__file__).parent
SRC = ROOT / "src"


def build() -> Path:
    html = (SRC / "index.html").read_text("utf-8")
    html = html.replace('<link rel="stylesheet" href="style.css">', "<style>\n" + (SRC / "style.css").read_text("utf-8") + "</style>")
    html = re.sub(r'<script src="([\w.]+)"></script>', lambda m: "<script>\n" + (SRC / m[1]).read_text("utf-8") + "</script>", html)
    out = ROOT / "dist" / "index.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(html, "utf-8")
    return out


if __name__ == "__main__":
    print(build())
