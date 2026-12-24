# Asset manifest

`assets/manifest.json` lists every file the game ships from `assets/`. `asset-add.mjs` writes it; `asset-check.mjs` checks it. Keep it in git.

```json
{
  "version": 1,
  "line": "open",
  "assets": [
    {
      "path": "assets/tiles/wall.png",
      "line": "open",
      "title": "Tiny Dungeon",
      "source": "https://kenney.nl/assets/tiny-dungeon",
      "author": "Kenney",
      "license": "CC0-1.0",
      "sha256": "ebf91e66...",
      "changes": "recolored to palette; zip sha256 c109438a...",
      "reason": "one pixel family for tiles and cast"
    },
    {
      "path": "assets/fx/spark.png",
      "line": "code",
      "source": "code",
      "license": "LicenseRef-own",
      "sha256": "...",
      "changes": "baked by tools/fx.mjs"
    }
  ]
}
```

## Fields

| Field | Required | Meaning |
|---|---|---|
| `path` | yes | file path relative to the project root |
| `line` | yes | `code`, `open` or `gen`; must not be above the project line |
| `group` | with `art_groups` | `characters`, `background`, `ui`, `effects` or `sound`; required when the brief sets `art_groups` |
| `source` | yes | `code`; the publisher's page URL for `open`; `gen:<provider>` for `gen` (`gen:host` for a host tool) |
| `author` | open, gen | author as credited by the publisher; `generated (<provider>)` for gen |
| `license` | yes | SPDX id from the table below |
| `sha256` | yes | written by `asset-add.mjs` |
| `title` | no | pack or asset title for notices |
| `changes` | no | what you changed (recolor, crop, resize); required in spirit for CC-BY |
| `reason` | no | why this source fits the game |
| `prompt`, `model` | gen | the full effective prompt (spec included) and model id (`host` plus the tool name for a host tool) |
| `terms` | gen | URL of the provider terms that apply to your account |
| `anchor` / `derivedFrom` | gen | exactly one anchor; every other generated file points at it |
| `spec`, `specSha256`, `at` | gen | frozen spec file, its hash, generation time (written by `gen/gen.mjs`) |

Top-level `line` mirrors `art_line` in `.web-game-skills/brief.md`; `asset-add.mjs` copies it from the brief, and `asset-check.mjs` fails if they differ. `--line` on the command line overrides both.

## Accepted licences

| SPDX id | Credit needed | Notes |
|---|---|---|
| `CC0-1.0` | no | public-domain dedication |
| `CC-BY-3.0`, `CC-BY-4.0` | yes | credit author, link licence, state changes |
| `CC-BY-SA-3.0`, `CC-BY-SA-4.0` | yes | changed versions keep the same licence (the check warns) |
| `OFL-1.1` | notice | fonts; ship `OFL.txt`; do not sell the font alone |
| `Apache-2.0`, `MIT`, `Ubuntu-font-1.0` | notice | ship the licence text |
| `LicenseRef-own` | no | your own work, including code-line output |
| `LicenseRef-generated` | no | generated images; record `terms` |

Rejected: any NC (non-commercial) or ND (no derivatives) variant, missing licence, and anything not in this table ("free", "royalty free", "see page"). If a pack's licence really is something else, read it, and only then add the id to `LICENSES` in `scripts/lib/manifest.mjs` with a link.

`asset-add.mjs` accepts common spellings (`CC0`, `CC BY 3.0`, `OFL`) and stores the SPDX id.
