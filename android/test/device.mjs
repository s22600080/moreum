// 에뮬레이터에서 앱을 실제로 써 본다. CI(.github/workflows/android.yml)가 부른다.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { _android } from 'playwright-core';

const PKG = 'app.moreum.note';
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const sh = (...a) => execFileSync('adb', ['shell', ...a], { encoding: 'utf8', maxBuffer: 1 << 27, timeout: 30000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (n) => writeFileSync(`${out}/${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 27, timeout: 30000 }));
const focus = () => sh('dumpsys window | grep -E "mCurrentFocus|mFocusedApp"');
const until = async (what, fn, ms = 15000) => {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) throw new Error(`기다려도 안 됨: ${what}`);
    await wait(300);
  }
};
const tapText = (re) => {
  let m = null; // 가상 기기가 느리면 화면이 늦게 뜬다
  for (let k = 0; k < 6 && !m; k += 1) {
    if (k) sh('sleep 1.5');
    m = sh('rm -f /sdcard/u.xml; uiautomator dump /sdcard/u.xml >/dev/null 2>&1; cat /sdcard/u.xml 2>/dev/null; true').match(new RegExp(`${re}[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`, 'i'));
  }
  if (!m) throw new Error(`화면에 없음: ${re}`);
  sh(`input tap ${(+m[1] + +m[3]) / 2} ${(+m[2] + +m[4]) / 2}`);
};
const report = [];
let bad = 0;
const check = async (name, fn) => {
  if (/Application Not Responding: (?!app\.moreum\.note)/.test(focus())) try { tapText('text="Wait"'); await wait(1500); } catch { /* 가상 기기의 다른 앱이 멈춘 창만 치운다 */ }
  try {
    const v = await fn();
    report.push(`통과  ${name}${v ? ` (${v})` : ''}`);
  } catch (e) {
    bad += 1;
    report.push(`실패  ${name}: ${String(e.message).split('\n').slice(0, 4).join(' / ')}`);
    try { shot(`fail-${bad}`); } catch { /* 화면을 못 찍어도 계속 */ }
  }
  console.log(report.at(-1));
  writeFileSync(`${out}/report.txt`, report.join('\n') + '\n');
};

process.on('uncaughtException', (e) => { console.log(e); writeFileSync(`${out}/report.txt`, `${report.join('\n')}\n중단: ${e.stack}\n`); process.exit(1); });
process.on('unhandledRejection', (e) => { throw e; });
const [device] = await _android.devices();
sh('settings put global window_animation_scale 0; settings put global transition_animation_scale 0; settings put global animator_duration_scale 0');
sh('settings put secure anr_show_background 0; settings put global hide_error_dialogs 1; am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null');
sh('cmd connectivity airplane-mode enable');
sh(`logcat -c; am force-stop ${PKG}; am start -W -n ${PKG}/.MainActivity`);
const withTimeout = (promise, ms, label) => Promise.race([
  promise,
  new Promise((_, rej) => setTimeout(() => rej(new Error(`시간 초과: ${label}`)), ms)),
]);
const attach = async () => {
  let lastErr;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const wv = await device.webView({ pkg: PKG }, { timeout: 25000 });
      return await withTimeout(wv.page(), 25000, 'WebView page attach');
    } catch (e) {
      lastErr = e;
      sh(`am start -W -n ${PKG}/.MainActivity >/dev/null 2>&1; true`);
      await wait(1500);
    }
  }
  throw lastErr;
};
let page = await attach();
const errors = [];
const listen = () => page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
listen();
const text = () => page.evaluate(() => document.body.innerText).catch(() => ''); // 화면이 넘어가는 중이면 빈 글자
const reopen = async () => {
  sh(`am force-stop ${PKG}`);
  await wait(2500); // 시험 도구가 꺼진 화면을 놓을 시간을 준다. 안 그러면 옛 화면에 붙는다
  sh(`am start -W -n ${PKG}/.MainActivity`);
  await wait(2000);
  for (let k = 0; ; k += 1) {
    try { page = await attach(); await page.evaluate(() => typeof load()); break; } catch (e) { if (k > 5) throw e; await wait(1500); }
  }
  listen();
};

await check('비행기 모드에서 첫 화면', async () => {
  await until('첫 화면', async () => (await text()).includes('몰라도 괜찮아요'));
  await wait(1500);
  shot('01-home');
  return `WebView ${(await page.evaluate(() => navigator.userAgent)).match(/Chrome\/(\d+)/)[1]}`;
});
const click = (t) => page.locator(`button:has-text("${t}")`).first().click({ timeout: 20000 });
const mine = () => /mCurrentFocus.*app\.moreum\.note/.test(focus());

await check('뒤로 가기: 처음 화면으로 온 다음 앱을 나간다', async () => {
  await click('지난 기록');
  await until('기록 화면', async () => !(await text()).includes('나 알아보기'));
  sh('input keyevent BACK');
  await until('처음 화면', async () => (await text()).includes('나 알아보기'));
  if (!mine()) throw new Error('너무 일찍 나갔다');
  sh('input keyevent BACK');
  await until('나감', () => !mine());
  await reopen();
});
await check('질문에 답하면 문장이 생기고 껐다 켜도 남는다', async () => {
  await click('나 알아보기');
  await wait(600);
  shot('02-question');
  for (let k = 0; k < 16; k += 1) {
    if ((await text()).includes('비슷하거나 조금 편해요')) break;
    const opt = page.locator('#view .opts button').first();
    if (await opt.count()) await opt.click({ timeout: 20000 });
    await wait(250);
    const nextBtn = page.locator('#view button.main:has-text("다음")').first();
    if (await nextBtn.count()) {
      await nextBtn.click({ timeout: 20000 });
      await wait(250);
    }
  }
  await wait(500);
  await click('비슷하거나 조금 편해요');
  await wait(800);
  shot('03-about');
  const n = await page.evaluate(() => load().log.length);
  await reopen();
  await until('기록', async () => (await text()).includes('나 설명서 보기'));
  if (!n) throw new Error('기록이 없다');
});
await check('갑자기 꺼져도 방금 남긴 것이 그대로다', async () => {
  for (const [act, want] of [["localStorage.setItem('kill', '1')", '1'], ["localStorage.removeItem('kill')", null]]) {
    await page.evaluate(act);
    await reopen(); // 기다리지 않고 바로 강제로 끈다
    const got = await page.evaluate(() => localStorage.getItem('kill'));
    if (got !== want) throw new Error(`${act} → ${got}`);
  }
});
await check('알림을 켜면 권한을 묻고 예약된다', async () => {
  await click('앱 설정');
  await click('하루 한 번 질문 알림');
  await until('권한 창', () => focus().includes('permissioncontroller'));
  tapText('permission_allow_button"');
  await until('켜짐', async () => (await text()).includes('오지 않아요 · 켜짐'));
  await until('예약', () => sh('dumpsys alarm').includes(`${PKG}.RING`));
  await wait(1000);
  shot('04-settings');
});
await check('이미 답한 날에는 알림이 오지 않고, 지우면 온다', async () => {
  const ring = async () => { sh(`am broadcast -a ${PKG}.RING -n ${PKG}/.Reminder`); await wait(2000); return sh('dumpsys notification --noredact').split('Archive')[0].includes('오늘의 질문 하나가 있어요'); };
  if (await ring()) throw new Error('답했는데 울렸다');
  await page.evaluate(() => { const d = load(); d.log = []; store(d); });
  await wait(500);
  if (!(await ring())) throw new Error('안 울렸다');
  sh('cmd statusbar expand-notifications');
  await wait(1500);
  shot('05-notification');
  sh('cmd statusbar collapse');
});
await check('위젯에서 바로 답하고, 고른 답은 홈 화면에 보이지 않는다', async () => {
  await click('홈 화면에 오늘의 질문 놓기');
  await wait(2500);
  shot('06-widget-ask');
  tapText('text="Add(?: automatically| to home screen)?"');
  await wait(2500);
  sh('input keyevent HOME');
  await wait(2500);
  const seen = () => { sh('rm -f /sdcard/u.xml; uiautomator dump /sdcard/u.xml'); return sh('cat /sdcard/u.xml').includes('모르겠어요'); };
  for (let k = 0; k < 4 && !seen(); k += 1) { sh(k % 2 ? 'input swipe 900 1200 150 1200 200' : 'input keyevent HOME'); await wait(2000); }
  shot('07-widget');
  tapText('text="모르겠어요"');
  await until('앱', mine);
  await until('결과', async () => (await text()).includes('오늘의 결과'));
  shot('08-answered');
  const a = await page.evaluate(() => load().log[0].ans);
  if (a.length !== 1 || a[0].a !== '모름') throw new Error(JSON.stringify(a));
  sh('input keyevent HOME');
  await wait(1500);
  shot('09-widget-done');
  sh('uiautomator dump /sdcard/u.xml');
  if (!sh('cat /sdcard/u.xml').includes('오늘은 남겼어요')) throw new Error('위젯이 안 바뀌었다');
  sh(`am start -n ${PKG}/.MainActivity`);
  await wait(1000);
});
await check('상담 전화를 누르면 번호가 들어간 전화 화면이 열린다', async () => {
  await page.evaluate(() => { setTimeout(() => document.querySelector('footer a[href="tel:109"]').click(), 200); });
  await until('전화', () => /dialer/i.test(focus()));
  await wait(1500);
  shot('10-dial');
  await reopen(); // 시험 도구는 전화 주소로 넘어가는 줄 알고 계속 기다린다
});
await check('백업 파일을 저장한다', async () => {
  await page.evaluate(() => { home(); });
  await click('지난 기록');
  await wait(400);
  await page.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await page.locator('button', { hasText: /꺼내기|백업/ }).first().click();
  await wait(600);
  shot('11-backup');
  await click('백업 파일로 저장');
  await until('저장 화면', () => /documentsui/i.test(focus()));
  await wait(1500);
  tapText('text="SAVE"');
  await until('내용', () => { try { return JSON.parse(sh('cat /sdcard/Download/*.json /sdcard/Documents/*.json 2>/dev/null; true')).app === 'moreum'; } catch { return false; } });
  await until('앱', mine);
});
await check('나 설명서를 그림 카드로 저장한다', async () => {
  await page.evaluate(() => { const d = load(); d.log = [{ ...stamp(), d: '오늘', ans: [{ q: '연락할 때 더 편한 건?', a: '문자' }, { q: '집중이 잘 되는 곳은?', a: '조용한 곳' }, { q: '속상할 때 더 가까운 쪽은?', a: '혼자 있고 싶어요' }], obs: [] }]; store(d); aboutScreen(); });
  await click('그림 카드로 만들기');
  await until('그림', () => page.evaluate(() => document.querySelector('img.card').naturalWidth === 1080));
  await wait(800);
  shot('11b-card');
  await click('그림으로 저장하기');
  await until('저장 화면', () => /documentsui/i.test(focus()));
  await wait(1500);
  tapText('text="SAVE"');
  await until('파일', () => /PNG/.test(sh('for f in /sdcard/Download/*.png /sdcard/Documents/*.png; do head -c 4 "$f" 2>/dev/null; done; true')));
  await until('앱', mine);
});
await check('앱과 웹을 열쇠로 잇는다', async () => {
  // 진짜 서버 대신 같은 규칙으로 답하는 것을 둔다
  let kept = null; const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
  const say = (r, status, body) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
  await page.route('**/api/v1/vault', (r) => { const m = r.request().method(), b = r.request().postData() ? JSON.parse(r.request().postData()) : null;
    if (m === 'OPTIONS') return say(r, 204, {});
    if (m === 'POST') { kept = { blob: b.blob, rev: 1 }; return say(r, 201, { rev: 1 }); }
    if (!kept) return say(r, 404, {});
    if (m === 'GET') return say(r, 200, kept);
    if (m === 'PUT') { kept = { blob: b.blob, rev: kept.rev + 1 }; return say(r, 200, { rev: kept.rev }); }
    kept = null; return say(r, 200, { ok: true }); });
  await page.evaluate(() => syncScreen());
  await click('열쇠 만들고 켜기');
  await until('켜짐', async () => (await text()).includes('앱과 웹 잇기가 켜져 있어요'));
  shot('11c-link');
  if (kept.blob.includes('문자')) throw new Error('잠그지 않고 보냈다');
  await page.evaluate(() => { const d = load(); d.log = [{ ...stamp(), d: '오늘', ans: [{ q: '연락할 때 더 편한 건?', a: '전화' }], obs: [] }, ...d.log]; store(d); });
  await until('올림', () => kept.rev > 1);
  await click('끄고 서버의 기록 지우기');
  await until('지움', () => kept === null);
  await page.unroute('**/api/v1/vault');
});
await check('글꼴이 앱 안에서 나온다', async () => {
  await page.evaluate(() => document.fonts.load('16px "Gowun Batang"', '몰라도').then((l) => { if (!l.length) throw new Error('없음'); }));
  await page.evaluate(() => { home(); });
  await wait(500);
  shot('12-home');
});
await check('어두운 화면과 큰 글자', async () => {
  sh('cmd uimode night yes; settings put system font_scale 1.5');
  await wait(1000);
  await reopen();
  await until('처음', async () => (await text()).includes('몰라도 괜찮아요'));
  await wait(800);
  shot('13-dark-big');
  const [over, bg] = await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, getComputedStyle(document.body).backgroundColor]);
  sh('cmd uimode night no; settings put system font_scale 1.0');
  await wait(1000);
  await reopen();
  if (over > 1) throw new Error(`${over}px 넘침`);
  if (bg !== 'rgb(20, 18, 25)') throw new Error(bg);
});
await check('잠그면 휴대폰 비밀번호를 물어본다', async () => {
  // 에뮬레이터의 잠금 자격 증명 변경은 시스템 서비스 작업이다.
  // 앱이 포커스를 가진 상태에서 실행하면 시스템 전환 중 앱 창에 ANR이 기록될 수 있으므로
  // 앱을 먼저 중지한 뒤 PIN을 설정하고 새로 연결한다.
  sh(`am force-stop ${PKG}`);
  sh('locksettings set-pin 1234');
  await wait(1500);
  sh(`am start -W -n ${PKG}/.MainActivity`);
  page = await attach();
  listen();
  await until('앱 첫 화면', async () => (await text()).includes('몰라도 괜찮아요'));
  await click('앱 설정');
  await click('앱 잠그기');
  await until('켜짐', async () => (await text()).includes('열어요 · 켜짐'));
  sh(`am force-stop ${PKG}; am start -n ${PKG}/.MainActivity`);
  await wait(5000);
  if (mine()) throw new Error('묻지 않았다');
  // 비밀번호 화면이 글자를 받을 준비가 늦으면 다시 넣는다
  for (let k = 0; k < 4 && !mine(); k += 1) {
    sh('input text 1234');
    await wait(700);
    sh('input keyevent ENTER');
    await until('열림', mine, 5000).catch(() => {});
  }
  if (!mine()) throw new Error('안 열렸다');
  sh('locksettings clear --old 1234');
  page = await attach();
  listen();
});
await check('자바스크립트 오류가 없다', () => {
  if (errors.length) throw new Error(errors.slice(0, 5).join(' | '));
});
await check('앱이 멈추거나 꺼지지 않았다', () => {
  const log = sh('logcat -d -b crash,main,system');
  const m = log.match(/(FATAL EXCEPTION[^\n]*\n[^\n]*app\.moreum\.note[^\n]*\n[^\n]*|ANR in app\.moreum\.note[^\n]*)/);
  if (m) {
    writeFileSync(`${out}/anr-logcat.txt`, log.slice(Math.max(0, log.indexOf(m[0]) - 12000), log.indexOf(m[0]) + 3000));
    try { writeFileSync(`${out}/last-anr.txt`, sh('dumpsys activity lastanr')); } catch (e) { writeFileSync(`${out}/last-anr.txt`, String(e)); }
    try { writeFileSync(`${out}/processes.txt`, sh('dumpsys activity processes')); } catch (e) { writeFileSync(`${out}/processes.txt`, String(e)); }
    throw new Error(m[0]);
  }
});

sh('cmd connectivity airplane-mode disable');
writeFileSync(`${out}/report.txt`, report.join('\n') + '\n');
await device.close();
process.exit(bad ? 1 : 0);
