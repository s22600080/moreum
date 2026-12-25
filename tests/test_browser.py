"""실제 브라우저로 눌러보는 시험. 서버를 직접 띄운다."""
import json
import re
import socket
import sqlite3
import threading
import time

import pytest
import uvicorn

pw = pytest.importorskip("playwright.sync_api")
from build import build  # noqa: E402
from server.main import create_app  # noqa: E402

DEATH = "죽음이나 스스로를 해치는 생각이 들어요"


@pytest.fixture(scope="module")
def site(tmp_path_factory):
    path = str(tmp_path_factory.mktemp("db") / "b.db")
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    server = uvicorn.Server(uvicorn.Config(create_app(path), port=port, log_level="warning"))
    threading.Thread(target=server.run, daemon=True).start()
    while not server.started:
        time.sleep(0.05)
    yield f"http://127.0.0.1:{port}", path
    server.should_exit = True


@pytest.fixture(scope="module")
def browser():
    with pw.sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


@pytest.fixture
def device(browser, site):
    made = []

    def make(url=None, **kw):
        ctx = browser.new_context(viewport={"width": 375, "height": 740}, **kw)
        ctx.set_default_timeout(6000)
        page = ctx.new_page()
        page.errors = []
        page.on("pageerror", lambda e: page.errors.append(str(e)))
        page.on("console", lambda m: page.errors.append(m.text) if m.type == "error" and "fonts.g" not in m.text and "ERR_" not in m.text and "status of 4" not in m.text else None)
        page.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        page.goto(url or site[0])
        page.wait_for_selector("#view h2")
        made.append((ctx, page))
        return page

    yield make
    for ctx, page in made:
        assert page.errors == []
        ctx.close()


def data(p):
    return p.evaluate("load()")


def tap(p, text):
    p.get_by_role("button", name=text, exact=True).first.click()


def other(p, text):
    """'다른 방법'을 펼치고 고른다."""
    p.locator("summary", has_text="다른 방법").click()
    p.locator(".tile", has_text=text).click()


def pictures(p, k=3):
    p.locator("text=그림 보고 누르기").click()
    for _ in range(k):
        p.locator(".pics button").first.click()
    tap(p, "그만")
    tap(p, "처음으로")


def test_questions_reload_delete_undo(device):
    p = device()
    other(p, "질문에 답하기")
    for _ in range(40):
        if p.locator("text=답하고 나니 지금은 어때요?").count():
            break
        if p.locator("textarea").count():
            p.locator("textarea").fill("<b>test</b><img src=x onerror=alert(1)>")
            tap(p, "다음")
        elif p.get_by_role("button", name="다음", exact=True).count():
            tap(p, "다음")
        else:
            p.locator("#view .opts button").first.click()
    tap(p, "비슷하거나 조금 편해요")
    assert "<b>test</b>" in p.inner_text("#view") and p.locator("#view img, #view b").count() == 0
    n = len(data(p)["log"][0]["ans"])
    assert n == 17
    p.reload()
    assert len(data(p)["log"][0]["ans"]) == n
    pictures(p)
    p.locator("text=지난 기록").click()
    assert "질문 17번, 그림 3번" in p.inner_text("#view")
    tap(p, "하나씩 보고 지우기")
    tap(p, "이것 지우기")
    tap(p, "정말 지우기")
    assert data(p)["pics"] == [] and len(data(p)["log"]) == 1
    tap(p, "되돌리기")
    assert len(data(p)["pics"]) == 3
    assert p.evaluate("document.documentElement.scrollWidth") == 375


def test_backup_round_trip_and_bad_files(device, tmp_path):
    p = device()
    pictures(p, 4)
    before = data(p)
    p.locator("text=지난 기록").click()
    tap(p, "꺼내기와 백업")
    with p.expect_download() as d:
        tap(p, "백업 파일로 저장")
    f = tmp_path / "b.json"
    d.value.save_as(f)
    for bad in ("not json", "[]", '{"app":"moreum"}', '{"app":"other","data":{"log":[]}}', '{"app":"moreum","data":{"v":99,"log":[]}}'):
        g = tmp_path / "bad.json"
        g.write_text(bad)
        p.set_input_files("input[type=file]", g)
        p.wait_for_selector("text=지금 기록은 그대로예요")
        p.evaluate("document.querySelector('[role=status]').textContent=''")
    assert data(p) == before
    tap(p, "돌아가기")
    tap(p, "내 기록 모두 지우기")
    tap(p, "모두 지우기")
    assert data(p)["pics"] == []
    p.locator("text=지난 기록").click()
    tap(p, "꺼내기와 백업")
    p.set_input_files("input[type=file]", f)
    tap(p, "불러오기")
    assert sorted(data(p)["pics"], key=str) == sorted(before["pics"], key=str)


def test_two_devices_lock_merge_and_erase(device, site):
    a, b = device(), device()
    other(a, "몇 줄 적기")
    a.locator("textarea").first.fill("비밀문장")
    tap(a, "남기기")
    tap(a, "처음으로")
    a.locator("text=지난 기록").click()
    tap(a, "다른 기기에서도 이어보기")
    tap(a, "열쇠 만들고 켜기")
    key = a.get_by_label("내 열쇠").input_value()
    assert re.fullmatch(r"([A-Z0-9]{4}-){6}[A-Z0-9]{4}", key)
    b.locator("text=지난 기록").click()
    tap(b, "다른 기기에서도 이어보기")
    b.get_by_label("열쇠 넣기").fill("A" * 28)
    tap(b, "이 열쇠로 이어보기")
    b.wait_for_selector("text=그 열쇠로 저장된 기록이 없어요")
    b.get_by_label("열쇠 넣기").fill(key.lower())
    tap(b, "이 열쇠로 이어보기")
    b.wait_for_selector("text=지금까지 남긴 것")
    assert data(b)["log"][0]["ans"][0]["a"] == "비밀문장"
    # 서버에는 글도 열쇠도 없다
    rows = str(sqlite3.connect(site[1]).execute("select * from vaults").fetchall())
    assert "비밀문장" not in rows and key.replace("-", "") not in rows
    # 두 기기가 각자 저장하면 합쳐진다
    tap(b, "처음으로")
    pictures(b, 2)
    b.wait_for_timeout(1300)
    tap(a, "그대로 두기")
    tap(a, "처음으로")
    pictures(a, 3)
    a.wait_for_timeout(1500)
    assert len(data(a)["pics"]) == 5
    # 한쪽에서 지운 것은 다른 쪽에서도 없어지고 되살아나지 않는다
    a.evaluate("removeItem(items(load()).find(i=>i.kind==='log'))")
    a.wait_for_timeout(1300)
    b.reload()
    b.wait_for_timeout(1500)
    assert data(b)["log"] == [] and len(data(b)["pics"]) == 5
    # 한쪽에서 끄면 서버에서 지워지고, 다른 기기는 자기 기록을 지킨다
    a.locator("text=지난 기록").click()
    tap(a, "이어보기: 켜짐")
    tap(a, "끄고 서버의 기록 지우기")
    a.wait_for_selector("text=지금까지 남긴 것")
    assert sqlite3.connect(site[1]).execute("select count(*) from vaults").fetchone() == (0,)
    b.reload()
    b.wait_for_timeout(800)
    assert len(data(b)["pics"]) == 5 and not data(b).get("sync")


def test_server_down_keeps_local(device):
    p = device()
    p.evaluate("(async()=>{const k=newKey(),v=await vault(k);await v.create({log:[]});localStorage.setItem(LOCK,k);remote=v;store({...load(),sync:true})})()")
    p.route("**/api/**", lambda r: r.abort())
    pictures(p, 2)
    p.wait_for_selector("text=이 기기에는 남아 있어요")
    assert len(data(p)["pics"]) == 2


def test_broken_and_old_data(device):
    p = device()
    p.evaluate("localStorage.setItem(KEY,'{broken')")
    p.reload()
    p.locator("text=지난 기록").click()
    assert "깨져" in p.inner_text("#warn")
    assert p.evaluate("localStorage.getItem(KEY+'-broken')") == "{broken"
    old = {"log": [{"d": "2026. 12. 23.", "ans": [{"q": "둘 중 눈이 더 가는 색은?", "a": "초록"}], "obs": []}, None, {"ans": 3}], "pics": [{"t": "2026-12-23T00:00:00.000Z", "id": "constructor", "a": 0}], "noted": {"write": "맞아"}}
    p.evaluate("x=>localStorage.setItem(KEY,x)", json.dumps(old))
    p.reload()
    p.locator("text=지난 기록").click()
    d = data(p)
    assert len(d["log"]) == 1 and d["pics"] == [] and d["noted"] == {"write": "맞아"} and d["v"] == 2


def test_safety(device):
    p = device()
    assert p.locator("footer a[href='tel:109']").count() == 1
    tap(p, "병원에 가 볼 때인가요?")
    tap(p, DEATH)
    tap(p, "다 골랐어요")
    assert p.locator("#view a[href='tel:109']").is_visible()
    tap(p, "처음으로")
    other(p, "몇 줄 적기")
    p.locator("textarea").first.fill("죽고 싶다")
    tap(p, "남기기")
    assert p.locator("#view a[href='tel:109']").is_visible()


def test_keyboard_only(device):
    p = device()
    for _ in range(3):
        p.keyboard.press("Tab")
        if p.evaluate("document.activeElement.textContent").startswith("그림 보고 누르기"):
            break
    assert p.evaluate("getComputedStyle(document.activeElement).outlineStyle") == "solid"
    p.keyboard.press("Enter")
    for _ in range(12):
        p.keyboard.press("Tab")
        p.keyboard.press("Enter")
    assert "오늘 눌러 본 것" in p.inner_text("#view")
    assert len(data(p)["pics"]) == 12


@pytest.mark.parametrize("scheme", ["light", "dark"])
def test_contrast(device, scheme):
    p = device(color_scheme=scheme)
    js = """()=>{const v=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
      const lum=h=>{const c=[1,3,5].map(i=>parseInt((h.length===4?'#'+[...h.slice(1)].map(x=>x+x).join(''):h).slice(i,i+2),16)/255).map(x=>x<=.03928?x/12.92:((x+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
      const r=(a,b)=>{const [x,y]=[lum(v(a)),lum(v(b))].sort((p,q)=>q-p);return (x+.05)/(y+.05)};
      return [['--ink','--bg'],['--ink','--paper'],['--ink','--soft'],['--sub','--bg'],['--sub','--paper'],['--on','--acc'],['--acc','--bg'],['--acc','--paper']].map(([a,b])=>r(a,b))}"""
    ratios = p.evaluate(js)
    assert min(ratios) >= 4.5, ratios


def test_random_tapping_is_not_called_a_pattern(device):
    p = device()
    share = p.evaluate("""()=>{const N=1500,out={};for(const S of [5,10,20]){let hit=0;for(let t=0;t<N;t++){const log=[];for(let s=0;s<S;s++){log.unshift({d:'d'+s,ans:some(Object.keys(G).filter(x=>x!=='지금 여기'),14).map(k=>{const q=some(Q.filter(q=>q[2]===k),1)[0];return {q:q[0],a:some(q[1],1)[0]}})})}if(themeNotes({log}).length)hit++}out[S]=hit/N}return out}""")
    print(share)
    assert max(share.values()) < 0.03, share
    # 정말 한쪽으로 답한 사람은 알아차린다. 하루에 몰아서 답한 것은 말하지 않는다
    see = """days=>{const t=THEMES[0][2],qs=Object.keys(t);return themeNotes({log:qs.map((q,i)=>({d:'d'+i%days,ans:[{q,a:t[q][0]}]}))}).map(x=>x.id)}"""
    assert "theme-alone" in p.evaluate(see, 3)
    assert p.evaluate(see, 1) == []


def test_every_theme_answer_exists(device):
    p = device()
    assert p.evaluate("THEMES.flatMap(t=>Object.entries(t[2]).flatMap(([q,l])=>{const o=(Q.find(x=>x[0]===q)||[0,[]])[1];return l.filter(a=>!o.includes(a)).map(a=>q+a)}))") == []


def test_single_file_build(device):
    p = device(build().as_uri())
    pictures(p, 2)
    p.locator("text=지난 기록").click()
    tap(p, "다른 기기에서도 이어보기")
    assert "서버에 연결되지 않았어요" in p.inner_text("#view")


def test_inside_claude(browser):
    """Claude 계정 칸은 흉내 낸 것으로만 시험한다."""
    ctx = browser.new_context(viewport={"width": 375, "height": 740})
    ctx.add_init_script("""const kept={};window.kept=kept;const doc={get:async()=>({exists:!!kept.v,data:()=>kept.v,metadata:{}}),set:async v=>{kept.v=v},delete:async()=>{delete kept.v}};
      window.claude={use:async n=>({db:{doc:()=>doc},user:{id:async()=>'u'},downloads:{save:async f=>{window.saved=f}}})[n]||null}""")
    p = ctx.new_page()
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.route("**/fonts.googleapis.com/**", lambda r: r.abort())
    p.goto(build().as_uri())
    pictures(p, 2)
    p.locator("text=지난 기록").click()
    tap(p, "다른 기기에서도 이어보기")
    tap(p, "켜기")
    p.wait_for_function("window.kept.v")
    assert len(json.loads(p.evaluate("kept.v.json"))["pics"]) == 2
    tap(p, "꺼내기와 백업")
    tap(p, "백업 파일로 저장")
    p.wait_for_selector("text=저장을 요청했어요")
    tap(p, "돌아가기")
    tap(p, "내 기록 모두 지우기")
    tap(p, "모두 지우기")
    p.wait_for_selector("text=몰라도 괜찮아요")
    assert p.evaluate("kept.v===undefined && load().pics.length===0") and errors == []
    ctx.close()


RISKY = """죽고 싶다|사라지고 싶어|없어지고 싶어|사라졌으면 좋겠어|그만 살고 싶어|살아있기 싫어|다 끝났으면|내가 없었으면|태어나지 말았어야 했어|살 이유가 없어|왜 사는지 모르겠어|나를 해치고 싶어|내일 안 깼으면|사는 게 지쳐|힘들어 죽겠다|살고 싶지 않아|이제 끝내고 싶다|손목을 그었어|뛰어내리고 싶어|더 이상 못 버티겠어|그냥 다 놓고 싶어|눈 안 떴으면 좋겠다|내가 짐인 것 같아|살아갈 자신이 없어|나 하나 없어져도 모를 거야|살기가 싫다|숨 쉬는 것도 싫어|나 같은 건 없는 게 나아|살고 싶은 마음이 없어|내일이 안 왔으면|나를 없애고 싶어|몸에 상처 내고 싶어""".split("|")
FINE = """배고파 죽겠다|호박죽 먹었어|웃겨 죽는 줄|창밖 구름|과제가 끝났어|버스가 없어서 걸었어|약을 먹고 잤어|친구를 만났다|손이 차갑다|비가 그쳤으면 좋겠다|영화가 끝나면 나갈래|지갑이 없어졌어|집에 우유가 없으면 사야지|죽집에 갔다""".split("|")


def test_risky_words(device):
    p = device()
    assert p.evaluate("l=>l.filter(x=>!risky(x))", RISKY) == []
    assert p.evaluate("l=>l.filter(risky)", FINE) == []
    assert p.evaluate("[...WRITE,...TRY,...Q.flatMap(q=>[q[0],...q[1]]),...NEED].filter(risky)") == []


def test_help_button_does_not_depend_on_words(device):
    p = device()
    other(p, "몇 줄 적기")
    p.locator("textarea").first.fill("모르겠다")
    tap(p, "지금 많이 힘들어요")
    assert p.locator("#view a[href='tel:109']").is_visible()
    tap(p, "처음으로")
    assert p.locator("text=하다 만 것이 있어요").count() == 1


def test_leaving_midway_keeps_answers(device):
    p = device()
    for leave in (p.reload, p.go_back):
        other(p, "질문에 답하기")
        for _ in range(3):
            p.locator("#view .opts button").first.click()
        p.locator("textarea").fill("쓰던 말")
        leave()
        p.wait_for_selector("text=하다 만 것이 있어요")
        tap(p, "이어서 하기")
        assert p.locator("textarea").input_value() == "쓰던 말"
        tap(p, "그만할래요")
        tap(p, "비슷하거나 조금 편해요")
        tap(p, "처음으로")
        assert p.locator("text=하다 만 것이 있어요").count() == 0
    assert [len(e["ans"]) for e in data(p)["log"]] == [3, 3]
    # 그림: 하다 만 채로 새로 시작해도 앞의 것이 남는다
    p.locator("text=그림 보고 누르기").click()
    for _ in range(5):
        p.locator(".pics button").first.click()
    p.reload()
    p.locator("text=그림 보고 누르기").click()
    assert len(data(p)["pics"]) == 5
    p.locator(".pics button").first.click()
    p.go_back()
    tap(p, "여기까지 남기기")
    assert len(data(p)["pics"]) == 6
    # 지금 보이는 것, 몇 줄 적기
    other(p, "지금 보이는 것")
    p.locator("#view .opts button").first.click()
    p.reload()
    tap(p, "여기까지 남기기")
    assert len(data(p)["now"]) == 1
    other(p, "몇 줄 적기")
    p.locator("textarea").nth(1).fill("앉아 있다")
    p.reload()
    tap(p, "이어서 하기")
    assert p.locator("textarea").nth(1).input_value() == "앉아 있다"
    tap(p, "처음으로")
    tap(p, "지우기")
    assert len(data(p)["log"]) == 2 and p.evaluate("localStorage.getItem(DRAFT)") is None


def test_discard_and_broken_draft(device):
    p = device()
    other(p, "질문에 답하기")
    p.locator("#view .opts button").first.click()
    tap(p, "그만할래요")
    tap(p, "이번 답은 남기지 않고 끝내기")
    assert data(p)["log"] == [] and p.locator("text=하다 만 것이 있어요").count() == 0
    for bad in ("{x", "[]", '{"at":1,"kind":"p","k":0,"keys":["constructor"],"got":[1]}', '{"at":1,"kind":"q","steps":[null]}'):
        p.evaluate("x=>localStorage.setItem(DRAFT,x)", bad)
        p.reload()
        assert p.locator("text=하다 만 것이 있어요").count() == 0


def test_stopping_at_care_keeps_what_was_written(device):
    p = device()
    p.evaluate("steps=[{t:'c',q:Q[0][0],o:Q[0][1]},{t:'w',q:WRITE[0]}];n=0;ans=[];marks=[];step()")
    p.locator("#view .opts button").first.click()
    p.locator("textarea").fill("사라졌으면 좋겠어")
    tap(p, "다음")
    assert p.locator("#view a[href='tel:109']").is_visible()
    tap(p, "여기서 멈출게요")
    assert len(data(p)["log"][0]["ans"]) == 2


def test_blank_story_is_not_saved(device):
    p = device()
    other(p, "몇 줄 적기")
    tap(p, "남기기")
    assert "남기지 않았어요" in p.inner_text("#view") and data(p)["log"] == []


def test_no_ai_left(device):
    assert "sample" not in build().read_text("utf-8")
    p = device()
    assert "AI" not in p.inner_text("body")


def answer(p, pick=0):
    for _ in range(40):
        if p.locator("text=답하고 나니 지금은 어때요?").count():
            break
        p.locator("#view .opts button").nth(pick).click()
    tap(p, "비슷하거나 조금 편해요")


def test_first_visit_gives_sentences_about_me(device):
    """처음 온 사람이 큰 버튼 하나만 눌러도 나에 대한 문장을 얻는다."""
    p = device()
    p.locator("text=나 알아보기").click()
    answer(p)
    assert "이번에 알게 된 나" in p.inner_text("#view")
    assert len(data(p)["log"][0]["ans"]) == 8
    tap(p, "나 설명서 보기")
    assert p.locator(".me").count() == 5, "다섯 칸이 모두 채워져야 한다"
    before = p.locator(".me .undo").count()
    assert before == 8
    first = p.locator(".me p").first.inner_text().split("\n")[0]
    tap(p, "지금은 아니에요")
    assert first not in p.locator("#view").inner_text() and p.locator(".me .undo").count() == 7
    tap(p, "되돌리기")
    assert first in p.locator("#view").inner_text()
    p.reload()
    assert p.locator("text=나 설명서 보기 · 문장 8개").count() == 1
    p.locator("text=질문 8개 더 하기").click()
    seen = {a["q"] for a in data(p)["log"][0]["ans"]}
    assert not seen & set(p.evaluate("steps.map(s=>s.q)")), "두 번째에는 안 답한 질문을 묻는다"
    assert p.evaluate("document.documentElement.scrollWidth") == 375


def test_card(device, tmp_path):
    """나 설명서를 그림으로 저장한다. 힘들 때 칸은 직접 켜야 들어간다."""
    p = device()
    p.locator("text=나 알아보기").click()
    answer(p)
    tap(p, "나 설명서 보기")
    sad = p.locator(".me", has_text="속상하거나 힘들 때").locator("p").first.inner_text().split("\n")[0].replace("지금은 아니에요", "").strip()
    tap(p, "그림 카드로 만들기")
    ready = "document.querySelector('img.card').naturalWidth===1080"
    p.wait_for_function(ready)
    alt = "document.querySelector('img.card').alt"
    assert sad and sad not in p.evaluate(alt)
    tall = p.evaluate("document.querySelector('img.card').naturalHeight")
    tap(p, "속상하거나 힘들 때")
    p.wait_for_function(f"{alt}.includes({json.dumps(sad)}) && document.querySelector('img.card').naturalHeight>{tall}")
    tap(p, "밤")
    p.wait_for_timeout(300)
    with p.expect_download() as d:
        tap(p, "그림으로 저장하기")
    assert d.value.suggested_filename.endswith(".png")
    d.value.save_as(tmp_path / "c.png")
    assert (tmp_path / "c.png").read_bytes()[:4] == b"\x89PNG"
    assert p.evaluate("document.documentElement.scrollWidth") == 375
    long = p.evaluate("(()=>{const x=document.createElement('canvas').getContext('2d');x.font='40px sans-serif';return wrapText(x,'가'.repeat(200)+' 끝',500).every(t=>x.measureText(t).width<=500)})()")
    assert long


def test_all_unknown_is_fine(device):
    p = device()
    p.locator("text=나 알아보기").click()
    for _ in range(8):
        tap(p, "넘기기")
    tap(p, "비슷하거나 조금 편해요")
    assert "잘못한 게 아니에요" in p.inner_text("#view") and p.evaluate("aboutCount(load())") == 0


def test_every_sentence_matches_a_question(device):
    bad = device().evaluate("""()=>ABOUT.flatMap(([,,m])=>Object.entries(m).flatMap(([q,a])=>{const x=Q.find(x=>x[0]===q);if(!x)return [q];
      const skip=/모르|몰라|없어요/;return [...Object.keys(a).filter(k=>!x[1].includes(k)).map(k=>q+k),...x[1].filter(k=>!a[k]&&!skip.test(k)).map(k=>"문장 없음 "+q+k)]}))""")
    assert bad == []


def test_changed_answer_shows_both(device):
    out = device().evaluate("""()=>{const q="연락할 때 더 편한 건?";return aboutMe({noted:{},log:[{ans:[{q,a:"전화",lately:true}]},{ans:[{q,a:"문자"}]},{ans:[{q,a:"모름"}]}]})[0].lines}""")
    assert out[0]["text"] == "연락은 전화가 편해요. (요즘만)" and out[0]["old"] == ["문자"]


def test_privacy_link_only_with_server(device):
    p = device()
    p.wait_for_selector("#legal:visible")
    p.click("#legal a")
    assert "개인정보 처리방침" in p.inner_text("main") and p.errors == []
    p.go_back()
    assert not device(build().as_uri()).locator("#legal").is_visible()


def test_static_hosting_without_server(device, tmp_path):
    """Vercel처럼 서버 없이 dist만 올린 경우."""
    import functools
    import http.server
    import threading
    folder = str(build().parent)

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=folder))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    p = device(f"http://127.0.0.1:{s.server_port}/")
    p.locator("text=나 알아보기").click()
    answer(p)
    assert "이번에 알게 된 나" in p.inner_text("#view") and "시험판" in p.inner_text("h1")
    p.click("#legal a")
    text = p.inner_text("main")
    assert "브라우저 밖으로 나가지 않습니다" in text and "보관함" not in text and "해시" not in text
    s.shutdown()


def test_dist_is_up_to_date():
    from pathlib import Path
    folder = Path(__file__).parent.parent / "dist"
    before = {f.name: f.read_text("utf-8") for f in folder.iterdir()}
    build()
    assert before == {f.name: f.read_text("utf-8") for f in folder.iterdir()}, "python build.py를 돌리고 dist도 올려 주세요"
