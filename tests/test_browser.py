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

    def make(url=None, fast=True, **kw):
        ctx = browser.new_context(viewport={"width": 375, "height": 740}, **kw)
        ctx.set_default_timeout(6000)
        if fast:  # 로봇은 사람보다 빨리 누른다. 두 번 누르기 막이에 걸리지 않게 시계를 빨리 돌린다
            ctx.add_init_script("{const n=performance.now.bind(performance);let k=0;performance.now=()=>n()+(k+=1000)}")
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
            p.locator("textarea").fill("평소에는 조용한 곳이 편해요")
            tap(p, "다음")
        elif p.get_by_role("button", name="다음", exact=True).count():
            tap(p, "다음")
        else:
            p.locator("#view .opts button").first.click()
    tap(p, "비슷하거나 조금 편해요")
    n = len(data(p)["log"][0]["ans"])
    assert n == 17
    p.reload()
    assert len(data(p)["log"][0]["ans"]) == n
    pictures(p)
    p.locator("text=지난 기록").click()
    assert "질문에 16번 답했어요. 그림을 3번" in p.inner_text("#view")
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
    tap(a, "앱과 웹 잇기")
    tap(a, "열쇠 만들고 켜기")
    key = a.get_by_label("내 열쇠").input_value()
    assert re.fullmatch(r"([A-Z0-9]{4}-){6}[A-Z0-9]{4}", key)
    b.locator("text=지난 기록").click()
    tap(b, "앱과 웹 잇기")
    b.get_by_label("열쇠 넣기").fill("A" * 28)
    tap(b, "이 열쇠로 잇기")
    b.wait_for_selector("text=그 열쇠로 저장된 기록이 없어요")
    b.get_by_label("열쇠 넣기").fill(key.lower())
    tap(b, "이 열쇠로 잇기")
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
    tap(a, "앱과 웹 잇기: 켜짐")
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
    tap(p, "앱과 웹 잇기")
    assert "서버에 연결되지 않았어요" in p.inner_text("#view")


def seed(page, answers):
    page.evaluate("""a => store({...load(), log: [{...stamp(), d: '2026. 12. 1.', ans: a, obs: []}]})""", [dict(q=q, a=a) for q, a in answers])


def test_pairs_match_questions(device):
    bad = device().evaluate("PAIRS.flatMap(([a, b]) => [a, b]).filter(([q, a]) => !(Q.find(x => x[0] === q) || [0, []])[1].includes(a))")
    assert bad == []


def test_pair_note_shows_and_can_be_removed(device):
    page = device()
    seed(page, [("속상할 때 더 가까운 쪽은?", "혼자 있고 싶어요"), ("누가 옆에 있어주면?", "좋아요")])
    page.evaluate("aboutScreen()")
    assert page.get_by_text("곁에만 있어 주는 사람이").is_visible()
    page.locator(".pair button").first.click()
    assert page.locator(".pair").count() == 0
    page.get_by_role("button", name="되돌리기").click()
    assert page.locator(".pair").count() == 1


def test_back_goes_to_previous_screen(device):
    page = device()
    seed(page, [("더 편한 인원은?", "혼자")])
    page.evaluate("home()")
    page.get_by_role("button", name="지난 기록").click()
    page.get_by_role("button", name="하나씩 보고 지우기").click()
    page.go_back()
    assert page.locator("#view h2").inner_text() == "지금까지 남긴 것"
    page.go_back()
    assert page.locator("#view h2").inner_text() == "몰라도 괜찮아요."


def test_back_inside_questions(device):
    page = device()
    page.evaluate("startAbout()")
    first = page.locator("#view h2").inner_text()
    page.locator(".opts button").first.click()
    assert page.locator("#view h2").inner_text() != first
    page.go_back()
    assert page.locator("#view h2").inner_text() == first
    page.get_by_role("button", name=re.compile("모르겠어요|고르기 어려워요")).last.click()
    page.go_back()
    assert page.locator("#view h2").inner_text() == first


def test_reason_beside_unknown_is_kept(device):
    page = device()
    page.evaluate("""store({...load(), log: [{...stamp(), d: '2026. 12. 1.', ans: [{q: '더 편한 인원은?', a: '모름', why: '멍해요'}], obs: []}]}); resultNow()""")
    assert page.get_by_text("모름 (멍해요)").is_visible()
    page.evaluate("browse()")
    assert page.get_by_text("모름 (멍해요)").is_visible()


def test_double_tap_does_not_answer_next_question(device):
    """같은 자리를 빨리 두 번 눌러도 못 본 다음 질문에는 답이 남지 않는다."""
    p = device(fast=False)
    p.locator(".hero").click()
    p.wait_for_timeout(400)
    spot = p.locator(".opts button").first.bounding_box()
    x, y = spot["x"] + 30, spot["y"] + 10
    p.mouse.click(x, y)
    p.mouse.click(x, y)
    assert p.evaluate("[n, ans.length]") == [1, 1]
    p.wait_for_timeout(400)
    p.mouse.click(x, y)
    assert p.evaluate("[n, ans.length]") == [2, 2]


def test_back_shows_old_answer_and_counts_skips_apart(device):
    p = device()
    p.locator(".hero").click()
    first = p.locator(".opts button").first
    word = first.text_content()
    first.click()
    tap(p, "이전")
    assert p.locator('.opts button[aria-pressed="true"]').text_content() == word
    for _ in range(8):
        tap(p, "넘기기")
    tap(p, "모르겠어요")
    assert "모두 넘겼어요" in p.inner_text("#view")
    tap(p, "처음으로")
    tap(p, "지난 기록")
    text = p.inner_text("#view")
    assert "번 답했어요" not in text and "넘김은 8번" in text and "답하기 어려웠던 때가 많아요" not in text


def test_likes_are_only_what_was_picked(device):
    """끌리는 것에는 고른 답만 나오고, 없다는 답과 아니라고 한 답은 빠진다."""
    p = device()
    p.evaluate("""store({...load(), log: [{...stamp(), d: '2026. 12. 1.', obs: [], ans: [
      {q: '어느 풍경에 더 눈이 가요?', a: '바다'}, {q: '어느 동물에 더 눈이 가요?', a: '없어요'}, {q: '새로 배운다면?', a: '모름'}]}]}); aboutScreen()""")
    card = p.locator(".likes")
    assert "바다" in card.inner_text() and "오늘 하나만 해 본다면" in card.inner_text()
    assert card.locator("li").count() == 1


def test_every_like_question_and_answer_exists(device):
    """해볼 일을 적어 둔 질문이 실제 질문 목록에 있고, 고를 수 있는 답마다 할 일이 있다."""
    p = device()
    assert p.evaluate("LIKES.filter(([q]) => !Q.find(x => x[0] === q)).map(x => x[0])") == []
    assert p.evaluate("LIKES.flatMap(([q, , f]) => Q.find(x => x[0] === q)[1].filter(a => !['없어요', '모르겠어요'].includes(a) && !f(a)).map(a => q + a))") == []


def test_new_sentence_is_shown_right_away(device):
    p = device()
    p.evaluate("steps=[{t:'c',q:'어느 풍경에 더 눈이 가요?',o:['바다','숲']},{t:'c',q:'새로 배운다면?',o:['언어']}];n=0;ans=[];marks=[];step()")
    p.get_by_role("button", name="바다").click()
    assert p.get_by_text("‘바다 쪽에 눈이 가요.’ 담았어요").is_visible()


def test_skip_odd_question_then_back(device):
    """첫 질문을 이상하다고 넘긴 뒤 이전을 눌러도 멈추지 않는다."""
    p = device()
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.evaluate("startLikes()")
    first = p.locator("h2").inner_text()
    p.get_by_role("button", name="질문이 이상해요").click()
    p.wait_for_timeout(400)
    p.get_by_role("button", name="이전", exact=True).click()
    p.wait_for_timeout(400)
    assert p.locator("h2").inner_text() == first
    assert not errors


@pytest.mark.parametrize("width", [320, 375, 768, 1280])
def test_stationery_layout_and_touch_targets(device, width):
    p = device()
    p.set_viewport_size({"width": width, "height": 900})
    assert p.locator("#view.home .welcome h2").inner_text() == "몰라도 괜찮아요."
    assert p.locator(".stationery[aria-hidden=true][focusable=false]").count() == 1
    assert p.evaluate("document.documentElement.scrollWidth") == width
    targets = p.locator("#view button:visible").evaluate_all("bs => bs.map(b => b.getBoundingClientRect().height)")
    assert min(targets) >= 44
    p.locator("summary", has_text="다른 방법").click()
    assert p.evaluate("document.documentElement.scrollWidth") == width
    p.locator(".tile", has_text="몇 줄 적기").click()
    assert p.locator("#view.home").count() == 0
    assert p.locator("textarea").count() == 3
    assert p.evaluate("document.documentElement.scrollWidth") == width
    tap(p, "처음으로")
    assert p.locator("#view.home").count() == 1


def test_stationery_reduced_motion_and_explicit_theme(device):
    p = device(color_scheme="dark", reduced_motion="reduce")
    assert p.locator("#view").evaluate("e => getComputedStyle(e).animationName") == "none"
    p.evaluate("document.documentElement.dataset.theme = 'light'")
    assert p.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()") == "#faf6ee"
    p.evaluate("document.documentElement.dataset.theme = 'dark'")
    assert p.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()") == "#141219"


def test_stationery_offline_assets_and_privacy(device):
    p = device(build().as_uri())
    requests = []
    p.on("request", lambda request: requests.append(request.url))
    p.reload()
    p.wait_for_selector("#view.home")
    p.evaluate("document.fonts.ready")
    assert not [url for url in requests if url.startswith(("https:", "http:"))]
    assert p.locator(".brand-mark[aria-hidden=true][focusable=false]").count() == 1
    p.goto(build().with_name("privacy.html").as_uri())
    p.wait_for_selector(".privacy-page")
    assert p.locator('link[href="fonts/fonts.css"]').count() == 1
    assert p.locator("article").count() == 7
    assert p.get_by_role("link", name="돌아가기").is_visible()
    assert p.evaluate("document.documentElement.scrollWidth") == 375


def test_craft_manual_theme_survives_reload(device):
    p = device(color_scheme="dark")
    assert p.evaluate("getComputedStyle(document.body).backgroundColor") == "rgb(20, 18, 25)"
    p.locator(".theme-control").click()  # system -> light
    assert p.evaluate("getComputedStyle(document.body).backgroundColor") == "rgb(250, 246, 238)"
    p.reload()
    assert p.locator(".theme-control").inner_text() == "화면: 밝게"
    p.locator(".theme-control").click()  # light -> dark
    assert p.evaluate("getComputedStyle(document.body).backgroundColor") == "rgb(20, 18, 25)"
    p.locator(".theme-control").click()  # dark -> system
    p.emulate_media(color_scheme="light")
    assert p.evaluate("getComputedStyle(document.body).backgroundColor") == "rgb(250, 246, 238)"


def test_craft_native_theme_event_respects_manual_choice(device):
    p = device()
    p.evaluate("window.MoreumApp={dark:()=>true};dispatchEvent(new Event('moreum:theme'))")
    assert p.evaluate("getComputedStyle(document.body).backgroundColor") == "rgb(20, 18, 25)"
    p.locator(".theme-control").click()
    p.evaluate("dispatchEvent(new Event('moreum:theme'))")
    assert p.evaluate("getComputedStyle(document.body).backgroundColor") == "rgb(250, 246, 238)"


@pytest.mark.parametrize("width", [320, 375, 412, 768])
def test_craft_large_text_does_not_overflow(device, width):
    p = device(color_scheme="dark")
    p.set_viewport_size({"width": width, "height": 1000})
    # Browser approximation of WebSettings.textZoom(150): enlarge text, not
    # the viewport or every box (CSS zoom would test a different behaviour).
    def enlarge():
        p.evaluate("""() => {
          const nodes = [...document.querySelectorAll('h1,h2,h3,p,small,strong,span,button,summary,textarea,a')];
          const sizes = nodes.map(e => parseFloat(getComputedStyle(e).fontSize));
          nodes.forEach((e,i) => e.style.fontSize = sizes[i]*1.5+'px');
        }""")

    enlarge()
    assert p.evaluate("document.documentElement.scrollWidth - innerWidth") <= 1
    p.locator("summary", has_text="다른 방법").click()
    assert p.evaluate("document.documentElement.scrollWidth - innerWidth") <= 1
    p.locator(".tile", has_text="몇 줄 적기").click()
    enlarge()
    assert p.evaluate("document.documentElement.scrollWidth - innerWidth") <= 1


def test_craft_stamp_contrast_and_edges(device):
    p = device()
    assert p.locator(".hero").evaluate("e => getComputedStyle(e).backgroundColor") == "rgb(185, 240, 200)"
    assert p.locator(".hero").evaluate("e => getComputedStyle(e).color") == "rgb(25, 77, 51)"
    assert p.locator(".hero").evaluate("e => getComputedStyle(e).borderTopWidth") == "2px"
    assert p.locator(".hero").evaluate("e => getComputedStyle(e).boxShadow") == "rgb(31, 28, 24) 3px 3px 0px 0px"
    assert p.locator(".action-index[aria-hidden=true]").count() == 2


def test_craft_card_papers_and_png_download(device, tmp_path):
    p = device()
    seed(p, [("연락할 때 더 편한 건?", "문자"), ("집중이 잘 되는 곳은?", "조용한 곳"), ("속상할 때 더 가까운 쪽은?", "혼자 있고 싶어요")])
    p.evaluate("cardScreen()")
    for paper in ["한지", "새벽", "숲", "밤"]:
        tap(p, paper)
        p.wait_for_function("document.querySelector('img.card').naturalWidth === 1080")
        assert p.locator(".papers button[aria-pressed=true]").inner_text() == paper
    with p.expect_download() as download:
        tap(p, "그림으로 저장하기")
    file = tmp_path / "card.png"
    download.value.save_as(file)
    assert file.read_bytes().startswith(b"\x89PNG\r\n\x1a\n")

def test_risky_free_text_pauses_and_offers_help(device):
    p = device()
    other(p, "질문에 답하기")
    # The first free-text prompt is deliberately placed after three low-pressure choices.
    for _ in range(3):
        p.locator("#view .opts button").first.click()
    p.locator("#view textarea").fill("죽고 싶어요")
    tap(p, "다음")
    assert "잠깐 멈춰도 될까요." in p.inner_text("#view")
    assert p.locator('a[href="tel:109"]').count() >= 1
    assert p.locator('a[href="tel:15770199"]').count() >= 1
    assert p.get_by_role("button", name="여기서 멈출게요", exact=True).count() == 1

def test_benign_death_idiom_does_not_trigger_crisis_pause(device):
    p = device()
    other(p, "질문에 답하기")
    for _ in range(3):
        p.locator("#view .opts button").first.click()
    p.locator("#view textarea").fill("우리 둘은 죽이 잘 맞아요")
    tap(p, "다음")
    assert "잠깐 멈춰도 될까요." not in p.inner_text("#view")

def test_story_text_is_rendered_as_text_not_html(device):
    p = device()
    other(p, "몇 줄 적기")
    p.locator("#view textarea").first.fill("<b>test</b><img src=x onerror=alert(1)>")
    tap(p, "남기기")
    assert "<b>test</b>" in p.inner_text("#view")
    assert p.locator("#view img, #view b").count() == 0

# Persona regressions: users who cannot answer, skip, or revise an answer.
def test_all_questions_can_be_skipped_without_forcing_a_profile(device):
    p = device()
    other(p, "질문에 답하기")
    for _ in range(17):
        tap(p, "넘기기")
    tap(p, "모르겠어요")
    saved = data(p)["log"][0]["ans"]
    assert len(saved) == 17
    assert all(item["a"] == "넘김" for item in saved)
    assert "이번에는 모두 넘겼어요" in p.inner_text("#view")


def test_cannot_answer_flow_keeps_uncertainty_without_inventing_a_choice(device):
    p = device()
    other(p, "질문에 답하기")
    question = p.locator("#view h2").inner_text()
    p.locator("#view button").filter(has_text=re.compile(r"^(모르겠어요|고르기 어려워요)$")).click()
    tap(p, "말하기 어려워요")
    tap(p, "멍해요")
    tap(p, "그만할래요")
    tap(p, "모르겠어요")
    saved = data(p)["log"][0]["ans"]
    item = next(x for x in saved if x["q"] == question)
    assert item["a"] == "모름"
    assert item["why"] == "멍해요"


def test_previous_answer_is_restored_and_can_be_changed(device):
    p = device()
    other(p, "질문에 답하기")
    question = p.locator("#view h2").inner_text()
    choices = p.locator("#view .opts button")
    first, second = choices.nth(0).inner_text(), choices.nth(1).inner_text()
    choices.nth(0).click()
    tap(p, "이전")
    assert p.locator("#view .opts button[aria-pressed=true]").inner_text() == first
    p.get_by_role("button", name=second, exact=True).click()
    tap(p, "그만할래요")
    tap(p, "모르겠어요")
    saved = data(p)["log"][0]["ans"]
    assert next(x for x in saved if x["q"] == question)["a"] == second



# 50 independent browser contexts: one per persona lens.
# Each run uses a fresh context and synthetic data; the persona changes the
# interaction pressure and browser environment rather than merely changing a label.
PERSONA_CASES = [
    (f"P{i:02d}", i % 5, [320, 375, 412, 768, 1280][i % 5],
     ["light", "dark"][i % 2], ["reduce", "no-preference"][i % 2])
    for i in range(1, 51)
]


@pytest.mark.parametrize("persona,mode,width,scheme,motion", PERSONA_CASES)
def test_persona_session_smoke_and_recovery(device, persona, mode, width, scheme, motion):
    """50개 persona 각각 새 브라우저 컨텍스트에서 핵심 여정과 복구를 확인한다."""
    p = device(color_scheme=scheme, reduced_motion=motion)
    p.set_viewport_size({"width": width, "height": 800})
    assert p.locator("#view.home .welcome h2").inner_text() == "몰라도 괜찮아요."
    other(p, "질문에 답하기")
    first_question = p.locator("#view h2").inner_text()
    expected_revised_answer = None

    if mode == 0:  # 빠른 사용자 / 명확한 선택
        p.locator("#view .opts button").first.click()
        assert p.locator("#view h2").inner_text() != first_question
    elif mode == 1:  # 답하기 어려운 사용자
        p.locator("#view button").filter(
            has_text=re.compile(r"^(모르겠어요|고르기 어려워요)$")
        ).first.click()
        tap(p, "말하기 어려워요")
        tap(p, "멍해요")
        assert data(p)["log"] == []
    elif mode == 2:  # 질문을 건너뛰는 사용자
        tap(p, "넘기기")
        assert data(p)["log"] == []
    elif mode == 3:  # 답을 바꾸는 사용자
        choices = p.locator("#view .opts button")
        second = choices.nth(1).inner_text()
        choices.nth(0).click()
        tap(p, "이전")
        p.get_by_role("button", name=second, exact=True).click()
        expected_revised_answer = second
    else:  # 여러 질문을 넘긴 뒤 중단하는 사용자
        tap(p, "넘기기")
        tap(p, "넘기기")
        assert data(p)["log"] == []

    # The user can stop without being forced to manufacture a complete profile.
    tap(p, "그만할래요")
    tap(p, "모르겠어요")
    assert len(data(p)["log"]) == 1
    assert len(data(p)["log"][0]["ans"]) >= 1
    if expected_revised_answer is not None:
        revised = next(item for item in data(p)["log"][0]["ans"] if item["q"] == first_question)
        assert revised["a"] == expected_revised_answer
    assert p.evaluate("document.documentElement.scrollWidth") == width
    assert p.errors == [], f"{persona}: {p.errors}"
