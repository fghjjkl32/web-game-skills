# Gen line: AI-generated images

Use when `art_line: gen`. Generated images only look like one game when they all come from one approved image and one frozen description. Without that, every call drifts in camera, outline and palette, and the result reads as a pile of unrelated pictures.

## 1. Freeze a style and camera spec

Write `assets-src/style-spec.md` before the first call, and do not edit it afterwards (the anchor records its hash; `gen/gen.mjs` refuses derivatives if it changed). Keep it short and concrete:

```markdown
Camera: side view, eye level, orthographic, subject centred, feet on the bottom edge of the frame.
Shapes: large round head, short limbs, 3-head-tall proportions, no thin parts under 4% of height.
Outline: 2px dark brown (#3a2418) on every outer edge, none inside.
Colour: flat fills, one shadow tone per colour, palette #1d2b3a #3e6b5a #8fbf7a #f2e8c9 #c8553d.
Light: key light from upper left, no rim light, no glow, no drop shadow.
Background: fully transparent. No ground, no text, no frame, no checkerboard.
Output: 1024x1024, one subject.
```

Use only original designs. Keep real people, brand names, logos and recognisable characters from existing games out of prompts and reference images.

## 2. Make and approve one hero anchor

Generate the main character (or the key prop) first. Place it in the game at play scale next to the ground and the UI, fix what reads badly, regenerate, and only then freeze it as the anchor. There is exactly one anchor per project (`anchor: true` in the manifest).

## 3. Derive everything from the anchor

Every other image is an image-to-image call with the anchor attached and a prompt that names only what changes ("same character, jumping pose, arms up"). With a text-only tool, repeat the full spec and anchor prompt, then add the change. Generate related props or poses together as one sheet with clear gaps when the tool allows, then slice. Mirror one facing at runtime instead of generating both.

Keep separate layers separate: background plate, actor, moving prop and foreground occluders are different files, so code can compose them from game state.

**Large animated characters.** Asking an image model for a whole sprite sheet gives a face that changes from frame to frame and poses that drift off the grid. When a big, detailed character needs walk and attack cycles, consider [aldegad/sprite-gen](https://github.com/aldegad/sprite-gen) (Apache-2.0): a separate skill and Python tool that turns one approved still into aligned transparent frames. It needs an image or video provider, costs more time and money, and has not been tested with this kit. For small or simple characters use a pack that already has the frames, or move one still in code (bob, squash, tilt).

## 4. Check before shipping

- **Alpha**: `node <skill-dir>/scripts/alpha-check.mjs assets/cast/*.png` fails on images with no alpha channel, painted corners (fake checkerboards) or almost no transparent pixels. Cut out or regenerate failures; never ship a cutout on a white box.
- **Consistency**: put all generated files and any pack art on one `asset_sheet.py` sheet; outline, saturation and scale must match (SKILL.md step 3).
- **Play scale**: downsample to the real on-screen size and check silhouettes still read.
- **Provenance**: provider, model, full effective prompt, terms URL and anchor link are in `assets/manifest.json`; `asset-check.mjs` fails without them.

## Ways to generate

### A. Host's built-in image tool (preferred when present)

Many agent hosts expose an image-generation tool. Run `asset-lines.mjs --host-image-tool` so the line shows as available. Give the tool the frozen spec plus the request; attach the saved anchor for derivatives. Save the chosen file into `assets/`, then record it:

```bash
node <skill-dir>/scripts/asset-add.mjs assets/cast/hero.png --line gen --source gen:host \
  --author "generated (host image tool)" --model "host:<tool name>" --license LicenseRef-generated \
  --terms <the host's terms URL> --prompt "<spec + request, as sent>" --anchor
node <skill-dir>/scripts/asset-add.mjs assets/cast/hero-jump.png --line gen --source gen:host \
  --author "generated (host image tool)" --model "host:<tool name>" --license LicenseRef-generated \
  --terms <terms URL> --prompt "<as sent>" --derived-from assets/cast/hero.png
```

### B. Bundled API adapters (the person's own key)

```bash
node <skill-dir>/scripts/gen/gen.mjs --provider openai --spec assets-src/style-spec.md \
  --prompt "small fox courier with a satchel" --out assets/cast/hero.png --anchor --yes
node <skill-dir>/scripts/gen/gen.mjs --provider openai --spec assets-src/style-spec.md \
  --prompt "same courier, jumping, arms up" --out assets/cast/hero-jump.png --yes
```

`gen.mjs` prepends the spec, attaches the anchor for derivatives, saves the PNG, runs the alpha check, and writes the manifest entry (provider, model, prompt, spec hash, time, terms). `--yes` is required because each call is billed to the key owner; `--dry-run` prints the request without calling. `--model` overrides the default; `--size 1536x1024` and `--opaque` (backgrounds) are available.

| Adapter | Key variable | Request (from official docs, checked 2026-12-21) | Transparency |
|---|---|---|---|
| `openai` | `OPENAI_API_KEY` | `POST https://api.openai.com/v1/images/generations` (JSON) without references; `POST /v1/images/edits` (multipart, repeated `image[]`) with the anchor. Answer `data[0].b64_json`. Default model `gpt-image-2.5-sunburst`, the id used in the guide's examples. [API reference](https://platform.openai.com/docs/api-reference/images/create), [guide](https://platform.openai.com/docs/guides/image-generation) | `background: "transparent"` with `output_format: "png"` |
| `gemini` | `GEMINI_API_KEY` or `GOOGLE_API_KEY` | `POST https://generativelanguage.googleapis.com/v1beta/interactions` with `x-goog-api-key` and `Api-Revision: 2026-05-20`; `input` holds a text part and the anchor as an `image` part. Answer: `steps[]` of type `model_output`, `content[]` of type `image`, base64 `data`. Default model `gemini-nano-banana-3`. [Image generation docs](https://ai.google.dev/gemini-api/docs/image-generation) | `response_format.background: "transparent"`; documented for `gemini-nano-banana-3` only |

Model ids and API revisions change often. If a call fails with an unknown model or field, read the linked page again and pass `--model`, or update the adapter.

### C. Other providers

`asset-lines.mjs` also notices `REPLICATE_API_TOKEN`, `STABILITY_API_KEY` and `FAL_KEY`, but no adapter ships for them, so they do not turn the gen line on. To add one, write `scripts/gen/<name>.mjs` with the same exports as `openai.mjs` (`name`, `envKeys`, `defaultModel`, `docs`, `terms`, `generate()`), using only the provider's official API docs, and list it in `scripts/gen/providers.mjs`. Add a test with a fake `fetch` like `tests/gen.test.mjs`. Until then, generate in the provider's own tool and record files as in A.

## Terms

Generated images are recorded as `LicenseRef-generated` with the provider's `terms` URL. Whether you may use outputs commercially depends on the provider, plan and account; read the terms that apply to you before a public release.
