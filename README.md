# 모름도 괜찮아

말로 답하지 않아도 그림과 짧은 보기를 눌러 남길 수 있는 자기 알아가기 사이트입니다. 심리검사도 진단도 아닙니다.

## 켜기

```
pip install -r requirements.txt
uvicorn server.main:app --no-access-log
```

브라우저에서 http://127.0.0.1:8000 을 엽니다. 기록 DB는 `data/moreum.db`에 생기고, `MOREUM_DB`로 위치를 바꿀 수 있습니다.

도커로 켤 때: `docker build -t moreum .` 다음 `docker run -p 8000:8000 -v moreum:/data moreum`

## 구조

| 위치 | 하는 일 |
|---|---|
| `src/data.js` | 질문, 보기, 그림, 주제 표. 문구는 여기만 고칩니다 |
| `src/store.js` | 기록의 모양 맞추기, 브라우저 저장, 합치기, 지우기와 되돌리기, 백업 |
| `src/draft.js` | 하다 만 것 임시 저장과 이어 하기 |
| `src/about.js` | 나 설명서. 고른 답을 문장으로 옮기는 표와 화면 |
| `src/card.js` | 나 설명서를 그림 한 장으로. 기기 안에서만 그린다 |
| `src/privacy.html` | 개인정보 처리방침 |
| `src/risk.js` | 적은 글에서 도움이 급할 수 있는 말 찾기 |
| `src/review.js` | 모아 보기, 눈에 띄는 점, 꺼내기 |
| `src/sync.js` | 앱과 웹 잇기, 기록 잠그기. 보관함은 curriculum-routine-v3의 `backend/vault.py` |
| `src/app.js` | 화면 흐름 |
| `src/style.css`, `src/theme.js` | 종이·잉크 디자인과 기기/밝게/어둡게 테마 |
| `server/main.py`, `server/db.py` | FastAPI와 SQLite. 잠긴 기록 보관 |
| `server/backup.py` | 켜 둔 채로 DB 백업 |
| `build.py` | `src`를 파일 하나(`dist/index.html`)로 합치기 |

## 안드로이드 앱

`android/`는 `python build.py app`으로 만든 화면과 글꼴을 통째로 담은 앱입니다. 인터넷은 "앱과 웹 잇기"를 켰을 때만 쓰고, `Site.java`가 보관함 말고는 막습니다. 오늘의 질문 위젯, 앱 잠그기, 하루 한 번 알림은 `src/phone.js`에 있습니다. 올리는 방법은 [docs/STORE.md](docs/STORE.md)를 봅니다.

## 기록은 어떻게 지키나

- 기본은 브라우저에만 저장합니다. "앱과 웹 잇기"를 켤 때만 서버에 보냅니다.
- 가입이 없습니다. 기기에서 만든 28글자 열쇠로 기록을 잠근 뒤(AES-GCM) 보내므로 서버는 내용을 읽을 수 없습니다.
- 열쇠를 잃어버리면 서버의 기록은 복구할 수 없습니다.
- 두 기기가 동시에 저장하면 합칩니다. 한쪽에서 지운 것은 되살리지 않습니다.
- 잠그기는 브라우저 규칙 때문에 `https` 주소나 `localhost`에서만 됩니다.

## 나 설명서

첫 화면의 "나 알아보기"는 고르기만 하는 질문 8개입니다. 답은 바로 "설명은 글로 읽는 게 편해요" 같은 문장이 됩니다. 고른 답을 그대로 옮길 뿐, 성격을 짐작하지 않습니다. 맞지 않는 문장은 "지금은 아니에요"로 뺄 수 있고, 답이 바뀌면 전에 고른 것도 함께 보입니다. 보기 문구를 바꾸면 `src/about.js`도 고쳐야 하며, 시험이 어긋난 것을 찾아 줍니다.

## "눈에 띄는 점"의 규칙

관련된 질문에서 같은 쪽을 4개 이상, 서로 다른 3일 이상에 걸쳐 골랐고, 보기를 아무렇게나 눌렀을 때 그만큼 겹칠 확률이 0.5% 이하일 때만 말합니다. 이 숫자들은 직접 정한 것이고 연구로 검증한 기준이 아닙니다. 우연이 아니라는 뜻이지, 성격이라는 뜻이 아닙니다.

## 시험

```
pip install -r requirements-dev.txt && playwright install chromium
pytest
```

## Craft v2 화면과 검증

따뜻한 아이보리 종이(`#faf6ee`), 에스프레소 잉크(`#1f1c18`), 세이지 도장(`#b9f0c8`), 테라코타 표시를 씁니다. 질문·기록·백업·설정·개인정보 페이지와 저장하는 나 설명서 카드가 같은 디자인을 따릅니다. 아래의 “화면” 단추로 기기 설정/밝게/어둡게를 바꿀 수 있고, 선택은 이 기기에만 남습니다. 글꼴과 삽화는 계속 오프라인으로 동작합니다.

Android의 큰 글자는 기존 `WebSettings.setTextZoom(fontScale * 100)`을 그대로 따릅니다. 어두운 배경은 기기 E2E가 요구하는 `rgb(20, 18, 25)`(`#141219`)와 네이티브 창의 색을 일치시켰습니다. 출시 앱의 첫 화면은 `android/test/release-screen.sh`가 새 UIAutomator 트리를 최대 12번 읽고, 압축/전체 트리를 번갈아 검사합니다. 창 덤프는 실패 진단용이며, 앱 이름과 실제 첫 화면 문구가 없는 트리는 통과시키지 않습니다.

PR의 `checks`는 전체 pytest, JavaScript 문법 검사, Python 기본 정확성 린트, 셸 문법, 정적 빌드 동기화를 확인합니다. `android`는 출시 빌드·Android Lint와 API 34/36 기기 시험을 수행하며 PR에서는 배포용 `app-build` 가지를 덮어쓰지 않습니다. 서비스 워커와 Windows 전용 패키징은 현재 저장소에 없습니다.

```sh
python -m ruff check --isolated --select E4,E7,E9,F .
for file in src/*.js android/test/*.mjs; do node --check "$file" || exit; done
bash -n android/test/*.sh android/sign.sh
python -m pytest -q
python build.py app
```

## 공개하기 전에

- 서버를 프록시(Fly, Render, Cloudflare 등) 뒤에 두면 `TRUST_PROXY=1`을 넣습니다. 안 넣으면 보관함 만들기 제한이 모두에게 한꺼번에 걸립니다. 프록시 없이 바로 열 때는 넣지 않습니다.
- `CONTACT_EMAIL`에 문의 이메일을 넣습니다. 개인정보 처리방침에 표시됩니다. 방침은 코드 동작에 맞춰 쓴 것이고 법률 검토는 받지 않았습니다.
- 백업은 `python -m server.backup`으로 합니다. 하루에 한 번 돌리고, 다른 곳에도 복사해 둡니다.
- **Vercel에 올릴 때:** 저장소를 그대로 가져오면 `vercel.json`대로 `dist/`만 올라갑니다. 기록은 각자의 브라우저에 남고, 앱과 웹 잇기를 켠 사람의 잠긴 기록만 커리큘럼 루틴 서버의 보관함에 저장됩니다. `src/`를 고치면 `python build.py`를 돌린 뒤 `dist/`도 함께 올립니다.
- `server/`는 내 컴퓨터에서 시험할 때 씁니다. 공개한 사이트와 앱은 이 서버를 쓰지 않습니다. 따로 띄우려면 `src/sync.js`의 `VAULT` 주소도 바꿔야 합니다.
- `server/`를 Fly.io에 올릴 때: `fly launch --no-deploy --copy-config` → `fly volumes create moreum_data --size 1 --region nrt` → `fly secrets set CONTACT_EMAIL=내이메일` → `fly deploy` → `fly scale count 1`. 실제로 올려 보지는 못했습니다.
- 글꼴은 `dist/fonts`에 들어 있어 구글에 접속하지 않습니다. 바꿀 때만 `python build.py fonts`를 돌립니다.
- 위험한 문장 감지(`src/risk.js`)는 정해 둔 표현을 찾는 것이라 놓칠 수 있습니다. 전문가의 확인이 필요합니다.
- 질문이 이해되는지, 도움이 되는지는 아직 확인하지 못했습니다. 정신건강 전문가의 검토도 받지 않았습니다.
