import sqlite3

import pytest
from fastapi.testclient import TestClient

from server.main import MAX_BODY, create_app

BLOB, BLOB2 = "A" * 16 + ".QUJD", "B" * 16 + ".REVG"
A, B = {"Authorization": "Bearer " + "a" * 64}, {"Authorization": "Bearer " + "b" * 64}


@pytest.fixture
def path(tmp_path):
    return str(tmp_path / "t.db")


@pytest.fixture
def c(path):
    with TestClient(create_app(path)) as client:
        yield client


def test_round_trip_and_delete(c, path):
    assert c.get("/api/health").json()["service"] == "moreum"
    assert c.post("/api/vault", json={"blob": BLOB}, headers=A).status_code == 201
    assert c.get("/api/vault", headers=A).json() == {"blob": BLOB, "rev": 1}
    assert c.put("/api/vault", json={"blob": BLOB2, "base": 1}, headers=A).json() == {"rev": 2}
    assert c.delete("/api/vault", headers=A).status_code == 200
    assert c.get("/api/vault", headers=A).status_code == 404
    assert sqlite3.connect(path).execute("select count(*) from vaults").fetchone() == (0,)


def test_old_revision_is_refused(c):
    c.post("/api/vault", json={"blob": BLOB}, headers=A)
    c.put("/api/vault", json={"blob": BLOB2, "base": 1}, headers=A)
    assert c.put("/api/vault", json={"blob": BLOB, "base": 1}, headers=A).status_code == 409
    assert c.get("/api/vault", headers=A).json()["blob"] == BLOB2


def test_keys_do_not_open_each_other(c):
    c.post("/api/vault", json={"blob": BLOB}, headers=A)
    assert c.get("/api/vault", headers=B).status_code == 404
    assert c.put("/api/vault", json={"blob": BLOB2, "base": 1}, headers=B).status_code == 404
    assert c.delete("/api/vault", headers=B).status_code == 404
    assert c.post("/api/vault", json={"blob": BLOB2}, headers=A).status_code == 409


def test_token_is_not_stored(c, path):
    c.post("/api/vault", json={"blob": BLOB}, headers=A)
    assert "a" * 64 not in str(sqlite3.connect(path).execute("select * from vaults").fetchall())


@pytest.mark.parametrize("h", [{}, {"Authorization": "Bearer x"}, {"Authorization": "a" * 64}])
def test_bad_key(c, h):
    assert c.get("/api/vault", headers=h).status_code == 401


def test_bad_bodies(c):
    assert c.post("/api/vault", json={"blob": '{"log":[]}'}, headers=A).status_code == 422  # 잠그지 않은 글은 거부
    assert c.post("/api/vault", content=b"x" * (MAX_BODY + 1), headers=A).status_code == 413
    assert c.put("/api/vault", json={"blob": BLOB, "base": 0}, headers=A).status_code == 422


def test_creation_limit(c):
    codes = [c.post("/api/vault", json={"blob": BLOB}, headers={"Authorization": "Bearer " + f"{i:064x}"}).status_code for i in range(12)]
    assert codes == [201] * 10 + [429] * 2


def test_restart_keeps_data(path):
    with TestClient(create_app(path)) as c:
        c.post("/api/vault", json={"blob": BLOB}, headers=A)
    with TestClient(create_app(path)) as c:
        assert c.get("/api/vault", headers=A).json()["blob"] == BLOB


def test_site_and_headers(c):
    r = c.get("/")
    assert "모름도 괜찮아" in r.text and "script-src 'self'" in r.headers["content-security-policy"]
    assert c.get("/server/main.py").status_code == 404


def make(c, i, forwarded=None):
    h = {"Authorization": "Bearer " + f"{i:064x}", **({"X-Forwarded-For": forwarded} if forwarded else {})}
    return c.post("/api/vault", json={"blob": BLOB}, headers=h).status_code


def test_limit_is_per_visitor_behind_proxy(path, monkeypatch):
    monkeypatch.setenv("TRUST_PROXY", "1")
    with TestClient(create_app(path)) as c:
        # 왼쪽 값을 꾸며도 같은 사람으로 센다
        assert [make(c, i, f"9.9.9.{i}, 1.1.1.1") for i in range(11)] == [201] * 10 + [429]
        assert make(c, 50, "2.2.2.2") == 201


def test_forged_address_is_ignored_without_proxy(c):
    assert [make(c, i, f"9.9.9.{i}") for i in range(11)][-1] == 429


def test_privacy_contact(path, monkeypatch):
    monkeypatch.setenv("CONTACT_EMAIL", "help@example.com")
    with TestClient(create_app(path)) as c:
        assert "mailto:help@example.com" in c.get("/privacy.html").text
    monkeypatch.setenv("CONTACT_EMAIL", "<b>x")
    with TestClient(create_app(path)) as c:
        assert "아직 정해지지 않았습니다" in c.get("/privacy.html").text


def test_backup_opens_and_keeps_seven(path, tmp_path):
    from server.backup import backup
    with TestClient(create_app(path)) as c:
        c.post("/api/vault", json={"blob": BLOB}, headers=A)
        for _ in range(9):
            made = backup(path, str(tmp_path / "b"))
    assert len(list((tmp_path / "b").iterdir())) == 7
    with TestClient(create_app(str(made))) as c:
        assert c.get("/api/vault", headers=A).json()["blob"] == BLOB


def test_salt_survives_restart(tmp_path):
    """서버를 다시 켜도 같은 주소는 같은 사람으로 센다."""
    from server.main import kept_salt

    first = kept_salt(tmp_path / "data" / "salt")
    assert len(first) == 32 and kept_salt(tmp_path / "data" / "salt") == first
