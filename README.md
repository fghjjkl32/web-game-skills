**한국어** | [English](README.en.md) | [日本語](README.ja.md) | [简体中文](README.zh-CN.md) | [Español](README.es.md)

# web-game-skills

코딩 에이전트가 브라우저 게임을 만들 때 반복해서 저지르는 실수를 막기 위한 스킬 모음입니다. 열린 [Agent Skills](https://agentskills.io/specification) 형식(`skills/<이름>/SKILL.md`)으로 작성했기 때문에 Claude Code, Codex CLI, Gemini CLI, Cursor, GitHub Copilot에서 같은 파일을 그대로 씁니다.

스킬은 15개이고, 그중 `process-cleanup`은 에이전트 훅으로도 동작합니다. 각 스킬에는 에이전트가 따라야 할 규칙과, 규칙을 실제로 지키게 만드는 스크립트(헤드리스 브라우저 플레이 드라이버, 에셋 출처 검사기, 밸런스 시뮬레이터, 한국어 조사 처리기 등)가 들어 있습니다.

![예제 게임 Timber Camp를 플레이테스트 드라이버로 진행한 장면](docs/images/timber-camp-play.gif)

## 왜 필요한가요

에이전트에게 "게임 하나 만들어 줘"라고 맡기면 코드는 돌아가는데 사람이 보기에는 어딘가 이상한 결과물이 자주 나옵니다. 이 저장소의 규칙은 실제로 에이전트가 만든 게임에서 사람이 지적했던 문제에서 출발했습니다.

| 자주 보이는 증상 | 원인 | 이 키트가 하는 일 |
|---|---|---|
| "테스트 다 통과했습니다"라고 했는데 시작 버튼이 눌리지 않습니다 | 단위 테스트와 봇은 내부 상태만 읽습니다. 헤드리스 탭에서는 `requestAnimationFrame`이 멈춰 화면이 검게 나오기도 합니다 | `web-game-playtest`가 실제 마우스와 키 입력으로 게임을 플레이하고 단계마다 스크린샷을 남깁니다. 직접 플레이하지 않았다면 보고서 첫 줄에 "Not actually playtested"를 쓰게 합니다 |
| 이모지 아이콘, 둥근 CSS 상자, 캔버스 도형으로 그린 캐릭터 때문에 "AI가 만든 티가 난다"는 말을 듣습니다 | 에이전트는 가장 빨리 그릴 수 있는 방법을 고릅니다 | `game-anti-slop` 체크리스트가 이런 요소를 금지하고, `asset-harmonize`가 공개 라이선스 에셋 묶음을 찾아 외곽선, 채도, 크기가 서로 맞는지 비교합니다 |
| 라이선스를 모르는 그림이 섞이거나, 출처 표기가 빠집니다 | "무료"라고 적힌 페이지를 라이선스로 착각합니다 | 에셋마다 출처, 라이선스, sha256을 `assets/manifest.json`에 기록하고 `asset-check.mjs`가 NC·ND·불명 라이선스를 거부합니다. CC-BY 같은 표기 의무 라이선스는 `THIRD_PARTY_NOTICES.md`로 모읍니다 |
| 두 시간째 같은 판만 반복해야 다음 단계가 열립니다 | 손으로 정한 비용을 실제 플레이 시간과 맞춰 보는 일이 드뭅니다 | `game-balance-sim`이 플레이어 유형별로 마일스톤 도달 시간과 정체 구간을 몇 초 안에 계산합니다 |
| "삽가 나타났습니다", "물으로 이동합니다" 같은 문장이 나옵니다 | 변수 뒤에 조사를 고정해 두었습니다 | `korean-ui-copy`의 `josa.js`가 받침, ㄹ 받침, 숫자, 영문 약어를 보고 조사를 고릅니다 |
| 에이전트가 끝난 뒤에도 dev 서버와 헤드리스 Chrome이 몇 시간씩 CPU를 씁니다 | 백그라운드로 띄운 프로세스를 잊습니다. `pkill node`로 정리하면 사용자 프로세스까지 죽습니다 | `process-cleanup`이 에이전트가 띄운 PID만 기록해 두었다가 그것만 종료합니다 |
| 업데이트한 뒤 저장 데이터가 사라집니다 | 예전 저장을 읽지 못하면 새 저장으로 덮어쓰거나, 같은 출처의 다른 게임까지 `localStorage.clear()`로 지웁니다 | `save-migration`이 버전과 마이그레이션, 백업이 있는 저장소를 제공합니다 |
| 프로토타입을 원했는데 비평 라운드와 스토어 이미지까지 만들어 토큰을 많이 씁니다 | 목표 수준을 정하지 않고 시작합니다 | `game-scope`가 처음에 수준, 예산, 사용할 스킬, 그림 방식을 묻고 `brief.md`에 기록합니다. 다른 스킬은 이 파일을 먼저 읽습니다 |
| `brief.md`에 적어 둔 스킬을 에이전트가 끝까지 열어 보지 않고 "완료"라고 보고합니다 | 스킬을 골라 두기만 하고, 끝에서 적용했는지 확인하는 단계가 없습니다 | `game-scope`가 스킬마다 끝에 있어야 할 것과 증거 파일을 `checklist.md`에 적고, 완료 보고 전에 각 스킬의 `SKILL.md`를 다시 읽고 증거를 채우게 합니다. 증거 파일이 없으면 `audit.mjs`가 실패합니다 |
| 데모인데 튜토리얼, 일시정지, 게임 오버 화면이 없고 점수는 구석의 작은 글자로만 보입니다 | 규칙만 만들고 화면 흐름과 안내를 빼먹습니다 | `game-ui-ux`가 데모 수준에서도 시작 화면(소리 끄기 포함), 코치마크 튜토리얼, 요소마다 소개 카드, 읽히는 HUD, 일시정지, 끝 화면과 다시 하기를 요구하고, 번호 매긴 점검표로 스크린샷을 확인합니다 |

## 스킬 목록

| 스킬 | 역할 | 언제 쓰나요 | 결과물 |
|---|---|---|---|
| `game-scope` | 시작할 때 수준(프로토타입·데모·완성도 있는 무료 공개·상용), 토큰 예산, 사용할 스킬, 그림 방식(code·open·gen)을 한 화면에서 묻고, 끝날 때 고른 스킬이 모두 적용되었는지 점검합니다 | 새 게임, 큰 기능 추가, 범위나 예산 변경, 오래 유지할 취향 피드백, 완료 보고 직전 | `.web-game-skills/brief.md`, `.web-game-skills/rules.md`, `.web-game-skills/checklist.md`, 완료 전 점검(`audit.mjs`) 결과 |
| `game-core-fun` | 그림을 그리기 전에 핵심 조작 후보 2~3개를 도형만으로 만들고, 봇으로 '생각 없이 연타해도 통하는지' 검사한 뒤, 사람이 해 보고 하나를 고르게 합니다 | 새 게임이나 새 전투·퍼즐·성장 방식을 시작할 때, "지루하다"는 피드백이 있을 때 | 도형 시제품, `bot-check.mjs` 결과, `.web-game-skills/core-fun.md` |
| `game-anti-slop` | 겉모습, 이해도, 온보딩, 성장, 전투, 문구를 점검하는 체크리스트, 금지하는 기본 겉모습(어두운 격자 위의 네온 도형 등), 그리고 여러 비평가가 분야별로 점수를 매기고 고치기를 반복하는 검토 | 설계 초안을 잡을 때와 사람에게 넘기기 전 | 체크리스트 결과, `look-check.md`, 분야별 1~10점 비평과 수정 목록 |
| `game-ui-ux` | 화면 흐름(시작·일시정지·게임 오버·클리어), 세계 안에서 읽히는 HUD, 14px 이상 글자와 `devicePixelRatio`에 맞춘 캔버스, 에셋으로 만든 UI, 요소마다 소개 카드, 코치마크 튜토리얼, 실패 이유, 목표와 진행도 | HUD·메뉴·튜토리얼을 만들거나 검토할 때, "불친절하다"는 피드백, 데모 이상을 사람에게 넘기기 전 | 번호 매긴 점검 결과 `.web-game-skills/ui-audit.md` |
| `asset-harmonize` | 그림 방식 선택, 공개 에셋 찾기와 내려받기, 외곽선·채도·크기 비교, 팔레트 재채색, 게임 색에 맞춘 픽셀 효과 만들기, 출처 기록 | 스프라이트·타일·UI·아이콘·소리가 필요할 때, 출시 전 라이선스 확인 | 비교 시트 PNG, 재채색한 이미지, 효과 스프라이트 시트, `assets/manifest.json`, `THIRD_PARTY_NOTICES.md` |
| `game-balance-sim` | 경제와 성장 공식을 순수 모듈로 분리하고 헤드리스로 시뮬레이션합니다 | 업그레이드, 해금, 방치형 성장이 있을 때 | 전략별 마일스톤 도달 시간 표, 정체 구간 목록, 목표 시간에 맞춘 파라미터 |
| `korean-ui-copy` | 조사 자동 선택과 한국어 UI 문체 규칙(버튼은 명사·"~하기", 설명은 합니다체 한 문장) | 한국어 UI 문구를 쓰거나 검토할 때 | `josa()`·`format()`을 쓰는 문자열, 고친 문구 |
| `game-feel` | 히트스톱, 트라우마 기반 화면 흔들림, 이징, 소리 타이밍, 입력 속도 조절. 데모 수준에서도 핵심 이벤트마다 피드백과 소리, 소리 끄기를 넣습니다 | 동작이 밋밋하거나, 반대로 흔들림이 과해 불쾌할 때 | `feel.mjs` 헬퍼를 쓰는 이벤트별 피드백, 사람이 직접 값을 맞추는 조절 막대(`tune-panel.mjs`), 프레임 증거를 적은 `feel.md` |
| `save-migration` | 버전이 있는 저장, 마이그레이션, 백업, 접두사가 붙은 키 | 저장 형식이 바뀌거나 이미 저장을 가진 사람에게 업데이트를 낼 때 | `save.mjs` 저장소, 버전별 테스트 픽스처 |
| `game-performance` | 프레임 시간 백분위수와 끊김을 측정하고 흔한 원인을 순서대로 확인합니다 | 프레임 저하, 느린 시작, 고해상도 화면 부담, 저사양 기기 확인 | `frame-probe.mjs` 측정 결과(p50·p95·p99, 끊김 수), 품질 설정 |
| `p2p-multiplayer` | 호스트가 권한을 갖는 WebRTC 구조, 참가 코드, 호스트 이탈 처리 | 게임 서버 없이 브라우저끼리 온라인 플레이를 할 때 | 호스트·클라이언트 코드 구조, 두 탭·두 기기 테스트 절차 |
| `web-game-playtest` | 헤드리스 Chrome을 실제 입력으로 조작하는 드라이버와 플레이테스트 규칙 | 사람에게 넘기기 전, 헤드리스에서 게임이 멈추거나 검게 나올 때 | 스크린샷, `console.log`, 정해진 양식의 플레이테스트 보고서 |
| `web-game-deploy` | 단일 HTML 빌드, GitHub Pages, itch.io, CDN 캐시 함정 | dev 서버 밖으로 게임을 내보낼 때 | `inline-build.mjs`로 만든 HTML 한 파일, 배포 확인 목록 |
| `game-store-kit` | 썸네일·캡슐·아이콘·스크린샷 규칙과 크기, GIF·WebP·MP4 클립 | 스토어 페이지, 포털, 커뮤니티 글, README용 이미지 | 크기별 이미지(`fit.py`), 클립(`clip.sh`) |
| `process-cleanup` | 에이전트가 띄운 프로세스만 기록하고 종료합니다. 스킬이면서 에이전트별 훅으로도 동작합니다 | dev 서버나 헤드리스 브라우저를 띄울 때, 세션을 끝낼 때 | 기록 파일, 종료한 프로세스 목록 |

어떤 상황에서 어떤 스킬을 쓰는지는 [AGENTS.md](AGENTS.md)에도 정리되어 있습니다. 에이전트는 이 파일을 읽고 스킬을 고릅니다.

## 작동 방식

### 스킬을 필요할 때만 읽습니다

Agent Skills 형식에서 에이전트는 시작할 때 각 스킬의 `name`과 `description`만 읽습니다. 스킬 하나에 100토큰 안팎입니다. 작업이 설명에 맞으면 그때 `SKILL.md` 본문을 읽고, 본문이 가리키는 `references/` 문서는 더 필요할 때만 열며, `scripts/`는 읽지 않고 실행만 합니다. 그래서 스킬이 15개 설치되어 있어도 게임과 상관없는 작업에서는 비용이 거의 들지 않습니다.

```
skills/web-game-playtest/
  SKILL.md          ← 작업이 설명과 맞을 때 읽습니다 (75줄)
  references/       ← 본문이 가리킬 때만 읽습니다
  scripts/          ← 읽지 않고 실행합니다 (cdp-play.mjs)
```

### 작업 흐름

```mermaid
flowchart TD
  A[game-scope<br/>수준·예산·스킬·그림 방식 질문] --> B[".web-game-skills/brief.md<br/>rules.md"]
  B --> N[game-core-fun<br/>도형 시제품 비교, 사람이 선택]
  N --> C[asset-harmonize<br/>그림 방식 확인, 에셋 선택, manifest 기록]
  N --> D[game-anti-slop · game-ui-ux<br/>설계 초안 점검]
  C --> E[구현]
  D --> E
  E -.필요할 때.-> F[game-feel · game-balance-sim · korean-ui-copy<br/>save-migration · p2p-multiplayer · game-performance]
  F -.-> E
  E --> G[web-game-playtest<br/>실제 입력 플레이, 스크린샷 확인]
  G --> H[game-anti-slop<br/>넘기기 전 점검과 비평 루프]
  H -->|8점 미만 항목| E
  H --> K[game-scope<br/>완료 전 점검: checklist.md, audit.mjs]
  K --> I[web-game-deploy]
  I --> J[game-store-kit]
  P[process-cleanup<br/>세션 내내 PID 기록, 끝날 때 정리] -.-> G
```

`brief.md`에 적힌 수준과 예산이 각 스킬이 어디까지 할지를 정합니다. 예를 들어 프로토타입이면 비평 루프와 스토어 이미지를 건너뛰고 플레이테스트도 5분, 스크린샷 3~5장으로 줄입니다. `rules.md`에는 사용자가 남긴 취향 규칙("분홍색 위주 금지", "튜토리얼은 입력을 막을 것")이 날짜와 함께 한 줄씩 쌓이고, 이 규칙은 키트의 기본값보다 우선합니다.

예산을 `light`로 정하면 여러 스킬 대신 한 쪽짜리 안내(`skills/game-scope/references/light.md`)만 보고 만듭니다. 프로토타입과 데모에서만 쓸 수 있습니다. 필요한 화면은 그대로 두고 반복 점검을 줄이며, 스크린샷은 여러 장을 한 장으로 묶어서 봅니다.

### 플레이테스트 드라이버

`skills/web-game-playtest/scripts/cdp-play.mjs`는 의존성이 없는 Node 스크립트입니다. 임시 프로필로 헤드리스 Chrome을 직접 띄우고 Chrome DevTools Protocol에 WebSocket으로 연결한 뒤, JSON으로 적은 단계(`click`, `hold`, `until`, `shot` 등)를 순서대로 실행합니다.

`--measure`를 붙이면 실행 중인 게임에서 글자 크기, 이모지, 고해상도 화면의 선명도, 오류, 소리 끄기, 일시정지, 다시 하기를 직접 재서 `.web-game-skills/measure.json`에 적습니다. 데모 수준부터는 이 결과가 없거나, 실패했거나, 마지막 코드 변경보다 오래되면 `audit.mjs`가 실패합니다. 이미지나 WebGL 안의 글자, 소리의 느낌, 재미는 재지 못합니다.

- 헤드리스에서 화면이 검게 나오지 않도록 SwiftShader 렌더링과 백그라운드 스로틀링 해제 플래그를 넣어 실행합니다.
- 마우스는 CDP의 `Input` 이벤트로 보내므로 투명한 레이어가 버튼을 가리고 있으면 실제 사용자처럼 클릭이 막힙니다. `element.click()`으로는 잡히지 않는 문제입니다.
- 키 입력은 페이지 안에서 `KeyboardEvent`로 보냅니다. 헤드리스에서 CDP 키 이벤트를 쓰면 프레임이 멈추는 경우가 있기 때문입니다.
- `--raf`를 주면 `requestAnimationFrame`을 대기열로 바꿔 `{"frames": n}` 단계에서 정확히 1/60초씩 진행하고 `performance.now()`도 같이 맞춥니다. 느린 기계에서도 같은 단계가 같은 결과를 냅니다.
- 오류가 나거나 Ctrl-C로 끊어도 띄운 Chrome은 항상 종료합니다. `{"storage": "backup"}`은 `localStorage`의 모든 키를 파일로 저장하고, `{"storage": "remove"}`는 지정한 접두사가 붙은 키만 지웁니다. 접두사 없이 지우는 요청은 거부합니다.

### 프로세스 추적

`process-cleanup`은 "에이전트가 띄운 것만 끈다"는 원칙으로 동작합니다.

1. `track.sh -- <명령>`으로 띄운 프로세스를 기록합니다. 훅을 쓰면 셸 명령 전후의 프로세스 목록을 비교해 새로 생긴 dev 서버와 `--remote-debugging-port` 프로세스도 기록합니다. 에이전트 프로세스의 자손이거나 PID 1로 떨어져 나간 프로세스만 기록하므로 사용자가 자기 터미널에서 띄운 프로세스는 기록되지 않습니다.
2. 기록에는 PID와 함께 프로세스 시작 시각이 들어갑니다. 종료할 때 시작 시각이 다르면 다른 프로그램이 같은 PID를 다시 쓴 것으로 보고 건너뜁니다.
3. 세션이 끝나면 그 세션의 기록과 자식 프로세스만 종료합니다. 다음 세션이 시작될 때는 이미 끝난 에이전트가 남긴 프로세스를 정리합니다.

테스트(`skills/process-cleanup/tests/test-proctrack.sh`)는 가짜 서버를 실제로 띄워, 에이전트의 프로세스는 종료되고 미리 떠 있던 프로세스, 관계없는 프로세스, 위조한 기록은 살아남는지 확인합니다.

### 그림 방식(art line)

게임마다 그림을 어디서 가져올지 하나를 정합니다. 이 구분은 [HKUDS/Game-Anything](https://github.com/HKUDS/Game-Anything)의 방식을 참고했습니다.

| 방식 | 그림 출처 | 쓸 수 있는 조건 |
|---|---|---|
| `code` | 외부 파일 없이 코드로 그립니다(Canvas·SVG, Three.js 도형, 셰이더, 절차적 생성) | 언제나 |
| `open` | 공개 라이선스 에셋 묶음(Kenney, Pixel Frog, Quaternius, Poly Haven 등) | 내려받을 수 있고 라이선스를 확인했을 때 |
| `gen` | AI로 생성한 그림 | 에이전트에 이미지 생성 도구가 있거나, 기본 제공 어댑터(OpenAI, Gemini)용 API 키가 있을 때 |

- `asset-lines.mjs`가 지금 기계에서 쓸 수 있는 방식을 확인합니다. 에셋 호스트에 접속되는지, 저장소에 이미 받은 묶음이 있는지, API 키 환경 변수가 있는지를 봅니다. 키는 있는지만 확인하고 값은 출력하지 않습니다. `game-scope`는 여기서 나온 방식만 사용자에게 보여 줍니다.
- `asset-candidates.mjs`는 에셋 묶음 후보 2~3개를 그림으로 보여 주는 페이지를 만듭니다. 에이전트는 사용자가 번호를 고를 때까지 기다립니다. "다시 찾기"나 "직접 그리기"로 답해도 되고, "캐릭터는 가져오고 배경은 직접 그리기"처럼 나눠서 정할 수도 있습니다. 나눠 정한 내용과 실제 파일이 다르면 `asset-check.mjs`가 실패합니다. 대답할 사람이 없을 때는 AI가 고르고, 그 사실을 `brief.md`에 남깁니다.
- 상위 방식은 하위 방식을 포함합니다. `gen` 프로젝트는 `open`과 `code` 파일도, `open` 프로젝트는 `code` 파일도 함께 쓸 수 있습니다.
- `asset-add.mjs`가 파일의 sha256을 계산해 manifest에 넣고, `asset-check.mjs`는 다음 경우에 실패합니다: manifest에 없는 파일, 파일이 없는 항목, 해시 불일치, 선언한 방식보다 높은 방식의 파일, NC·ND·불명 라이선스. `--notices`를 주면 표기 의무가 있는 라이선스를 `THIRD_PARTY_NOTICES.md`로 만듭니다.
- `gen` 방식은 고정한 스타일 명세와 사람이 승인한 기준 이미지(anchor) 하나에서 시작합니다. 파생 이미지는 기준 이미지를 참조로 붙여 생성하고, 명세가 바뀌면 생성을 거부합니다. 유료 API를 쓰므로 `--yes` 없이는 호출하지 않습니다.

## 지원 에이전트와 설치

| 에이전트 | 설치 방법 | 프로젝트 스킬 경로 | 사용자 스킬 경로 | 프로세스 정리 훅 |
|---|---|---|---|---|
| Claude Code | 플러그인 마켓플레이스(아래) | `.claude/skills/` | `~/.claude/skills/` | 플러그인에 포함 |
| Codex CLI | `npx skills add` 또는 복사 | `.agents/skills/` | `~/.agents/skills/` | [codex-hooks.json](skills/process-cleanup/adapters/codex-hooks.json) |
| Gemini CLI | `npx skills add` 또는 복사 | `.gemini/skills/`, `.agents/skills/` | `~/.gemini/skills/`, `~/.agents/skills/` | [gemini-settings.json](skills/process-cleanup/adapters/gemini-settings.json) |
| Cursor | `npx skills add` 또는 복사 | `.agents/skills/`, `.cursor/skills/` | `~/.agents/skills/`, `~/.cursor/skills/` | [cursor-hooks.json](skills/process-cleanup/adapters/cursor-hooks.json) |
| GitHub Copilot | `npx skills add` 또는 복사 | `.github/skills/`, `.agents/skills/` | `~/.copilot/skills/`, `~/.agents/skills/` | [copilot-hooks.json](skills/process-cleanup/adapters/copilot-hooks.json) |

경로는 2026년 12월 21일에 각 에이전트의 공식 문서에서 확인했습니다([docs/research-notes.md](docs/research-notes.md)). 에이전트 버전에 따라 바뀔 수 있습니다.

**Claude Code** (스킬과 훅이 함께 설치됩니다)

```
/plugin marketplace add fghjjkl32/web-game-skills
/plugin install web-game-skills@web-game-skills
```

**npx skills** ([vercel-labs/skills](https://github.com/vercel-labs/skills), Node 22.20 이상)

```bash
npx skills add fghjjkl32/web-game-skills            # 현재 프로젝트에 설치
npx skills add fghjjkl32/web-game-skills -g         # 사용자 전체에 설치
npx skills add fghjjkl32/web-game-skills -a <agent> # 특정 에이전트만
```

**직접 복사**

```bash
git clone https://github.com/fghjjkl32/web-game-skills.git
mkdir -p .agents/skills && cp -R web-game-skills/skills/* .agents/skills/   # 경로는 위 표에서 고릅니다
```

훅을 쓰지 않는 에이전트라면 프로젝트의 `AGENTS.md`에 [process-cleanup의 두 줄](skills/process-cleanup/SKILL.md#automatic-mode-with-hooks)을 넣어 두면 됩니다.

## 바로 써 보기

에이전트에게 평소처럼 말하면 됩니다. 스킬 이름을 직접 불러도 됩니다.

```
떨어지는 사과를 바구니로 받는 브라우저 게임을 만들고 싶어. 먼저 game-scope로 범위부터 정하자.
```

```
지금 게임을 실제로 플레이해 보고 스크린샷으로 확인해 줘. 처음 하는 사람이 막히는 곳을 찾아 줘.
```

```
업그레이드 비용이 적당한지 시뮬레이션해 줘. 두 번째 지역까지 20분 안쪽이면 좋겠어.
```

```
에셋 출처와 라이선스를 점검하고, 표기가 필요한 것은 THIRD_PARTY_NOTICES로 정리해 줘.
```

## 예제 게임: Timber Camp

[examples/timber-camp](examples/timber-camp)는 이 키트의 규칙대로 만든 작은 게임입니다. 나무를 베어 통나무를 캠프로 나르고, 작업대에서 도구를 강화해 문과 오두막을 짓습니다. 빌드 단계와 의존성이 없습니다.

- 그림은 Kenney의 CC0 묶음(Tiny Town, Tiny Dungeon, Input Prompts Pixel)을 쓰고, 모든 파일이 `assets/manifest.json`에 기록되어 `asset-check.mjs`를 통과합니다.
- 튜토리얼은 코치마크 방식입니다. 게임을 멈추고 화면을 어둡게 한 뒤 카드 한 장을 보여 주고, 대상만 밝혀 필요한 행동만 허용합니다.
- 경제 공식은 `src/economy.js` 한 곳에 있고 게임과 `sim.mjs`가 같은 파일을 가져다 씁니다.
- `playtest/steps.json`은 처음 하는 플레이어의 순서대로 게임을 진행하는 플레이테스트 단계입니다. 마지막 몇 단계는 반복 작업을 건너뛰려고 `?dev`로 통나무를 넣어 줍니다.

```bash
cd examples/timber-camp
bash ../../skills/process-cleanup/scripts/track.sh -- python3 -m http.server 5417 --bind 127.0.0.1   # 다른 게임과 겹치지 않는 포트, 정리할 수 있게 기록합니다
node ../../skills/web-game-playtest/scripts/cdp-play.mjs \
  --url "http://127.0.0.1:5417/?dev&lang=ko" --steps playtest/steps.json --out playtest-out/ --raf
node sim.mjs                                    # 밸런스 표
node ../../skills/asset-harmonize/scripts/asset-check.mjs
bash ../../skills/process-cleanup/scripts/cleanup.sh   # 위에서 띄운 서버만 종료합니다
```

| 튜토리얼 카드 | 작업대 |
|---|---|
| ![튜토리얼 카드가 키와 마우스 그림으로 행동을 알려 주는 화면](docs/images/timber-camp-tutorial.png) | ![작업대에서 도끼와 배낭을 강화하는 화면](docs/images/timber-camp-upgrade.png) |

## 저장소 구조

```
skills/<이름>/          스킬 15개. SKILL.md, references/, scripts/, tests/
hooks/hooks.json        Claude Code 플러그인용 process-cleanup 훅
.claude-plugin/         Claude Code 플러그인과 마켓플레이스 매니페스트
AGENTS.md               어떤 상황에 어떤 스킬을 쓰는지 에이전트에게 알려 주는 안내
examples/timber-camp/   예제 게임
evals/                  스킬이 있을 때와 없을 때를 비교하는 평가 케이스와 실행기
tools/                  테스트, 스킬 형식 검사, 링크 검사, 개인 정보 검사
docs/                   조사 기록, 프로젝트 기록, README 이미지
```

## 요구 사항

- Node 22 이상: 플레이테스트 드라이버가 Node 내장 WebSocket을 씁니다. 나머지 Node 스크립트도 의존성이 없습니다.
- Chrome 또는 Chromium: 플레이테스트와 스토어 이미지 캡처에 필요합니다.
- Python 3.9 이상과 Pillow: 에셋 비교 시트, 재채색, 스토어 이미지 크기 맞춤에 필요합니다(`python3 -m pip install pillow`).
- ffmpeg: GIF·WebP·MP4 클립을 만들 때 필요합니다.
- bash와 `ps`: 프로세스 정리에 필요합니다. macOS와 Linux에서 동작하며 Windows에서는 WSL을 씁니다.

저장소 자체를 검사하려면 다음을 실행합니다.

```bash
bash tools/run-tests.sh
node tools/validate-skills.mjs
node tools/check-links.mjs
bash tools/privacy-check.sh
```

## 한계

- **이 키트를 쓴다고 게임이 더 재미있어지지는 않습니다.** 재미와 디자인 감각을 만들어 주지 않습니다. 이 키트가 주장하는 것은 위 표에 적은 실패를 막는다는 것뿐이고, 그 근거는 스크립트 테스트와 평가 케이스입니다.
- 규칙은 한 사람이 에이전트가 만든 게임을 플레이하며 남긴 피드백에서 나왔습니다. 취향이 다르면 `.web-game-skills/rules.md`에 자기 규칙을 적으면 됩니다. 그 규칙이 키트의 기본값보다 우선합니다.
- 에이전트는 지침을 건너뛸 수 있습니다. 작은 모델은 스킬 목록을 보고도 열지 않는 경우가 있었습니다([evals/README.md](evals/README.md)의 결과 참고).
- 스킬을 읽고 따르는 데에도 토큰이 듭니다. `game-scope`에서 수준과 예산을 낮추면 비평 루프와 스크린샷 수가 줄어듭니다.
- 평가 케이스는 13개이고, 그중 4개만 Claude Code로 모드마다 한두 번 실행했습니다. "스킬이 에이전트의 행동을 바꾸는가"를 확인하는 수준이며 품질 벤치마크가 아닙니다.
- `gen` 방식의 어댑터는 공식 문서를 보고 작성했고 가짜 응답으로 테스트했지만, 실제 유료 API로는 호출해 보지 않았습니다.

## 로드맵

- **블라인드 A/B 품질 실험**: 같은 요청으로 이 키트를 쓴 게임과 쓰지 않은 게임을 퍼즐, 액션, 성장 장르에서 각각 만들고, 어느 쪽인지 모르는 사람이 플레이해 비교합니다. 결과는 좋든 나쁘든 이 README에 공개할 예정입니다. 블라인드가 아닌 첫 실행은 키트의 빈틈을 찾는 데만 썼고(0.2.0의 변경), 블라인드 비교는 아직 하지 않았습니다.
- 평가 케이스를 늘리고 케이스마다 반복 실행 횟수를 늘립니다.
- 더 많은 에이전트에서 평가 실행기를 실제로 돌려 봅니다(현재 실제 실행은 Claude Code만 했습니다).

## 기여

[CONTRIBUTING.md](CONTRIBUTING.md)를 참고해 주세요. 버그 신고와 스킬 제안은 이슈 양식으로 받습니다.

## 감사의 말

그림 방식을 `code`·`open`·`gen`으로 나누는 구조는 [HKUDS/Game-Anything](https://github.com/HKUDS/Game-Anything)(MIT)에서 영감을 받았습니다.

픽셀 효과는 [patch-gg/pixelfx](https://github.com/patch-gg/pixelfx)(MIT)를 내려받아 만듭니다. 이 저장소에는 pixelfx 코드가 들어 있지 않습니다.

## 라이선스

[MIT](LICENSE). 예제 게임에 들어 있는 Kenney 에셋은 CC0이며, 각 묶음의 라이선스 파일을 에셋 옆에 함께 두었습니다.
