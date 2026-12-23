"""SQLite 저장소. 스키마는 순번 마이그레이션으로만 바꾼다."""
import sqlite3
from contextlib import contextmanager
from pathlib import Path

MIGRATIONS = [
    # 1: 잠긴 기록 보관함. owner는 열쇠에서 만든 확인값의 해시라서, DB가 새어도 열쇠를 알 수 없다.
    """
    CREATE TABLE vaults (
        owner   TEXT PRIMARY KEY CHECK (length(owner) = 64),
        blob    TEXT NOT NULL,
        rev     INTEGER NOT NULL CHECK (rev >= 1),
        updated TEXT NOT NULL DEFAULT (date('now'))
    ) STRICT;
    CREATE TABLE creations (who TEXT NOT NULL, at INTEGER NOT NULL) STRICT;
    CREATE INDEX creations_who ON creations (who, at);
    """,
]


class Store:
    def __init__(self, path: str):
        self.path = path
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as c:
            c.execute("PRAGMA journal_mode=WAL")
        self.migrate()

    @contextmanager
    def connect(self):
        c = sqlite3.connect(self.path, timeout=5, isolation_level=None)
        try:
            c.execute("PRAGMA secure_delete=ON")  # 지운 내용이 파일에 남지 않게
            yield c
        finally:
            c.close()

    @contextmanager
    def write(self):
        with self.connect() as c:
            c.execute("BEGIN IMMEDIATE")
            try:
                yield c
                c.execute("COMMIT")
            except BaseException:
                c.execute("ROLLBACK")
                raise

    def migrate(self):
        with self.connect() as c:
            have = c.execute("PRAGMA user_version").fetchone()[0]
            if have > len(MIGRATIONS):
                raise RuntimeError("이 DB는 더 새로운 버전에서 만들어졌습니다.")
            for number, sql in enumerate(MIGRATIONS[have:], have + 1):
                c.executescript(f"BEGIN IMMEDIATE; {sql} PRAGMA user_version={number}; COMMIT;")

    def ping(self):
        with self.connect() as c:
            c.execute("SELECT 1 FROM vaults LIMIT 1")

    def create(self, owner: str, blob: str, who: str, now: int, limit: int) -> str:
        with self.write() as c:
            c.execute("DELETE FROM creations WHERE at < ?", (now - 3600,))
            if c.execute("SELECT count(*) FROM creations WHERE who = ?", (who,)).fetchone()[0] >= limit:
                return "limited"
            if c.execute("SELECT 1 FROM vaults WHERE owner = ?", (owner,)).fetchone():
                return "exists"
            c.execute("INSERT INTO creations VALUES (?, ?)", (who, now))
            c.execute("INSERT INTO vaults (owner, blob, rev) VALUES (?, ?, 1)", (owner, blob))
            return "ok"

    def get(self, owner: str):
        with self.connect() as c:
            return c.execute("SELECT blob, rev FROM vaults WHERE owner = ?", (owner,)).fetchone()

    def put(self, owner: str, blob: str, base: int):
        """성공하면 새 번호, 다른 기기가 먼저 저장했으면 'conflict', 없으면 None."""
        with self.write() as c:
            row = c.execute("SELECT rev FROM vaults WHERE owner = ?", (owner,)).fetchone()
            if row is None:
                return None
            if row[0] != base:
                return "conflict"
            c.execute("UPDATE vaults SET blob = ?, rev = rev + 1, updated = date('now') WHERE owner = ?", (blob, owner))
            return base + 1

    def delete(self, owner: str) -> bool:
        with self.write() as c:
            found = c.execute("DELETE FROM vaults WHERE owner = ?", (owner,)).rowcount > 0
        with self.connect() as c:
            c.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        return found
