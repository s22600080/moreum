# 모름도 괜찮아 (Moreum) — 모바일 앱 아키텍처 및 디자인

## 1. 시스템 아키텍처

**모름도 괜찮아**는 기존 `s22600080/moreum` 웹앱의 핵심 철학("말로 답하지 않아도 고르기만 하면 나에 대한 문장이 생긴다", "모름도 답이다")을 계승하면서, 모바일 네이티브 사용성·부드러운 모션·아카이브 및 공유 카드 경험·실제 클라우드 백엔드/DB 연동을 갖춘 독립형 Expo / React Native / TypeScript 풀스택 앱입니다.

### 기술 스택
- **클라이언트 (Port 8081)**: Expo SDK 58, React Native 0.88, Expo Router(파일 기반 라우팅), TypeScript, NativeWind v4, `react-native-reanimated` v4, `react-native-svg`, `expo-haptics`, `@react-native-async-storage/async-storage`, `expo-secure-store`, `@tanstack/react-query` + `@trpc/react-query`.
- **서버 (Port 3000)**: Node.js + Express + tRPC v11 (`server/routers.ts`), Drizzle ORM + MySQL (`drizzle/schema.ts`, `server/db.ts`), Zod 입력 검증.
- **오프라인 우선 & 실시간 백엔드 동기화**:
  - 모든 기록과 임시 저장(Draft)은 `AsyncStorage`에 즉시 저장되어 네트워크 없이도 지연 없이 동작합니다.
  - 기기별 익명 식별자(`deviceId`)를 통해 MySQL 백엔드(`moreum_sessions`, `moreum_pic_rounds`, `moreum_now_logs`, `moreum_preferences`)와 자동/수동 동기화됩니다.
  - 다른 기기로 옮기거나 이어볼 수 있도록 기존 `moreum`의 **28글자 열쇠 기반 이어보기 보관함**(`moreum_vaults`)과 **나 설명서 공유 카드**(`moreum_share_cards`)를 실제 MySQL 테이블과 tRPC API로 제공합니다.

### 디렉토리 구조
- `app/_layout.tsx`: 전역 프로바이더(ThemeProvider, QueryClient, tRPC, MoreumStoreProvider, SafeArea) 및 루트 스택(탭 + 전체화면 인터랙티브 플로우).
- `app/(tabs)/`: 4개 하단 탭
  - `index.tsx` (오늘): 홈 허브, 임시 저장 이어하기, 나 알아보기 히어로, 그림 보고 누르기, 다른 방법 타일, 도움/근거 링크.
  - `manual.tsx` (나 설명서): 5개 생활 상황별 문장 카드, 변화 이력(`전에는 '...'도 골랐어요`), '지금은 아니에요' 제외 및 되돌리기, 공유 카드 스튜디오 진입.
  - `archive.tsx` (기록함): 모아 보기(통계적 겸손함 기준의 '눈에 띄는 점' + 접어두기 집계 + 나를 느끼기), 타임라인(필터·2단계 삭제·되돌리기), 몇 줄 기록 타임라인.
  - `settings.tsx` (돌봄·설정): 클라우드 이어보기(28글자 열쇠 발급/입력/해제), 테마 전환, 백업 내보내기·불러오기(비파괴 병합), 위기 상담 전화·자가 점검, 이상한 질문 복구, 전체 초기화.
- `app/session.tsx`: 질문 흐름(나 알아보기 8문항 / 질문에 답하기 17문항 / 멍할 때 5문항), '요즘만' 토글, '모르겠어요' 6갈래 돌봄 분기, 위기 문장 감지, 완료 후 기분 확인 및 결과 화면.
- `app/pictures.tsx`: 24쌍의 커스텀 `react-native-svg` 그림 고르기 플로우 및 결과 갤러리.
- `app/now.tsx`: 지금 몸과 주변 감각 18개 빠른 누르기 플로우 및 빈도 요약.
- `app/experiment.tsx`: 26개 초소형 '해보기' 실험 카드 및 반응 기록.
- `app/story.tsx`: '이어지는 나' 3줄 기록(지난 장면·지금·곧 할 일) + 위기 표현 감지.
- `app/share-card.tsx`: 나 설명서 공유 카드 스튜디오(4종 한지/보라/숲/노을 테마, 항목 선택, 텍스트 복사·공유·서버 스냅샷 코드 생성).
- `app/care.tsx`: NIMH 2주 자가 점검, 즉시 위기 상담 화면, 앱을 만든 이유(연구 근거).
- `shared/moreum/`: 클라이언트·서버·테스트가 공유하는 순수 도메인 모듈
  - `data.ts`: 19개 주제 160+ 질문, 24개 적기 질문, 18개 지금 여기 항목, 24쌍 SVG 그림 데이터, 5개 주제 묶음(`THEMES`), 26개 해보기(`TRY`), 12개 쉬어가기(`EASY`), 9개 도움 징후(`SIGNS`).
  - `about.ts`: 5개 생활 칸 문장 변환 표(`ABOUT`), 나 설명서 조합·변화 추적·우선순위 질문 추출(`aboutMe`, `aboutSteps`, `aboutText`).
  - `review.ts`: 우연 확률(`luck <= 0.005`, 3일 이상, 4개 이상 일치) 기반 '눈에 띄는 점'(`notices`), 집계(`tally`), 요약(`countLine`).
  - `risk.ts`: 직접 적은 글의 위기 표현 감지(`risky`, 무해 관용구 예외 처리 포함).
  - `store-logic.ts`: 정규화(`normalize`), 삭제 표시(`gone`)를 존중하는 다중 기기 병합(`merge`), 백업 생성·복원(`backupText`, `readBackup`), 항목 목록화(`items`).
- `components/moreum/`: 재사용 UI 컴포넌트 (`PicIllustration.tsx`, `AnimatedCard.tsx`, `CrisisBanner.tsx`, `ConfirmModal.tsx`, `UndoToast.tsx`).
- `lib/moreum-store.tsx`: 로컬(`AsyncStorage`) + 임시저장(`Draft`) + 서버(tRPC) 동기화 상태 관리 컨텍스트.
- `drizzle/schema.ts`, `server/db.ts`, `server/routers.ts`: MySQL 스키마, 커넥션 풀(idle timeout 안전 설정), tRPC API.

---

## 2. 비주얼 디자인 시스템

기존 `s22600080/moreum`의 따뜻한 한지(韓紙) 질감과 차분한 매화-보라(Plum Indigo) 레퍼런스 스타일을 계승하고, 모바일 네이티브 환경에 맞춘 촉각적 종이 카드·여유로운 리듬·다크모드 야간 보라 팔레트로 한 차원 정교하게 다듬었습니다.

- **Design Movement (디자인 사조)**: **Warm Editorial Stationery (따뜻한 한지 문구·에디토리얼 미니멀리즘)** — 시험지나 진단 앱의 차가운 UI를 의도적으로 피하고, 손에 쥐기 편한 두꺼운 미색 종이 카드에 조용히 문장을 모아 두는 감성.
- **Core Principles (핵심 원칙)**:
  1. **무압박 여백 (Zero-Pressure Breathing Room)**: 한 화면에 하나의 질문, 넉넉한 상하 여백과 둥근 모서리(`18–24px`)로 인지 부하를 낮춥니다.
  2. **비평가적 위계 (Non-Judgmental Hierarchy)**: 점수, 등급, 스트릭(연속 출석 강박), 빨간 배지를 일절 두지 않으며 '모르겠어요'와 '넘기기'를 자연스러운 동등 선택지로 배치합니다.
  3. **촉각적 종이 카드 (Tactile Paper Surfaces)**: 미세한 바닥 그림자와 테두리 대비로 버튼을 누를 때 실제로 종이 카드를 살짝 눌러 선택하는 듯한 물리적 피드백을 제공합니다.
  4. **돌봄의 상시 접근성 (Quiet Care Always Within Reach)**: 위기 도움 안내는 방해하지 않으면서도 언제든 한 번의 탭으로 닿을 수 있는 자리에 머뭅니다.
- **Color Philosophy (색채 철학)**:
  - 밝은 모드 배경은 눈부신 순백 대신 햇빛 머금은 미색 한지(`#F4F0E8`)와 따뜻한 종이 카드(`#FFFDFA`)를 사용해 오랜 시간 바라봐도 눈이 편안합니다.
  - 깊은 매화-보라(`#5B4B8A`)는 차분한 사색과 포용감을, 연라벤더(`#ECE7F6`)는 선택됨과 부드러운 완충을, 따뜻한 세이지 그린(`#5F8F57`)과 어스 앰버(`#D69E4E`)는 자연스러운 보조 감각을 담당합니다.
  - 다크 모드는 밤에 침대 위에서 누워 볼 때 눈이 시리지 않도록 깊은 밤보라(`#14121A` / `#1E1B27`)와 부드러운 라일락(`#B9A9EE`)을 사용합니다.
- **Layout Paradigm (레이아웃 패러다임)**: 한 손 엄지 영역에 핵심 선택지를 배치하는 **집중형 단일 칼럼 & 에디토리얼 엽서 레이아웃**. 홈은 비대칭 리듬(히어로 카드 → 그림 듀오 프리뷰 카드 → 2열 촉각 타일)으로 시선을 자연스럽게 이끌고, 질문 화면은 상단 얇은 진행선 + 중앙 질문 + 하단 엄지 도달 선택지로 구성합니다.
- **Signature Elements (시그니처 모티프)**:
  1. **말줄임표 조약돌 마크 (`...`)**: "잠시 멈춰도, 몰라도 괜찮아"를 상징하는 둥근 조약돌 말풍선과 세 개의 점.
  2. **커스텀 기하학 SVG 그림 카드 24쌍**: 낮/밤, 물/나무, 둥근 것/곧은 것 등 말로 설명하기 어려운 선호를 직관적으로 누르게 하는 미니멀 일러스트.
  3. **나 설명서 엽서 카드**: 고른 답이 그대로 다정한 한국어 문장으로 바뀌어 쌓이는 문구류 스타일 아카이브 카드 및 공유 엽서.
- **Interaction Philosophy (인터랙션 철학)**: 누르는 순간 가벼운 햅틱(`ImpactFeedbackStyle.Light`)과 미세한 축소 탄성(`scale 0.97`)으로 응답하며, 모든 되돌리기(이전 질문, 문장 제외 취소, 기록 삭제 취소)는 공포감 없이 한 번에 복구할 수 있습니다.
- **Animation (애니메이션 원칙)**: `react-native-reanimated` 기반의 빠르지 않고 숨 쉬듯 부드러운 전환(220~300ms, 부드러운 ease-out 및 미세한 수직 페이드 `translateY 10 → 0`). 과장된 바운스나 화려한 파티클을 배제해 감정적으로 예민한 날에도 거슬리지 않도록 설계합니다.
- **Typography System (타이포그래피 시스템)**:
  - **제목·질문·설명서 장 제목**: 한국어 명조(Serif) 계열의 따뜻하고 단정한 인쇄물 느낌 (`22–26px`, 넉넉한 행간 `1.45–1.55`, `word-break: keep-all`).
  - **선택지·본문·문장**: 높은 가독성의 산세리프 (`15–17px`, 행간 `1.5–1.65`).
  - **보조 안내·날짜·출처**: 차분한 뮤트 톤 (`12–14px`).
- **Brand Essence (브랜드 본질)**: "말로 설명하기 어려운 날에도, 짧은 보기와 그림을 고르기만 하면 나를 이해하는 문장이 조용히 쌓이는 자기 알아가기 공간." — **다정한, 부담 없는, 솔직한**.
- **Brand Voice (브랜드 보이스)**: 평가하지 않고 곁에서 조용히 건네는 존댓말 해요체.
  - 예시 1: *"몰라도 괜찮아요. 고르다 보면 나에 대한 문장이 하나씩 생겨요."*
  - 예시 2: *"이번에는 '모름'이나 넘긴 답만 있었어요. 지금은 답하기 어려운 상태였다는 것까지가 결과예요."*
- **Wordmark & Logo (워드마크 & 로고)**: 깊은 매화-보라 정사각형 바탕 위에 따뜻한 미색 조약돌 말풍선과 세 점(`...`), 그리고 뒤편의 연라벤더 초승달 후광으로 구성된 미니멀 심볼.
- **Signature Brand Color (시그니처 컬러)**: **Deep Plum Indigo `#5B4B8A`** (다크 모드: **Soft Lilac `#B9A9EE`**).
