[한국어](README.md) | [English](README.en.md) | **日本語** | [简体中文](README.zh-CN.md) | [Español](README.es.md)

# web-game-skills

コーディングエージェントがブラウザゲームを作るたびに繰り返す失敗を防ぐためのスキル集です。オープンな [Agent Skills](https://agentskills.io/specification) 形式（`skills/<name>/SKILL.md`）で書かれているので、同じファイルを Claude Code、Codex CLI、Gemini CLI、Cursor、GitHub Copilot でそのまま使えます。

スキルは全部で 15 個あり、そのうち `process-cleanup` はエージェントのフックとしても動きます。各スキルは、エージェントが守るべきルールと、そのルールを実際に強制するためのスクリプトがセットになっています。ヘッドレスブラウザでゲームを操作するプレイドライバー、アセットの出所チェッカー、バランスシミュレーター、韓国語の助詞選択ツールなどです。

![プレイテストスクリプトで操作している例題ゲーム Timber Camp](docs/images/timber-camp-play.gif)

## なぜ必要か

エージェントに「ゲームを作って」と頼むと、動きはするものの、人が見た瞬間に違和感のあるものが出てくることがよくあります。このリポジトリのルールはどれも、エージェントが実際に作ったゲームで誰かに指摘された問題から生まれました。

| 症状 | 原因 | このキットがすること |
|---|---|---|
| 「テストはすべて通過」なのに、スタートボタンを押しても何も起きない | ユニットテストやボットは内部状態しか見ていない。ヘッドレスのタブでは `requestAnimationFrame` が止まることがあり、キャンバスが真っ黒に描画される | `web-game-playtest` が本物のマウス・キー入力でゲームを操作し、ステップごとにスクリーンショットを撮ります。実際にプレイしていないエージェントは、報告の冒頭に「Not actually playtested」と書かなければなりません |
| 絵文字アイコン、角丸の CSS ボックス、キャンバスの図形で描いたキャラクターのせいで「AI が作ったっぽい」と言われる | エージェントは一番手早く描けるものを選びがち | `game-anti-slop` のチェックリストでこれらを禁止し、`asset-harmonize` がオープンライセンスのアセットパックを探して、パック同士のテイストが合っているかを確認します |
| ライセンス不明の絵が紛れ込む、またはクレジット表記が抜ける | 「無料」と書かれたページをライセンスと取り違える | すべてのアセットについて出所・ライセンス・sha256 を `assets/manifest.json` に記録します。`asset-check.mjs` は NC・ND・不明なライセンスを拒否し、CC-BY などの表記を `THIRD_PARTY_NOTICES.md` にまとめます |
| 新しいものが解放されるまで、同じ周回を 2 時間繰り返す羽目になる | 手で決めたコストを、実際のプレイ時間で確かめることはほとんどない | `game-balance-sim` が複数のプレイヤータイプについて、マイルストーン到達時間と詰まる箇所を数秒で計算します |
| 韓国語 UI に「삽가」「물으로」のような誤った助詞が出る | 変数の後ろに助詞を固定で書いている | `korean-ui-copy` の `josa.js` が、最後の文字のパッチム（終声）、ㄹ の規則、数字や略語まで考慮して助詞を選びます |
| エージェントの作業が終わった後も、開発サーバーやヘッドレス Chrome が何時間も CPU を使い続ける | バックグラウンドプロセスの存在を忘れる。しかも `pkill node` ではユーザー自身のプロセスまで巻き込まれる | `process-cleanup` はエージェントが起動した PID だけを記録し、それだけを停止します |
| アップデートしたらセーブデータが消えた | 読み込みに失敗した古いセーブを上書きしたり、`localStorage.clear()` で同じオリジンの別ゲームまで消したりする | `save-migration` が、マイグレーションとバックアップ付きのバージョン管理されたストアを提供します |
| 手早くプロトタイプが欲しかっただけなのに、批評ラウンドやストア用画像まで付いてきて、トークン代もかさんだ | 始める前に目標を決めていなかった | `game-scope` が最初にレベル・予算・使うスキル・アートの系統を尋ねて `brief.md` に記録します。ほかのスキルはすべて、まずこのファイルを読みます |
| `brief.md` に挙げたスキルを、エージェントが一度も開かないまま「完了」と報告する | スキルを最初に選ぶだけで、最後に適用されたかを確かめる手順がない | `game-scope` が、スキルごとに最後に残すべきものと証拠ファイルを `checklist.md` に書きます。完了報告の前に各スキルの `SKILL.md` を読み直して証拠を埋め、証拠ファイルがなければ `audit.mjs` が失敗します |
| デモなのにチュートリアルもポーズも、ゲームオーバー画面もなく、スコアは隅の小さな文字だけ | ルールは作っても、画面の流れと案内が抜け落ちる | `game-ui-ux` がデモでも、ミュート付きのタイトル画面、コーチマーク式チュートリアル、要素ごとの紹介カード、読みやすい HUD、ポーズ、リトライ付きの終了画面を求め、番号付きの点検リストでスクリーンショットを確認します |

## スキル一覧

| スキル | 役割 | 使う場面 | 成果物 |
|---|---|---|---|
| `game-scope` | レベル（プロトタイプ、デモ、作り込んだ無料公開版、商用）、トークン予算、使うスキル、アートの系統（code、open、gen）を 1 画面で尋ね、最後に選んだスキルがすべて適用されたかを点検する | 新しいゲーム、大きな機能追加、スコープや予算の変更、残しておくべき好みのフィードバック、完了を報告する直前 | `.web-game-skills/brief.md`、`.web-game-skills/rules.md`、`.web-game-skills/checklist.md`、`audit.mjs` の結果 |
| `game-core-fun` | 絵を作る前に、中心となる操作の候補を 2〜3 個、図形だけで作ります。何も考えない連打でも通用しないかをボットで調べ、そのあと人が遊んで 1 つを選びます | 新しいゲームや、戦闘・パズル・成長の新しい仕組みを始めるとき、「退屈」という指摘があるとき | 図形だけの試作、`bot-check.mjs` の結果、`.web-game-skills/core-fun.md` |
| `game-anti-slop` | 見た目・わかりやすさ・オンボーディング・成長・戦闘・文言のチェックリスト、禁止するありがちな見た目（暗いグリッド上のネオン図形など）、複数の批評役によるレビューループ | デザイン案ができたとき、ビルドを人に渡す前 | チェックリストの結果、`look-check.md`、分野ごとの 1〜10 点の採点と具体的な修正案 |
| `game-ui-ux` | 画面の流れ（タイトル、ポーズ、ゲームオーバー、クリア）、ゲーム世界の中で読める HUD、14px 以上の文字と `devicePixelRatio` に合わせたキャンバス、アセットで作る UI、要素ごとの紹介カード、コーチマーク式チュートリアル、失敗の理由、目標と進み具合 | HUD・メニュー・チュートリアルを作る・見直すとき、「不親切」という指摘、デモ以上を人に渡す前 | 番号付きの点検結果 `.web-game-skills/ui-audit.md` |
| `asset-harmonize` | アートの系統を決め、オープンなパックを探してダウンロードし、テイストを比較し、パレットに合わせて再着色し、ゲームの色でピクセルエフェクトを作り、出所を記録する | スプライト・タイル・UI・アイコン・サウンドが必要なとき、リリース前のライセンス確認 | 比較シートの PNG、再着色した画像、エフェクトのスプライトシート、`assets/manifest.json`、`THIRD_PARTY_NOTICES.md` |
| `game-balance-sim` | 経済まわりの式を純粋なモジュールに切り出し、ヘッドレスでシミュレーションする | アップグレード、解放、放置系・インクリメンタル系の成長 | 戦略ごとのマイルストーン到達時間表、詰まる箇所の一覧、目標時間に合わせて調整したパラメーター |
| `korean-ui-copy` | 韓国語の助詞の自動選択と UI の文体ルール（ボタンは名詞形か「~하기」、説明は 합니다体〔丁寧な叙述体〕の 1 文） | 韓国語の UI テキストを書く・レビューするとき | `josa()` と `format()` を通した文字列、修正した文言 |
| `game-feel` | ヒットストップ、トラウマ値ベースの画面揺れ、イージング、効果音のタイミング、急かさない入力ペース。デモでも主要なイベントすべてにフィードバックと効果音、ミュートを付ける | アクションの手応えがない、または揺れが強すぎて不快なとき | `feel.mjs` のヘルパーで作ったイベントごとのフィードバック、人が値を調整できるスライダー（`tune-panel.mjs`）、フレームの証拠を記した `feel.md` |
| `save-migration` | バージョン付きセーブ、マイグレーション、バックアップ、プレフィックス付きキー | セーブ形式が変わるとき、既存セーブを持つ人へアップデートを配るとき | `save.mjs` のストアと、バージョンごとのテスト用フィクスチャー |
| `game-performance` | フレーム時間のパーセンタイルとカクつきを計測し、よくある原因を順番に調べる | フレーム落ち、起動が遅い、高 DPI での負荷、ローエンド端末 | `frame-probe.mjs` の結果（p50、p95、p99、カクつき回数）、画質設定 |
| `p2p-multiplayer` | ホスト権威型の WebRTC、参加コード、ホストが抜けたときの処理 | ゲームサーバーなしでブラウザ同士のオンラインプレイをしたいとき | ホストとクライアントの構成、2 タブ・2 台での確認手順 |
| `web-game-playtest` | 本物の入力でヘッドレス Chrome を操作するドライバーと、プレイテストのルール | ビルドを人に渡す前、ヘッドレスでゲームが固まる・真っ黒になるとき | スクリーンショット、`console.log`、決まった形式のプレイテスト報告 |
| `web-game-deploy` | 単一 HTML ビルド、GitHub Pages、itch.io、CDN キャッシュの落とし穴 | 開発サーバー以外のどこかにゲームを公開するとき | `inline-build.mjs` で作った 1 つの HTML ファイル、デプロイのチェックリスト |
| `game-store-kit` | サムネイル・カプセル・アイコン・スクリーンショットのルールとサイズ、GIF・WebP・MP4 のクリップ | ストアページ、ゲームポータル、コミュニティへの投稿、README の画像 | 全サイズの画像（`fit.py`）、クリップ（`clip.sh`） |
| `process-cleanup` | エージェントが起動したプロセスだけを記録・停止する。スキルとしても、各エージェントのフックとしても動く | 開発サーバーやヘッドレスブラウザを起動するとき、セッションを終えるとき | 記録ファイルと、停止したプロセスの一覧 |

どの場面でどのスキルを使うかは、[AGENTS.md](AGENTS.md) でエージェントに伝えています。

## 仕組み

### スキルは必要なときだけ読み込まれる

Agent Skills では、エージェントは起動時に各スキルの `name` と `description` だけを読みます。1 スキルあたり 100 トークン程度です。タスクが description に合ったときに初めてその `SKILL.md` を読み、本文が指している `references/` のファイルは必要な場合にだけ開き、`scripts/` は中身を読まずに実行します。そのため、15 個のスキルを入れておいても、ゲームと関係のない作業ではほとんどコストがかかりません。

```
skills/web-game-playtest/
  SKILL.md          ← タスクが説明と合ったときに読みます（75 行）
  references/       ← 本文が参照したときだけ読みます
  scripts/          ← 読まずに実行します（cdp-play.mjs）
```

### 流れ

```mermaid
flowchart TD
  A[game-scope<br/>レベル・予算・スキル・アートの系統] --> B[".web-game-skills/brief.md<br/>rules.md"]
  B --> N[game-core-fun<br/>図形の試作を比べ、人が選ぶ]
  N --> C[asset-harmonize<br/>系統の確認・アセット選定・マニフェスト作成]
  N --> D[game-anti-slop · game-ui-ux<br/>デザイン案のレビュー]
  C --> E[制作]
  D --> E
  E -.必要に応じて.-> F[game-feel · game-balance-sim · korean-ui-copy<br/>save-migration · p2p-multiplayer · game-performance]
  F -.-> E
  E --> G[web-game-playtest<br/>本物の入力でプレイし、スクリーンショットを確認]
  G --> H[game-anti-slop<br/>引き渡し前のチェックリストと批評ループ]
  H -->|8 点未満の分野| E
  H --> K[game-scope<br/>完了前の点検：checklist.md、audit.mjs]
  K --> I[web-game-deploy]
  I --> J[game-store-kit]
  P[process-cleanup<br/>セッション中ずっと PID を記録し、最後に片付ける] -.-> G
```

`brief.md` のレベルと予算によって、各スキルがどこまで手間をかけるかが決まります。プロトタイプなら批評ループとストア用画像は省き、プレイテストも 5 分、スクリーンショット 3〜5 枚にとどめます。`rules.md` にはユーザーの好みのルール（「ピンク中心の配色は禁止」「チュートリアル中はほかの入力を受け付けない」など）が日付付きで 1 行ずつ貯まっていき、キットの既定値より優先されます。

予算を `light` にすると、複数のスキルの代わりに 1 ページの手引き（`skills/game-scope/references/light.md`）だけを見て作ります。使えるのはプロトタイプとデモだけです。必要な画面は残したまま繰り返しの点検を減らし、スクリーンショットは複数枚を 1 枚にまとめて確認します。

### プレイテストドライバー

`skills/web-game-playtest/scripts/cdp-play.mjs` は依存パッケージのない Node スクリプトです。使い捨てのプロファイルで専用のヘッドレス Chrome を起動し、WebSocket で Chrome DevTools Protocol に接続して、JSON で書いたステップ（`click`、`hold`、`until`、`shot` など）を順に実行します。

`--measure` を付けると、動いているゲームで文字サイズ、絵文字、高解像度画面での鮮明さ、エラー、ミュート、一時停止、リトライを実際に測り、`.web-game-skills/measure.json` に書き出します。デモレベル以上では、この結果がない、失敗している、または最後のコード変更より古いと `audit.mjs` が失敗します。画像や WebGL の中の文字、音の印象、面白さは測れません。

- Chrome は SwiftShader で描画し、バックグラウンドでのスロットリングを切った状態で起動するので、キャンバスが真っ黒になりません。
- マウス入力は CDP の `Input` イベントで送ります。スタートボタンを見えないレイヤーが覆っていれば、プレイヤーのときと同じようにクリックが遮られます。`element.click()` ではこの問題は見つかりません。
- キー入力はページ内で `KeyboardEvent` として発行します。CDP のキーイベントだと、ヘッドレスモードでフレームが止まることがあるためです。
- `--raf` を付けると `requestAnimationFrame` がキューになり、`{"frames": n}` で正確に 1/60 秒ずつ進みます。`performance.now()` も同じだけ進むので、遅いマシンでも同じステップから同じ結果が得られます。
- Chrome は終了時に必ず停止します。エラーや Ctrl-C で終わった場合も同じです。`{"storage": "backup"}` は `localStorage` の全キーをファイルに保存します。`{"storage": "remove"}` は指定したプレフィックスのキーだけを削除し、プレフィックスがなければ拒否します。

### プロセスの追跡

`process-cleanup` のルールは 1 つだけです。エージェントが起動したものだけを止めること。

1. `track.sh -- <command>` で起動したプロセスと、シェルコマンドの前後でフックが新たに見つけた開発サーバーや `--remote-debugging-port` 付きのプロセスを記録します。対象になるのはエージェントのプロセスの子孫か、PID 1 に切り離されたプロセスだけなので、ユーザーが自分のターミナルで起動したものが記録されることはありません。
2. 記録には PID とプロセスの開始時刻を残します。片付けの時点で開始時刻が一致しなければ、その PID は別のプログラムに再利用されたと判断して飛ばします。
3. セッションが終わると、そのセッションの記録とその子プロセスだけを停止します。すでに終了したエージェントが残したものは、次のセッション開始時に片付けます。

テスト（`skills/process-cleanup/tests/test-proctrack.sh`）では実際にダミーサーバーを起動し、エージェントのプロセスは止まり、以前からあったプロセス・無関係なプロセス・偽造した記録は残ることを確かめています。

### アートの系統

ゲームごとに、絵の出所を 1 つ選びます。この分け方は [HKUDS/Game-Anything](https://github.com/HKUDS/Game-Anything) のやり方にならっています。

| 系統 | 絵の出所 | 使える条件 |
|---|---|---|
| `code` | 外部ファイルを使わずコードで描く（Canvas と SVG、Three.js のジオメトリ、シェーダー、プロシージャル生成） | いつでも |
| `open` | オープンライセンスのアセットパック（Kenney、Pixel Frog、Quaternius、Poly Haven など） | ダウンロードでき、ライセンスを確認済みのとき |
| `gen` | AI で生成した画像 | エージェントに画像生成ツールがあるか、同梱アダプター（OpenAI、Gemini）用の API キーが設定されているとき |

- `asset-lines.mjs` は、このマシンで使える系統を報告します。アセットのホストに接続できるか、パックがすでにリポジトリにあるか、キーの環境変数が設定されているかを調べます。キーは存在だけを確認し、値は一切表示しません。`game-scope` は、ここで報告された系統だけを選択肢に出します。
- `asset-candidates.mjs` は、候補のパック 2〜3 個を画像で並べたページを作ります。エージェントは番号が選ばれるまで待ちます。「探し直す」「自分で描く」と答えることも、「キャラクターは素材、背景はコードで描く」のように分けて決めることもできます。分けて決めた内容と実際のファイルが違うと `asset-check.mjs` が失敗します。答えられる人がいないときはエージェントが選び、そのことを `brief.md` に残します。
- 上位の系統は下位の系統を含みます。`gen` のプロジェクトには `open` と `code` のファイルも入れてよく、`open` のプロジェクトには `code` のファイルを入れてかまいません。
- `asset-add.mjs` はファイルのハッシュを取ってマニフェストに追加します。`asset-check.mjs` は、マニフェストにないファイル、ファイルが消えたエントリ、ハッシュの不一致、宣言した系統より上のファイル、NC・ND・不明なライセンスがあると失敗します。`--notices` を付けると、クレジット表記が必要なライセンスについて `THIRD_PARTY_NOTICES.md` を書き出します。
- `gen` の系統は、固定したスタイル仕様と、人が承認した基準画像 1 枚から始めます。派生画像は基準画像を参照として添えて生成し、スタイル仕様が変わっていれば生成を拒否します。プロバイダーの呼び出しには費用がかかるので、`--yes` がなければ何も送信しません。

## 対応エージェントとインストール

| エージェント | インストール | プロジェクトのスキル | ユーザーのスキル | process-cleanup のフック |
|---|---|---|---|---|
| Claude Code | プラグインマーケットプレイス（下記） | `.claude/skills/` | `~/.claude/skills/` | プラグインに同梱 |
| Codex CLI | `npx skills add` またはコピー | `.agents/skills/` | `~/.agents/skills/` | [codex-hooks.json](skills/process-cleanup/adapters/codex-hooks.json) |
| Gemini CLI | `npx skills add` またはコピー | `.gemini/skills/`、`.agents/skills/` | `~/.gemini/skills/`、`~/.agents/skills/` | [gemini-settings.json](skills/process-cleanup/adapters/gemini-settings.json) |
| Cursor | `npx skills add` またはコピー | `.agents/skills/`、`.cursor/skills/` | `~/.agents/skills/`、`~/.cursor/skills/` | [cursor-hooks.json](skills/process-cleanup/adapters/cursor-hooks.json) |
| GitHub Copilot | `npx skills add` またはコピー | `.github/skills/`、`.agents/skills/` | `~/.copilot/skills/`、`~/.agents/skills/` | [copilot-hooks.json](skills/process-cleanup/adapters/copilot-hooks.json) |

パスは 2026-12-21 に各エージェントの公式ドキュメントで確認したもので（[docs/research-notes.md](docs/research-notes.md)）、バージョンによって変わる可能性があります。

**Claude Code**（スキルとフックをインストールします）

```
/plugin marketplace add fghjjkl32/web-game-skills
/plugin install web-game-skills@web-game-skills
```

**npx skills**（[vercel-labs/skills](https://github.com/vercel-labs/skills)、Node 22.20 以上）

```bash
npx skills add fghjjkl32/web-game-skills            # 現在のプロジェクトに入れる
npx skills add fghjjkl32/web-game-skills -g         # ユーザー全体に入れる
npx skills add fghjjkl32/web-game-skills -a <agent> # 特定のエージェントだけ
```

**手動でコピー**

```bash
git clone https://github.com/fghjjkl32/web-game-skills.git
mkdir -p .agents/skills && cp -R web-game-skills/skills/* .agents/skills/   # パスは上の表から選びます
```

フックのないエージェントでは、プロジェクトの `AGENTS.md` に [process-cleanup の 2 行](skills/process-cleanup/SKILL.md#automatic-mode-with-hooks) を追加してください。

## 使ってみる

いつもどおりエージェントに話しかけても、スキル名を直接指定してもかまいません。

```
落ちてくるリンゴをカゴで受け止めるブラウザゲームを作りたい。まず game-scope で範囲を決めよう。
```

```
今のビルドを実際にプレイして、スクリーンショットを確認して。初めて遊ぶ人がどこで詰まるか教えてほしい。
```

```
アップグレード費用をシミュレーションして。2 つ目のエリアは 20 分以内に終わるようにしたい。
```

```
すべてのアセットの出所とライセンスを確認して、クレジットが必要なものは THIRD_PARTY_NOTICES にまとめて。
```

## 例題ゲーム：Timber Camp

[examples/timber-camp](examples/timber-camp) は、キットのルールに沿って作った小さなゲームです。木を切って丸太をキャンプまで運び、作業台で道具をアップグレードして、最後に門と小屋を建てます。ビルド工程も依存パッケージもありません。

- 絵は Kenney の CC0 パック（Tiny Town、Tiny Dungeon、Input Prompts Pixel）を使っています。すべてのファイルが `assets/manifest.json` に載っていて、`asset-check.mjs` を通過します。
- チュートリアルはコーチマーク方式です。ゲームが一時停止して画面が暗くなり、カードが 1 枚表示されたあと、対象だけが照らされ、必要な操作だけを受け付けます。
- 経済まわりの式はすべて `src/economy.js` にあり、ゲーム本体と `sim.mjs` の両方がこれを読み込みます。
- `playtest/steps.json` は、初めて遊ぶプレイヤーと同じ順序でゲームを進めます。最後の数ステップは、繰り返し作業を省くために `?dev` で丸太を追加しています。

```bash
cd examples/timber-camp
bash ../../skills/process-cleanup/scripts/track.sh -- python3 -m http.server 5417 --bind 127.0.0.1   # ほかのゲームと重ならないポート。後で止められるよう記録します
node ../../skills/web-game-playtest/scripts/cdp-play.mjs \
  --url "http://127.0.0.1:5417/?dev&lang=en" --steps playtest/steps.json --out playtest-out/ --raf
node sim.mjs                                    # バランス表
node ../../skills/asset-harmonize/scripts/asset-check.mjs
bash ../../skills/process-cleanup/scripts/cleanup.sh   # 上で起動したサーバーだけを止めます
```

| チュートリアルカード | 作業台 |
|---|---|
| ![次の操作に使うキーとマウスを示すチュートリアルカード](docs/images/timber-camp-tutorial.png) | ![作業台で斧とリュックをアップグレードしているところ](docs/images/timber-camp-upgrade.png) |

## リポジトリの構成

```
skills/<name>/          スキル 15 個（SKILL.md, references/, scripts/, tests/）
hooks/hooks.json        Claude Code プラグイン用の process-cleanup フック
.claude-plugin/         Claude Code のプラグインとマーケットプレイスのマニフェスト
AGENTS.md               どの場面でどのスキルを使うかをエージェントに伝える案内
examples/timber-camp/   サンプルゲーム
evals/                  スキルの有無を比べる評価ケースと実行スクリプト
tools/                  テスト、スキル形式・リンク・個人情報のチェック
docs/                   調査メモ、作業ログ、README の画像
```

## 動作環境

- Node 22 以上。プレイテストドライバーは Node 組み込みの WebSocket を使います。ほかの Node スクリプトにも依存パッケージはありません。
- Chrome または Chromium（プレイテストとストア用画像の撮影に使用）。
- Python 3.9 以上と Pillow（比較シート、再着色、ストア用画像のサイズ調整に使用。`python3 -m pip install pillow`）。
- ffmpeg（GIF・WebP・MP4 のクリップに使用）。
- bash と `ps`（プロセスの片付けに使用）。macOS と Linux で動きます。Windows では WSL を使ってください。

リポジトリ自体のチェック方法：

```bash
bash tools/run-tests.sh
node tools/validate-skills.mjs
node tools/check-links.mjs
bash tools/privacy-check.sh
```

## 制限事項

- **このキットでゲームが面白くなるわけではありません。** 面白さやデザインのセンスを与えるものではありません。主張しているのは、上に挙げた失敗を防げるということだけで、その裏付けはスクリプトのテストと評価ケースです。
- ルールは、エージェントが作ったゲームに対する 1 人のフィードバックから生まれたものです。好みが違う場合は `.web-game-skills/rules.md` に自分のルールを書いてください。キットの既定値より優先されます。
- エージェントは指示を飛ばすことがあります。小さなモデルでは、一覧にスキルが表示されていても一度も開かないことがありました（結果は [evals/README.md](evals/README.md) を参照）。
- スキルを読んで従うにはトークンがかかります。`game-scope` でレベルと予算を下げれば、批評ラウンドとスクリーンショットが減ります。
- 評価ケースは 13 個で、Claude Code で実行したのはそのうち 4 個、モードごとに 1〜2 回だけです。スキルがエージェントの振る舞いを変えるかどうかを示すもので、品質のベンチマークではありません。
- `gen` のアダプターは公式ドキュメントをもとに書き、偽のレスポンスでテストしていますが、実際の有料 API にはまだ接続していません。

## ロードマップ

- **ブラインド A/B 品質テスト**：同じプロンプトから、キットあり・なしでパズル、アクション、成長系のゲームを作り、どちらがどちらか知らない人に遊んで比べてもらいます。結果はどちらに転んでもこの README で公開します。ブラインドではない最初の実行はキットの抜けを見つけるためだけに使い（0.2.0 の変更）、ブラインド比較はまだ行っていません。
- 評価ケースを増やし、1 ケースあたりの実行回数も増やします。
- 評価ランナーを、より多くのエージェントで実際に動かします（今のところ実行したのは Claude Code だけです）。

## コントリビュート

[CONTRIBUTING.en.md](CONTRIBUTING.en.md) を参照してください。バグ報告とスキルの要望は issue テンプレートから受け付けています。

## 謝辞

アートを `code`・`open`・`gen` の系統に分ける考え方は、[HKUDS/Game-Anything](https://github.com/HKUDS/Game-Anything)（MIT）から着想を得ました。

ピクセルエフェクトは [patch-gg/pixelfx](https://github.com/patch-gg/pixelfx)（MIT）を必要なときにダウンロードして作ります。このリポジトリに pixelfx のコードは含まれていません。

## ライセンス

[MIT](LICENSE)。例題ゲームに含まれる Kenney のアセットは CC0 で、各パックのライセンスファイルはアセットと同じ場所に置いてあります。
