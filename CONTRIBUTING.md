# 기여 안내

[English](CONTRIBUTING.en.md)

이 저장소에 스킬을 고치거나 새로 더하고 싶다면 아래 순서를 따라 주세요.

## 스킬을 고치거나 더할 때

1. `skills/<이름>/SKILL.md`를 만들고, 머리말(frontmatter)에는 `name`과 `description`만 둡니다. `name`은 폴더 이름과 같아야 하고, `description`은 "Use when"으로 시작해 언제 이 스킬을 써야 하는지만 적습니다.
2. 본문은 영어로 짧게 씁니다. 긴 설명은 `references/`에, 실행하는 코드는 `scripts/`에, 테스트는 `tests/`에 둡니다.
3. 특정 에이전트에만 있는 도구 이름은 본문에 쓰지 않습니다. "이 명령을 실행합니다", "스크린샷 파일을 열어 확인합니다"처럼 어느 에이전트든 따라 할 수 있게 씁니다.
4. 스크립트는 의존성 없는 Node 22 이상, bash, Python 3(필요하면 Pillow)로만 작성하고, 로직이 있으면 테스트를 함께 넣습니다.
5. 실제로 겪은 문제에서 나온 규칙을 우선합니다. 에이전트가 이미 아는 일반론은 넣지 않습니다.

## 올리기 전에 확인할 것

```bash
bash tools/run-tests.sh
node tools/validate-skills.mjs
node tools/check-links.mjs
bash tools/privacy-check.sh
```

회사 이름, 사람 이름, 이메일 주소, 홈 디렉터리 경로, 비공개 주소는 어떤 파일에도 넣지 않습니다.

## 이슈

버그는 재현 순서와 사용한 에이전트(Claude Code, Codex CLI, Gemini CLI, Cursor, GitHub Copilot 등)를 함께 적어 주세요.
