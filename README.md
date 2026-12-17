<p align="center">
  <img src="assets/screenshots/conversation-light.png" alt="DSH ZCode UI — light theme: sidebar with the session tree on the left, empty home view with the composer on the right (composite illustration)" width="100%">
  <img src="assets/screenshots/conversation-dark.png" alt="DSH ZCode UI — dark theme: sidebar with the session tree on the left, empty home view with the composer on the right (composite illustration)" width="100%">
</p>

<div align="center">

# DSH ZCode UI

**A ZCode-style visual skin for DeepSeek Harness (DSH) Web — sidebar, workspace session tree, global search, turn navigation**

[简体中文](README.zh-CN.md) · [Changelog](CHANGELOG.md) · [Apache-2.0](LICENSE)

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)
[![DSH Web Plugin](https://img.shields.io/badge/DSH%20Web-Plugin-0f766e.svg)](https://github.com/jungenius-stack/dsh-zcode-ui)
[![Node.js 22 or later](https://img.shields.io/badge/Node.js-22%20or%20later-339933.svg?logo=node.js&logoColor=white)](https://nodejs.org/)

</div>

> [!IMPORTANT]
> **This is a personal, community-maintained project. It carries no official endorsement.**
> It is **not** a DeepSeek AI product, and it is **not** an official plugin of any kind — it is maintained by one individual (`jungenius-stack`) in their own time.
> It is a fork of the open-source project [MichengAI/dsh-codex-ui](https://github.com/MichengAI/dsh-codex-ui) (Apache-2.0), and its design values are taken from [zai-org/ZCode](https://github.com/zai-org/ZCode) (Apache-2.0).
> "DeepSeek", "DeepSeek Harness" and "ZCode" are the property of their respective owners; the names are used here only to describe compatibility and design provenance.

---

## Every pixel, measured. Every motion, earned.

Most skins eyeball a screenshot and start copying. We didn't.

**dsh-zcode-ui** is the result of a six-week design-inheritance program in which nothing — not a
single radius, not a single frame of easing — was guessed. We opened ZCode itself with the Chrome
DevTools Protocol and read its computed styles live. We unpacked its startup page and lifted the
keyframes verbatim. We sampled its dialog shadows pixel by pixel. Then we rebuilt that language
inside DeepSeek Harness — 14,480 lines of TypeScript, 85+ modules, one design system.

The result doesn't imitate ZCode. It **speaks ZCode, natively, inside another app**.

And it stays fast doing it: sidebar collapse runs a single 300ms glide with **zero long tasks**,
the composer sits flat and still under your cursor, and a cinematic splash — your app icon popping
to life over macOS vibrancy — welcomes you at launch, gone in under a second.

**Measured, not estimated. Guarded, not hoped for.** That is the whole philosophy — and it's why
this skin feels less like a theme and more like the interface DeepSeek Harness was meant to have.

---

> [!NOTE]
> **Stable since 2.0.0 — current source version 2.3.16.** ZCode-derived values are backed by versioned evidence; plugin-owned values are registered as deviations. The repository is guarded by 72 contract assertions, 60 unit/integration test files and 23 real-browser layout checks — `npm run gate` runs them all, and the `pre-push` hook runs the same gate before anything lands on GitHub. Known limitations are still listed openly in [`docs/KNOWN-ISSUES.md`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/docs/KNOWN-ISSUES.md).
> Corrections and improvement suggestions are genuinely welcome — please open an [issue](https://github.com/jungenius-stack/dsh-zcode-ui/issues). The most useful report is short: what you expected, what happened, and a screenshot if the problem is visual.

DSH ZCode UI repaints the DSH Web interface in ZCode's (Zhipu / Zai) visual language: the sidebar, the workspace session tree, the header search, and the composer all adopt ZCode geometry, palette, and iconography — in both light and dark themes.

**The skin itself changes nothing else.** Everything it draws flows through DSH's own `SlotRegistry` slots and `ctx` public services, and it never writes conversation records.

One thing worth stating plainly, because the paragraph above used to overstate it: this package is a fork of [`dsh-codex-ui`](https://github.com/MichengAI/dsh-codex-ui) and **also carries upstream's non-visual features** — a dependency panel that can run `pnpm` and rewrite `node_modules`, session moves between workspaces, and "open in file manager". They are inherited rather than written here, and they are what the About page exposes. You can simply not use them, but they do ship in this package. See [Scope and permissions](#scope-and-permissions).

## Maturity

Version 2.0.0 is the culmination of a six-week design-inheritance effort. ZCode-derived values — including the 848 / 1104px text columns, 32px rows, dialog grammar, motion tokens and startup splash — are tied to the approved 4.1.2 baseline and its versioned evidence. Plugin-owned values are explicitly registered in [`docs/DEVIATIONS.md`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/docs/DEVIATIONS.md). The current generated specification lives in [`docs/ZCODE-DESIGN.md`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/docs/ZCODE-DESIGN.md); the historical audit trail remains in [`docs/history/`](https://github.com/jungenius-stack/dsh-zcode-ui/tree/main/docs/history).

## What you get

Not a theme file. A full design system, inherited at the token layer — every official surface
recolors as one piece, in both light and dark:

| Area | What the skin does |
| --- | --- |
| **Layout** | ZCode sidebar geometry — 8px radii, 32px rows, `px-2 / py-3 / gap-1` spacing, 150–200ms `ease-out` motion, seven-step type scale |
| **Colour** | Full Zai Light / Zai Dark palettes written into DSH's `--dsw-*` token layer; official regions (title bar, session list, buttons, menus, composer shell) recolour as one piece |
| **Icons** | Lucide (the same icon library ZCode uses) for sidebar navigation and row actions |
| **Theme** | Follows the host's own light/dark preference via `body[data-ds-dark-theme]`; light canvas `#f8f8f8`, dark canvas `#161616` |
| **Sidebar behaviour** | Pin / group / drag-reorder projects and conversations, unread and running indicators, header search over sessions + settings + quick actions, rename / archive / fork / copy / delete, turn navigation in long conversations, Up/Down recall of previous input |
| **Conversation craft** | 848 / 1104px text column (two container-query tiers), 20px turn rhythm, 0.35px tracking, right-aligned user bubbles with collapse, ZCode-grade tables and blockquotes, fenced code cards, no horizontal scroll |
| **Motion** | Intent-tiered tokens (enter / feedback / move / press), sidebar collapse in one 300ms glide with **zero long tasks**, shared entrance animations so nothing appears out of sync |
| **Startup** | A cinematic splash — your app icon popping to life over macOS vibrancy, gone in under a second, with a 3-second failsafe so it can never trap you |
| **Dialog grammar** | One family as the single default, scored 8/9 in an independent design review; the heavyweight family reserved for blocking confirmations — and the two never mix |

## Screenshots

The two images at the top of this page are the light and dark sidebar + workspace tree. A few more views.

> Project names and conversation titles in every screenshot are **demo data**, seeded into a throwaway
> DSH instance (temporary `DSH_HOME`) by `scripts/shoot-readme-screenshots.mjs`; the capture script refuses
> to shoot if any known real value appears on the page, so no real workspace can leak in.
>
> **The two hero images are composites.** DSH opens the most recent session on start-up, so a screenshot
> cannot show a populated sidebar and an empty home view at the same time — the sidebar half comes from one
> capture and the home half from another. Both halves are of the same build and theme; the seam is at 263px.
>
> **Re-captured for 2.0.0** (2026-10-29) against a live host (`0.2.1-rc.2`): the collapsed rail,
> the pinned titlebar (host's duplicate buttons hidden), the flat composer card and the table/quote
> styling shown here are the shipped 2.0 look.

Settings page — selected states are neutral, matching the sidebar (no blue leftovers from the host defaults):

![Settings page, light theme](assets/screenshots/settings-light.png)

Collapsed rail — icon-only, expand button on top, footer icons pinned to the bottom (dark):

![Collapsed rail, dark theme](assets/screenshots/collapsed-dark.png)

Header search across conversations and settings:

![Header search, light theme](assets/screenshots/search-light.png)

Collapsed rail — icon-only, with tooltips on hover:

![Collapsed rail, light theme](assets/screenshots/collapsed-light.png)

## How it differs from upstream

This fork keeps upstream's interaction scaffolding and data layer, and adds:

- **The ZCode skin itself** — 179 `--dsw-*` tokens per theme (light and dark) plus 25 structural tokens, 204 unique token names in total. Every token consumed anywhere in `src/` is covered by the maps; the `token-coverage` assertion fails the build if that ever stops being true.
- **Theme single-source-of-truth** — the host attribute is the only signal. No `prefers-color-scheme` fallback, which used to split the sidebar and the content area when the host was light but the OS was dark.
- **Fixes found by looking at the real interface**, not by reading code: session hover card trimmed to the title only, send button rendered in the real primary colour (`--dcu-primary` is now defined at `:root` so the composer — which lives outside `.dcu-root` — can resolve it), a "back to conversation" entry when a global panel is open, self-drawn sidebar separator lines removed, marquee title clipping, footer separation, and shorter empty-state cards.
- **A verification stack that actually runs on this machine** — see [Verification](#verification). Upstream's browser-based layout scripts had never been executed here before (the Chromium binary was missing), which is how five stale assertions stayed hidden.

## Scope and permissions

A skin should not need a permissions conversation. This one does, because it is a fork and inherited more than visuals. Being explicit is cheaper than being trusted by accident.

| Capability | Reachable from | Touches |
| --- | --- | --- |
| Recolour the UI | always, on install | DSH's `--dsw-*` token layer and this plugin's own stylesheets. No data. |
| Sidebar / session tree / search | always, on install | Renders through official slots. Reads session and workspace lists; never writes conversation records. |
| Dependency panel | the About page, on click | Runs `pnpm`, rewrites `node_modules` and `pnpm-workspace.yaml` in the active workspace. |
| Move session to workspace | the session context menu | Rewrites that session's artifact files. |
| Open in file manager | file path menus | Opens the OS file manager. Read-only. |
| Five REST endpoints | the plugin's own UI only | Serves the four features above; authenticated per session. |

Everything in the lower four rows is **inherited from [`dsh-codex-ui`](https://github.com/MichengAI/dsh-codex-ui)** and is also exposed on the About page inside DSH. If you only want the skin, nothing here runs unless you click it.

## Requirements

- A working **DeepSeek Harness Web** installation with `dsh` on your `PATH`. Examples below use the `web` profile; substitute your own profile name.
- **Host compatibility.** Peer dependencies declare the `@deepseek-ai/dsh-client-*` range `>=0.2.3-alpha.2 <0.4.0-0`; development is pinned to `0.2.0-rc.2`. The heavy gate (`npm run gate:host`) packs the plugin, installs it into an isolated `DSH_HOME`, and exercises the real `dsh` binary found on the machine — override it with `DCU_DSH_BIN`.
- **Node.js `^22.19.0 || >=24.0.0`** if you build from source.
- ⚠️ On macOS, do **not** put DSH's bundled Node 24 first on `PATH` when building or testing: it cannot load the `rolldown` native binding (`code signature ... different Team IDs`) and `vitest` / `tsdown` will fail. Any other Node 22.22.x works.

## Install

Two channels, both supported. GitHub direct install tracks the source the moment a tag lands — `dsh plugin`
forwards its arguments to `pnpm`, which resolves `github:<owner>/<repo>` natively:

```text
dsh plugin --profile web add github:jungenius-stack/dsh-zcode-ui
```

Installing by npm package name works the same way, and is the channel the plugin directory and marketplace
listings read:

```text
dsh plugin --profile web add dsh-zcode-ui
```

Both are published from the same tagged commit, so their contents do not diverge; npm can trail the source
briefly while a release propagates. This page deliberately does not pin a version number — see
[`CHANGELOG.md`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/CHANGELOG.md) or the npm page for what
is current.

`lib/` is committed and the package defines no `prepare` script, so nothing is compiled during install.

### Ask an agent to install it (recommended)

Paste this into any agent that can run terminal commands on your computer:

```text
Install the DSH plugin dsh-zcode-ui into my local web profile by running:
dsh plugin --profile web add github:jungenius-stack/dsh-zcode-ui
Then run dsh --profile web --dump-config, confirm the configuration includes zcode-ui, and explain how to reload DSH and start using the skin.
```

### Install manually

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
dsh plugin --profile web add github:jungenius-stack/dsh-zcode-ui
dsh --profile web --dump-config
```

Restart DSH Web and hard-refresh the browser (usually `Ctrl+Shift+R`). The new sidebar is the sign that the skin is live. Disabling or uninstalling the plugin restores the official interface.

### Install from a local clone (unreleased changes)

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
git clone https://github.com/jungenius-stack/dsh-zcode-ui.git
Set-Location .\dsh-zcode-ui
pnpm install --frozen-lockfile
npm run build && npm run sync:repo   # build to dist/, then atomically sync lib/ (the host loads lib/)
dsh plugin --profile web add .
dsh --profile web --dump-config
```

`lib/` is committed, so a clone is usable without building — but rebuild after any change to `src/`. **Installing the dependencies must use `pnpm`:** `pnpm-workspace.yaml` uses `packageExtensions` to patch 19 undeclared dependencies of `@deepseek-ai/dsh-client-ui-primitives`, and `npm` ignores that mechanism — `npm install` leaves `tsdown` unable to resolve them. Only once dependencies are installed (via pnpm) is running the scripts with `npm run <script>` equivalent.

## Usage

Once DSH Web is reloaded, the left navigation is rendered by this plugin.

| Goal | Action |
| --- | --- |
| Start a conversation | **New task**, or the **+** / **New conversation** action on a workspace |
| Find something | Type in the header search field; pick a session, a settings page, or a quick action |
| Collapse the sidebar | The header panel button; the expand control stays on the collapsed rail |
| Return from a global panel | With a panel open, **Back to conversation** appears directly under the panel entry |
| Pin a project | Drag it into **Pinned**, or use **Pin project** in its menu |
| Manage a conversation | Its menu: rename, pin, mark unread, archive, fork, copy, delete |
| Reuse earlier input | Press Up/Down in an empty composer to recall input from this workspace |
| Jump between turns | The turn marks to the left of the current conversation |

### The long-session performance switch

There is one experimental switch, **off by default**, for A/B testing on very long conversations:

```js
// Run in the browser console, then reload DSH Web
localStorage.setItem('dcu-virtual-skip', '1')   // on: skip offscreen message rendering
localStorage.removeItem('dcu-virtual-skip')      // back to default
```

When on, it applies CSS `content-visibility` to the message area of long conversations. It inserts no DOM nodes and does not touch the React tree.

**Its current state, stated plainly so you don't waste a test on it**: measured against the real conversation structure, its probe (descends at most 4 levels, requires ≥ 300 child elements) does not match what the host actually builds — the real message layer sits at depth 7 with only 19 direct children, so **both gates are shut and it most likely will not activate even when on**. Applied correctly against the real structure, the measured gain is only **1.13×** (13.8ms → 12.2ms). Hence off by default: not to save cycles, but so you are not misled into thinking it works. Full data in [`docs/KNOWN-ISSUES.md`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/docs/KNOWN-ISSUES.md) §48 (approach), §50 (real structure), §51.5 (measured gain).

The main cause of long-session lag is not this plugin: the host **renders every message with no virtualisation** (`entries.map`). A real session carries 23,231 nodes against 6,072 CSS rules; style matching accounts for 98.9% of interaction cost, of which this plugin is 27% (3.6ms) and the plugin-side optimisation ceiling is 8% (§51.4). Fixing it properly requires message-level virtualisation in the host.

## FAQ

**Nothing changed after installing.**
Check that the profile you installed into is the one actually running DSH Web, then restart DSH Web and hard-refresh the browser (`Ctrl+Shift+R`). `dsh --profile web --dump-config` should list `zcode-ui`. If that profile's `cordis.patch.yml` still carries `disabled: true` for `ui-sidebar` or `ui-settings-general`, delete those rows and reload.

**Does it touch my conversations, workspaces, or files?**
Not by itself. The skin only recolours the interface through DSH's `--dsw-*` token layer and renders the sidebar through official slots and public services. It never writes conversation records, and removing a project from the sidebar does not delete its folder.

Two inherited features *do* touch files, but only when you explicitly use them: the dependency panel runs `pnpm` and can rewrite `node_modules`, and "move session to workspace" rewrites that session's artifacts. See [Scope and permissions](#scope-and-permissions).

**Can I use it next to other DSH plugins?**
Yes. It coexists with the other plugins in your profile. Note that four interface issues reported from real use turned out to belong to the cost-meter and context-pilot plugins rather than this one — they are documented in [`docs/KNOWN-ISSUES.md`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/docs/KNOWN-ISSUES.md).

**Why do three assertions not run?**
They validate the upstream monorepo's release contracts (`packages/`, `.github/workflows/`), which do not exist in this single-package fork. The files are kept with an explicit `SKIP` block instead of being deleted, and the assertion runner reports them as `NOT_APPLICABLE` — see [Known limitations](#known-limitations).

**Is this an official plugin?**
No. It is a personal project with no endorsement from anyone (see the notice at the top).

## Verification

Four layers, all runnable locally. `npm run gate` chains them and the `pre-push` hook runs it automatically; see the run snapshot in [`docs/BASELINE.md`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/docs/BASELINE.md) for duration and test counts (minutes, not seconds, on a normal machine):

| Layer | Command | What it covers |
| --- | --- | --- |
| Types | `npm run typecheck` | `tsc --noEmit` over `src` and `tests` |
| Unit / integration | `npm run test:unit` | 60 files (test count: see [`docs/BASELINE.md`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/docs/BASELINE.md)) |
| Contract assertions | `node tests/run-assertions.mjs` | 72 scripts (pass/skip: see [`docs/BASELINE.md`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/docs/BASELINE.md)) |
| Real-browser layout | `npm run test:layout` | 23 Chromium scripts measuring real geometry, interaction, contrast and overflow |

`npm run gate:host` is the heavy tier: it packs the plugin, installs it into an isolated `DSH_HOME`, starts a real `dsh web`, and runs four live-host scripts (about 1–2 minutes). Use it when you touch slots, injection, or the install flow.

The layout scripts need Playwright's Chromium once: `./node_modules/.bin/playwright install chromium`.

## Known limitations

Recorded honestly in [`docs/KNOWN-ISSUES.md`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/docs/KNOWN-ISSUES.md) — the file is the source of truth, and everything below is expanded there:

- **Three assertions are `NOT_APPLICABLE` on purpose.** They validate the upstream monorepo's release contracts (`packages/`, `.github/workflows/`), which do not exist in this single-package fork. The files are kept with an explicit `SKIP` block rather than deleted, so "test missing" and "problem solved" stay distinguishable; the runner labels them `NOT_APPLICABLE` instead of counting them as passes.
- **Compatibility boundary: built on 0.2.0-rc.2, run daily on 0.3.0-rc.2.** `engines.dsh` and the 11 peers all start at `>=0.2.3-alpha.2`, because the plugin now hard-depends on three host capabilities that only exist from that version onwards: `ctx.tools.getAll()` (0.2.3-alpha.2, `schemas()` removed), route `auth` policies with a trailing Peer argument (0.2.2-rc.2, `connection.requestRejection` removed), and the React 19 client runtime (0.2.3-alpha.2). Declaring an older floor would turn into the worst kind of failure — the host side throws on `apply()`, every business route returns 404, and the client skin still looks fine. `devDependencies` stay pinned at `0.2.0-rc.2` on purpose: host services are reached through `ctx.get()` plus explicit shape checks, so the compile baseline does not need to move.
- **Four of the seven interface issues reported from real use are not this plugin's.** They were traced to the cost-meter and context-pilot plugins (duplicate cost display, cramped status bar) and to a host-built-in control; they are documented, not silently ignored.
- **Two upstream issues ([#40](https://github.com/MichengAI/dsh-codex-ui/issues/40), [#41](https://github.com/MichengAI/dsh-codex-ui/issues/41)) were probed and did not reproduce** at four window sizes on macOS. Neither is still open: upstream closed both as `completed` on 2026-10-13 (re-checked 2026-10-18). Non-macOS platforms, real display scaling, and full-screen/split-screen remain untested.
- **The CI workflow is committed; remote activation is BLOCKED.** [`.github/workflows/ci.yml`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/.github/workflows/ci.yml) is now in the repository and runs on push/PR: `pnpm install --frozen-lockfile`, `node scripts/gate.mjs` (including the clean-build lane), `pnpm run test:tools`, and `node scripts/verify-clean-build.mjs --dist dist`. It has **not** run on GitHub yet: this branch has not been pushed, and the push credential currently carries only the `repo` scope (GitHub refuses workflow updates without `workflow` scope). Treat CI status as **BLOCKED**, not green, until a push with the `workflow` scope succeeds. Until then the gate runs only in the local `pre-push` hook. The local `node_modules` is hand-patched to work around a `tsdown` dependency gap; a clean `npm install` may need that reapplied.

## References and acknowledgements

This plugin would not exist without these projects:

| Project | Role here |
| --- | --- |
| [MichengAI/dsh-codex-ui](https://github.com/MichengAI/dsh-codex-ui) (Apache-2.0) | Fork parent — the sidebar, workspace session tree, search, turn navigation, settings skeleton, test tooling, and data-layer approach all come from here. This fork is `1.1.34` of it, plus the ZCode skin and the fixes listed above. |
| [zai-org/ZCode](https://github.com/zai-org/ZCode) (Apache-2.0) | Design source — palette, geometry, icon choices, and motion values were extracted from it. The current static role baseline is [ZCode 4.1.2](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/docs/baselines/zcode-4.1.2.json), extracted from the full asar harvest and `analysis/*-r2.md` reports; live-only claims remain separately labelled. |
| [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) | The host application this plugin plugs into. |
| [Lucide](https://lucide.dev/) | Icon set used for the sidebar. |

In-repo archives worth reading:

- [`AGENTS.md`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/AGENTS.md) — mandatory entry instructions for every agent session.
- [`docs/CHARTER.md`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/docs/CHARTER.md) — the highest project charter for all future optimization, testing, release, and deployment work.
- [`docs/ZCODE-DESIGN.md`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/docs/ZCODE-DESIGN.md) — the current generated design specification.
- [`docs/design-language/generated/coverage.md`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/docs/design-language/generated/coverage.md) — role and component coverage.
- [`docs/design-language/generated/gaps.md`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/docs/design-language/generated/gaps.md) — evidence, test and coverage gaps.
- [`docs/DEVIATIONS.md`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/docs/DEVIATIONS.md) — deviations, scope exclusions, verification gaps and aligned references.
- [`docs/KNOWN-ISSUES.md`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/docs/KNOWN-ISSUES.md) — known issues, skipped assertions, environment leftovers, release checklist.
- [`docs/UPSTREAM-CHANGELOG.md`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/docs/UPSTREAM-CHANGELOG.md) — the upstream changelog up to the fork point.
- [`CONTRIBUTING.md`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/CONTRIBUTING.md) — how to build, verify, and submit changes.

## Feedback and contributing

This is a **beta** maintained by one person, so feedback is the main way it improves.

- **Something wrong or ugly?** Open an [issue](https://github.com/jungenius-stack/dsh-zcode-ui/issues) — say what you expected, what happened instead, and attach a screenshot if it is visual. Screenshots of the sidebar and the composer are the most useful.
- **Idea or improvement?** Same place. Issues are fine for suggestions; there is no separate process.
- **Want to send a change?** See [CONTRIBUTING.md](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/CONTRIBUTING.md) — `npm run gate` must pass before a pull request is worth opening.
- **Before reporting**, please skim [`docs/KNOWN-ISSUES.md`](https://github.com/jungenius-stack/dsh-zcode-ui/blob/main/docs/KNOWN-ISSUES.md): the known limitations are already written down there, including which issues are *not* this plugin's.

## Development

```bash
pnpm install --frozen-lockfile
npm run build            # tsc --noEmit && tsdown → dist/
npm run sync:repo        # atomically copy dist/ → repo lib/ (no deploy)
npm run deploy           # dry-run: target path, old/new fingerprint, rollback plan
npm run release:prepare  # build + test + pack (no deploy, no push, no tag)
npm run gate             # typecheck + assertions + vitest + 23 browser scripts
npm run gate:host        # isolated real-host compatibility tier
```

`npm run build:sync` remains as a compatibility alias for `build` + `sync:repo`; it no longer writes the
active profile. Writing the deployment directory requires `npm run deploy --apply --approval <record>`.

This repository is a plugin, not a standalone app: it has no `dev`/`start` script. To see the interface, the host must load it with `dsh web --no-open --port <n>`. The baseline checks are `npm run typecheck` and `npm run test:unit`; `npm run gate` is the recommended local gate, and `npm run gate:host` packs the plugin and boots an isolated real host.

After changing `src`, rebuild and sync before installing or committing. New features should reuse existing DSH slots and public services; do not depend on private host DOM or write conversation records.

Every script is a plain `package.json` entry. Use `npm run <script>` or `node <script>` for development and verification; `pnpm` is only for installing dependencies.

## License

[Apache License 2.0](LICENSE), the same licence as the upstream scaffolding and the ZCode design source. Upstream copyright and attribution notices are retained.
