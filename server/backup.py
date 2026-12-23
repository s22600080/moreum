"""서버가 켜진 채로 DB를 백업한다: python -m server.backup [폴더]  (기본: DB 옆의 backups, 최근 7개만 남김)"""
import os
import sqlite3
import sys
from datetime import datetime, timezone
from pathlib import Path

KEEP = 7


def backup(db: str, folder: str | None = None) -> Path:
    src = Path(db)
    if not src.is_file():
        raise SystemExit(f"DB가 없습니다: {src}")
    out = Path(folder) if folder else src.parent / "backups"
    out.mkdir(parents=True, exist_ok=True)
    target = out / f"moreum-{datetime.now(timezone.utc):%Y%m%dT%H%M%S%f}.db"
    part = target.with_suffix(".part")
    a, b = sqlite3.connect(src), sqlite3.connect(part)
    try:
        a.backup(b)
        if b.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
            raise SystemExit("백업 파일이 올바르지 않습니다.")
    finally:
        a.close()
        b.close()
    part.replace(target)
    for old in sorted(out.glob("moreum-*.db"))[:-KEEP]:
        old.unlink()
    return target


if __name__ == "__main__":
    print(backup(os.environ.get("MOREUM_DB", "data/moreum.db"), sys.argv[1] if len(sys.argv) > 1 else None))
