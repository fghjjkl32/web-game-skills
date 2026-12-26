[한국어](README.md) | [English](README.en.md) | [日本語](README.ja.md) | **简体中文** | [Español](README.es.md)

# web-game-skills

一套技能，专门防止编程智能体每次做浏览器游戏都犯同样的错。技能采用开放的 [Agent Skills](https://agentskills.io/specification) 格式（`skills/<name>/SKILL.md`），同一份文件可以直接用于 Claude Code、Codex CLI、Gemini CLI、Cursor 和 GitHub Copilot。

共有 15 个技能，其中 `process-cleanup` 还能以智能体钩子的形式运行。每个技能都把智能体应遵守的规则和能强制执行这些规则的脚本放在一起：用无头浏览器操作游戏的试玩驱动、素材来源检查器、数值平衡模拟器、韩语助词选择工具等。

![用试玩脚本操作示例游戏 Timber Camp](docs/images/timber-camp-play.gif)

## 为什么需要它

让智能体“做个游戏”，常常能得到一个跑得起来、但人一看就觉得不对劲的东西。本仓库的每条规则，都源自有人在智能体实际做出的游戏里指出的问题。

| 现象 | 原因 | 本工具包的做法 |
|---|---|---|
| “测试全部通过”，开始按钮却没反应 | 单元测试和机器人只读内部状态。在无头标签页里，`requestAnimationFrame` 可能卡住，画布渲染成一片黑 | `web-game-playtest` 用真实的鼠标和键盘输入玩游戏，每一步都截图。没有真正玩过的智能体，报告开头必须写“Not actually playtested” |
| emoji 图标、圆角 CSS 方框、用画布图形拼出来的角色，让玩家觉得“一看就是 AI 做的” | 智能体总是挑最快能画出来的东西 | `game-anti-slop` 检查清单直接禁止这些做法；`asset-harmonize` 寻找开放许可的素材包，并检查各个素材包之间风格是否一致 |
| 混进了来源不明的美术，或者漏了署名 | 把写着“免费”的页面当成了许可证 | 每个素材的来源、许可证和 sha256 都记录在 `assets/manifest.json` 中；`asset-check.mjs` 拒绝 NC、ND 和来源不明的许可证，并把 CC-BY 等署名信息汇总到 `THIRD_PARTY_NOTICES.md` |
| 要把同一局反复刷两个小时，才能解锁新内容 | 手工设定的成本，很少有人拿实际游玩时间去验证 | `game-balance-sim` 几秒内就能针对多种玩家类型，算出到达各个里程碑的时间和卡关点 |
| 韩语界面出现“삽가”“물으로”这类助词错误 | 助词直接硬编码在变量后面 | `korean-ui-copy` 中的 `josa.js` 会根据末字收音（韩语音节末尾的辅音）、ㄹ 规则、数字和缩写来选择助词 |
| 智能体做完活之后，开发服务器和无头 Chrome 还在后台烧好几个小时 CPU | 忘了后台进程；而 `pkill node` 会把用户自己的进程一起杀掉 | `process-cleanup` 只记录智能体启动的 PID，也只停止这些进程 |
| 一更新，存档就没了 | 加载失败的旧存档被直接覆盖，或者 `localStorage.clear()` 把同源下其他游戏的数据也清空了 | `save-migration` 提供带版本号、迁移和备份的存档存储 |
| 只想要个快速原型，结果附带了几轮评审和商店宣传图，token 账单也跟着涨 | 开工前没人定好目标 | `game-scope` 一开始就询问档次、预算、要用的技能和美术路线，并记录到 `brief.md`，其他技能都会先读这个文件 |
| `brief.md` 里列出的技能，智能体一次都没打开就报告“完成” | 只在开头选好技能，结尾没有确认它们是否真的用上 | `game-scope` 把每个技能最后必须留下的东西和证据文件写进 `checklist.md`；报告完成之前，智能体要重新读每个技能的 `SKILL.md` 并补齐证据，证据文件缺失时 `audit.mjs` 会失败 |
| 演示版没有教程、没有暂停、没有游戏结束画面，分数只是角落里的一行小字 | 只做了规则，漏了画面流程和引导 | `game-ui-ux` 即使在演示版档次也要求：带静音的标题画面、聚光式教程、每个元素的介绍卡、看得清的 HUD、暂停、带重试的结束画面，并用编号检查清单对照截图检查 |

## 技能列表

| 技能 | 作用 | 使用时机 | 产出 |
|---|---|---|---|
| `game-scope` | 在一个界面里询问档次（原型、演示版、打磨过的免费发布版、商业版）、token 预算、要用的技能和美术路线（code、open、gen），最后检查选定的技能是否都已落实 | 新游戏、大功能、范围或预算变化、值得保留的口味反馈、报告完成之前 | `.web-game-skills/brief.md`、`.web-game-skills/rules.md`、`.web-game-skills/checklist.md`、`audit.mjs` 的结果 |
| `game-core-fun` | 在制作美术之前，只用简单图形做出两三个核心操作候选，用机器人检查“无脑连点是否同样有效”，然后停下来让人试玩并选出一个 | 开始新游戏或新的战斗、解谜、成长系统时；收到“无聊”的反馈时 | 简单图形原型、`bot-check.mjs` 结果、`.web-game-skills/core-fun.md` |
| `game-anti-slop` | 覆盖外观、易懂程度、新手引导、成长、战斗和文案的检查清单，禁用的默认外观（例如深色网格上的霓虹图形），以及多评审角色的审查循环 | 设计初稿完成时、构建交给别人之前 | 检查清单结果、`look-check.md`、各领域 1–10 分评分及具体修改建议 |
| `game-ui-ux` | 画面流程（标题、暂停、游戏结束、通关）、在游戏世界里就能读到的 HUD、不小于 14px 的文字和按 `devicePixelRatio` 设置的画布、用素材做的 UI、每个元素的介绍卡、聚光式教程、失败原因、目标和进度 | 制作或审查 HUD、菜单、教程时；收到“不友好”的反馈时；演示版及以上交给别人之前 | 编号检查结果 `.web-game-skills/ui-audit.md` |
| `asset-harmonize` | 选定美术路线，查找并下载开放素材包，比较风格，按调色板重新上色，用游戏配色生成像素特效，记录来源 | 需要精灵图、图块、UI、图标或音效时；发布前检查许可证 | 对比图 PNG、重新上色的图片、特效精灵表、`assets/manifest.json`、`THIRD_PARTY_NOTICES.md` |
| `game-balance-sim` | 把经济公式抽到纯函数模块中，在无头环境下模拟 | 升级、解锁、放置类或增量类成长 | 各策略到达里程碑的时间表、卡关点列表、按目标时间调好的参数 |
| `korean-ui-copy` | 韩语助词自动选择和 UI 文体规则（按钮用名词或“~하기”，说明文字用一句 합니다体，即正式的陈述敬语） | 编写或审查韩语 UI 文本时 | 经过 `josa()` 和 `format()` 处理的字符串、修改后的文案 |
| `game-feel` | 顿帧、基于 trauma 值的屏幕震动、缓动、音效时机、不催促的输入节奏；从演示版起，每个核心事件都要有反馈和音效，并提供静音 | 动作没有打击感，或者震动太强让人不适 | 基于 `feel.mjs` 辅助函数实现的逐事件反馈、供人亲自调整数值的滑块（`tune-panel.mjs`）、记录帧证据的 `feel.md` |
| `save-migration` | 带版本号的存档、迁移、备份、带前缀的键名 | 存档格式变化，或者要给已有存档的玩家发布更新 | `save.mjs` 存储，以及每个版本的测试样例 |
| `game-performance` | 测量帧时间百分位数和卡顿，再按顺序排查常见原因 | 掉帧、启动慢、高 DPI 开销、低端设备 | `frame-probe.mjs` 的结果（p50、p95、p99、卡顿次数）、画质设置 |
| `p2p-multiplayer` | 主机权威的 WebRTC、加入码、主机离开时的处理 | 不架游戏服务器，在浏览器之间联机 | 主机与客户端结构、双标签页和双机测试步骤 |
| `web-game-playtest` | 用真实输入操作无头 Chrome 的驱动，以及试玩规则 | 构建交给别人之前；无头模式下游戏卡死或黑屏 | 截图、`console.log`、固定格式的试玩报告 |
| `web-game-deploy` | 单 HTML 构建、GitHub Pages、itch.io、CDN 缓存的坑 | 要把游戏发布到开发服务器以外的任何地方 | `inline-build.mjs` 生成的单个 HTML 文件、部署检查清单 |
| `game-store-kit` | 缩略图、胶囊图、图标和截图的规则与尺寸；GIF、WebP 和 MP4 片段 | 商店页面、游戏门户、社区帖子、README 图片 | 各种尺寸的图片（`fit.py`）、视频片段（`clip.sh`） |
| `process-cleanup` | 只记录并停止智能体启动的进程；既能当技能用，也能作为各智能体的钩子 | 启动开发服务器或无头浏览器时；结束会话时 | 记录文件，以及已停止的进程列表 |

[AGENTS.md](AGENTS.md) 告诉智能体在什么情况下用哪个技能。

## 工作原理

### 技能按需加载

在 Agent Skills 中，智能体启动时只读取每个技能的 `name` 和 `description`，每个技能约 100 个 token。任务与某个 description 匹配时，智能体才读取对应的 `SKILL.md`；正文指向的 `references/` 文件只在需要时打开，`scripts/` 则直接运行而不读取。所以装上 15 个技能，在与游戏无关的工作中几乎没有开销。

```
skills/web-game-playtest/
  SKILL.md          ← 任务与描述匹配时读取（75 行）
  references/       ← 正文提到时才读取
  scripts/          ← 直接运行，不读取（cdp-play.mjs）
```

### 流程

```mermaid
flowchart TD
  A[game-scope<br/>档次、预算、技能、美术路线] --> B[".web-game-skills/brief.md<br/>rules.md"]
  B --> N[game-core-fun<br/>比较图形原型，由人选择]
  N --> C[asset-harmonize<br/>检查路线、挑选素材、写入清单]
  N --> D[game-anti-slop · game-ui-ux<br/>审查设计初稿]
  C --> E[制作]
  D --> E
  E -.按需.-> F[game-feel · game-balance-sim · korean-ui-copy<br/>save-migration · p2p-multiplayer · game-performance]
  F -.-> E
  E --> G[web-game-playtest<br/>用真实输入试玩，查看截图]
  G --> H[game-anti-slop<br/>交付前检查清单和评审循环]
  H -->|低于 8 分的领域| E
  H --> K[game-scope<br/>完成前检查：checklist.md、audit.mjs]
  K --> I[web-game-deploy]
  I --> J[game-store-kit]
  P[process-cleanup<br/>整个会话记录 PID，结束时清理] -.-> G
```

`brief.md` 中的档次和预算决定每个技能投入多大力气。原型会跳过评审循环和商店宣传图，试玩控制在 5 分钟、3 到 5 张截图。`rules.md` 收集用户的口味规则（如“不要以粉色为主的配色”“教程期间必须屏蔽其他输入”），每条一行并注明日期，这些规则优先于工具包的默认设置。

把预算设为 `light` 时，智能体只看一页说明（`skills/game-scope/references/light.md`）来制作，而不是逐个阅读多个技能。仅适用于原型和演示版。必需的界面全部保留，减少的是重复检查，截图也会多张拼成一张来查看。

### 试玩驱动

`skills/web-game-playtest/scripts/cdp-play.mjs` 是一个没有依赖的 Node 脚本。它用一次性的配置文件启动自己的无头 Chrome，通过 WebSocket 连接 Chrome DevTools Protocol，然后按顺序执行一组 JSON 步骤（`click`、`hold`、`until`、`shot` 等）。

加上 `--measure` 后，它会在运行中的游戏里实际测量文字大小、emoji、高分屏清晰度、错误、静音、暂停和重试，并写入 `.web-game-skills/measure.json`。从演示版档次起，如果没有这份结果、结果未通过，或者它早于最后一次代码修改，`audit.mjs` 就会失败。图片或 WebGL 里的文字、声音的感觉以及游戏是否好玩，它无法测量。

- Chrome 启动时使用 SwiftShader 渲染，并关闭后台节流，画布不会变黑。
- 鼠标输入通过 CDP 的 `Input` 事件发送。如果有看不见的图层盖住了开始按钮，点击会像真实玩家一样被挡住；用 `element.click()` 永远发现不了这个问题。
- 按键在页面内以 `KeyboardEvent` 派发，因为 CDP 按键事件在无头模式下可能让帧卡住。
- 加上 `--raf` 后，`requestAnimationFrame` 会变成一个队列，由 `{"frames": n}` 精确地按 1/60 秒推进，`performance.now()` 也同步推进。在慢机器上，同样的步骤也能得到同样的结果。
- 退出时一定会关闭 Chrome，包括出错和按 Ctrl-C 的情况。`{"storage": "backup"}` 把 `localStorage` 的全部键保存到文件；`{"storage": "remove"}` 只删除指定前缀的键，不带前缀会被拒绝。

### 进程追踪

`process-cleanup` 只遵循一条规则：只停止智能体自己启动的东西。

1. 记录的对象包括：用 `track.sh -- <command>` 启动的进程，以及钩子在某条 shell 命令前后发现新出现的开发服务器和带 `--remote-debugging-port` 的进程。只有智能体进程的后代，或者脱离到 PID 1 的进程才符合条件，所以用户在自己终端里启动的东西永远不会被记录。
2. 每条记录保存 PID 和进程启动时间。清理时如果启动时间对不上，说明这个 PID 已被其他程序复用，会直接跳过。
3. 会话结束时，只停止该会话的记录及其子进程。已经退出的智能体留下的进程，会在下一次会话开始时清理。

测试（`skills/process-cleanup/tests/test-proctrack.sh`）会真正启动几个假服务器，检查智能体的进程被停止，而事先已存在的进程、无关进程和伪造的记录都保留下来。

### 美术路线

每个游戏只选一种美术来源。这种划分沿用了 [HKUDS/Game-Anything](https://github.com/HKUDS/Game-Anything) 的思路。

| 路线 | 美术来源 | 可用条件 |
|---|---|---|
| `code` | 不用外部文件，由代码绘制（Canvas 和 SVG、Three.js 几何体、着色器、程序化生成） | 随时可用 |
| `open` | 开放许可的素材包（Kenney、Pixel Frog、Quaternius、Poly Haven 等） | 能够下载，且已确认许可证 |
| `gen` | AI 生成的图片 | 智能体有图像生成工具，或者已为内置适配器（OpenAI、Gemini）设置 API 密钥 |

- `asset-lines.mjs` 会报告这台机器能用哪些路线：能否连上素材站点、仓库里是否已有素材包、密钥环境变量是否已设置。密钥只检查是否存在，绝不打印其值。`game-scope` 只提供这里报告可用的路线。
- `asset-candidates.mjs` 会生成一个页面，用图片展示两三个候选素材包，智能体会等你选择编号。你也可以回答“重新查找”或“自己绘制”，或者分开决定，例如角色用素材包、背景用代码绘制。如果实际文件与分开决定的内容不符，`asset-check.mjs` 会失败。没有人能回答时由智能体选择，并记录在 `brief.md` 中。
- 高一级的路线包含低一级的路线：`gen` 项目也可以放 `open` 和 `code` 文件，`open` 项目也可以放 `code` 文件。
- `asset-add.mjs` 计算文件哈希并写入清单。遇到清单中没有的文件、文件已不存在的条目、哈希不一致、超出声明路线的文件，以及 NC、ND 或来源不明的许可证，`asset-check.mjs` 都会报错。加上 `--notices` 时，它会为需要署名的许可证生成 `THIRD_PARTY_NOTICES.md`。
- `gen` 路线从一份冻结的风格规范和一张经人工确认的基准图开始。衍生图片生成时会附上基准图作为参考；如果风格规范有改动，就拒绝生成。调用服务商要花钱，所以不加 `--yes` 就不会发送任何请求。

## 支持的智能体与安装

| 智能体 | 安装方式 | 项目级技能 | 用户级技能 | process-cleanup 钩子 |
|---|---|---|---|---|
| Claude Code | 插件市场（见下文） | `.claude/skills/` | `~/.claude/skills/` | 已包含在插件中 |
| Codex CLI | `npx skills add` 或手动复制 | `.agents/skills/` | `~/.agents/skills/` | [codex-hooks.json](skills/process-cleanup/adapters/codex-hooks.json) |
| Gemini CLI | `npx skills add` 或手动复制 | `.gemini/skills/`、`.agents/skills/` | `~/.gemini/skills/`、`~/.agents/skills/` | [gemini-settings.json](skills/process-cleanup/adapters/gemini-settings.json) |
| Cursor | `npx skills add` 或手动复制 | `.agents/skills/`、`.cursor/skills/` | `~/.agents/skills/`、`~/.cursor/skills/` | [cursor-hooks.json](skills/process-cleanup/adapters/cursor-hooks.json) |
| GitHub Copilot | `npx skills add` 或手动复制 | `.github/skills/`、`.agents/skills/` | `~/.copilot/skills/`、`~/.agents/skills/` | [copilot-hooks.json](skills/process-cleanup/adapters/copilot-hooks.json) |

以上路径于 2026-12-21 对照各智能体的官方文档核实（[docs/research-notes.md](docs/research-notes.md)），不同版本之间可能有变化。

**Claude Code**（安装技能和钩子）

```
/plugin marketplace add fghjjkl32/web-game-skills
/plugin install web-game-skills@web-game-skills
```

**npx skills**（[vercel-labs/skills](https://github.com/vercel-labs/skills)，需要 Node 22.20 或更高版本）

```bash
npx skills add fghjjkl32/web-game-skills            # 安装到当前项目
npx skills add fghjjkl32/web-game-skills -g         # 安装到用户目录
npx skills add fghjjkl32/web-game-skills -a <agent> # 只装给某个智能体
```

**手动复制**

```bash
git clone https://github.com/fghjjkl32/web-game-skills.git
mkdir -p .agents/skills && cp -R web-game-skills/skills/* .agents/skills/   # 路径从上表中选
```

如果智能体不支持钩子，请把 [process-cleanup 的两行说明](skills/process-cleanup/SKILL.md#automatic-mode-with-hooks)加到项目的 `AGENTS.md` 中。

## 试一试

像平时一样跟智能体说话就行，也可以直接点名某个技能。

```
我想做一个用篮子接住掉落苹果的浏览器游戏。先用 game-scope 把范围定下来。
```

```
把当前版本实际玩一遍，看看截图。告诉我第一次玩的人会卡在哪里。
```

```
模拟一下升级费用。我希望第二个区域能在 20 分钟内打完。
```

```
检查所有素材的来源和许可证，需要署名的都整理到 THIRD_PARTY_NOTICES 里。
```

## 示例游戏：Timber Camp

[examples/timber-camp](examples/timber-camp) 是按照本工具包的规则做的一个小游戏。砍树，把木头运回营地，在工作台升级工具，最后建起大门和小木屋。不需要构建步骤，也没有依赖。

- 美术来自 Kenney 的 CC0 素材包（Tiny Town、Tiny Dungeon、Input Prompts Pixel）。每个文件都列在 `assets/manifest.json` 中，并能通过 `asset-check.mjs` 检查。
- 教程采用引导标记（coachmark）：游戏暂停，屏幕变暗，出现一张卡片，然后只照亮目标，并且只允许执行需要的操作。
- 所有经济公式都在 `src/economy.js` 里，游戏本体和 `sim.mjs` 都导入它。
- `playtest/steps.json` 按新玩家的顺序把游戏玩一遍；最后几步通过 `?dev` 直接加木头，省掉重复劳动。

```bash
cd examples/timber-camp
bash ../../skills/process-cleanup/scripts/track.sh -- python3 -m http.server 5417 --bind 127.0.0.1   # 用一个不和其他游戏冲突的端口，并记录下来以便清理
node ../../skills/web-game-playtest/scripts/cdp-play.mjs \
  --url "http://127.0.0.1:5417/?dev&lang=en" --steps playtest/steps.json --out playtest-out/ --raf
node sim.mjs                                    # 数值表
node ../../skills/asset-harmonize/scripts/asset-check.mjs
bash ../../skills/process-cleanup/scripts/cleanup.sh   # 只停止上面启动的服务器
```

| 教程卡片 | 工作台 |
|---|---|
| ![提示下一步操作所用按键和鼠标的教程卡片](docs/images/timber-camp-tutorial.png) | ![在工作台升级斧头和背包](docs/images/timber-camp-upgrade.png) |

## 仓库结构

```
skills/<name>/          15 个技能（SKILL.md、references/、scripts/、tests/）
hooks/hooks.json        Claude Code 插件用的 process-cleanup 钩子
.claude-plugin/         Claude Code 插件与插件市场清单
AGENTS.md               告诉智能体什么场景用哪个技能
examples/timber-camp/   示例游戏
evals/                  对比有无技能的评测用例及运行脚本
tools/                  测试、技能格式检查、链接检查、隐私检查
docs/                   调研记录、工作日志、README 图片
```

## 环境要求

- Node 22 或更高版本。试玩驱动使用 Node 内置的 WebSocket，其他 Node 脚本同样没有依赖。
- Chrome 或 Chromium，用于试玩和截取商店图片。
- Python 3.9 或更高版本及 Pillow，用于对比图、重新上色和商店图片尺寸（`python3 -m pip install pillow`）。
- ffmpeg，用于 GIF、WebP 和 MP4 片段。
- bash 和 `ps`，用于进程清理。支持 macOS 和 Linux；Windows 上请使用 WSL。

检查仓库本身：

```bash
bash tools/run-tests.sh
node tools/validate-skills.mjs
node tools/check-links.mjs
bash tools/privacy-check.sh
```

## 局限

- **本工具包不会让游戏变得更好玩。** 它不提供乐趣，也不提供设计品味。它唯一的主张是能防止上面列出的那些失败，依据是脚本测试和评测用例。
- 这些规则来自一个人对智能体所做游戏的反馈。如果你的口味不同，就在 `.web-game-skills/rules.md` 里写自己的规则，它们优先于工具包的默认设置。
- 智能体可能跳过指令。小模型有时明明在列表里看到了某个技能，却始终没有打开它（结果见 [evals/README.md](evals/README.md)）。
- 读取并遵循技能需要消耗 token。在 `game-scope` 里调低档次和预算，可以减少评审轮次和截图数量。
- 评测用例共 13 个，其中只有 4 个用 Claude Code 跑过，每种模式一到两次。它们只能说明技能是否改变了智能体的行为，不是质量基准测试。
- `gen` 适配器是照着官方文档写的，并用模拟响应测试过，但还没有调用过真实的付费 API。

## 路线图

- **盲测 A/B 质量对比**：用相同的提示词，分别在使用和不使用本工具包的情况下制作解谜、动作和成长类游戏，请不知道哪个是哪个的人来玩并比较。无论结果如何，都会在本 README 中公布。第一次非盲测的运行只用来找出工具包的缺口（即 0.2.0 的改动），盲测对比还没有做。
- 增加评测用例，并增加每个用例的运行次数。
- 在更多智能体上实际运行评测执行器（目前只跑过 Claude Code）。

## 参与贡献

请参阅 [CONTRIBUTING.en.md](CONTRIBUTING.en.md)。Bug 报告和技能需求请通过 issue 模板提交。

## 致谢

把美术分为 `code`、`open`、`gen` 三条路线的做法，受到了 [HKUDS/Game-Anything](https://github.com/HKUDS/Game-Anything)（MIT）的启发。

像素特效由 [patch-gg/pixelfx](https://github.com/patch-gg/pixelfx)（MIT）生成，需要时才下载。本仓库不包含 pixelfx 的代码。

## 许可证

[MIT](LICENSE)。示例游戏中的 Kenney 素材采用 CC0 许可，每个素材包的许可证文件都放在对应素材旁边。
