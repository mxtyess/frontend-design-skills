---
name: awesome-design-md
description: >-
  Apply ONE external brand style from the bundled Awesome Design MD library (`design-md/<style>/DESIGN.md`)
  ONLY when the user names a brand/product style (e.g. "Linear", "Stripe", "Apple", "Raycast", "PetPace-style"),
  asks for a big-tech reference style, or asks to browse `STYLE_INDEX.md` / "Awesome Design MD".
  Exclude generic UI design/redesign, liquid-glass/dark-mode, project-local `DESIGN.md`, or "不要套大厂风格" —
  those belong to `frontend-design-craft`.
---

# Awesome Design MD

## Purpose

Use the bundled Awesome Design MD library as a selectable reference set for UI design. Do not assume one global style. Pick the style that best fits the product, then read that style's `DESIGN.md` before changing UI.

Resolve all library paths relative to this skill folder, meaning the directory that contains this `SKILL.md`.

Bundled library:

`<skill-root>/design-md`

Style index:

`<skill-root>/STYLE_INDEX.md`

Style file pattern:

`<skill-root>/design-md/<style>/DESIGN.md`

Optional selection notes:

`<skill-root>/references/style-selection.md`

## Workflow

1. If the user names an exact style (e.g. `linear.app`, `stripe`, `apple`), open `design-md/<style>/DESIGN.md` directly and **skip `STYLE_INDEX.md`** — each file's YAML frontmatter already carries `surface`, `mode`, `fonts.proprietary`, `status`, and `accent` (saving ~5.5k tokens).
2. If no style is named (e.g. "pick a big-tech style"), read `STYLE_INDEX.md` first — it already lists category, light/dark, source surface (marketing page vs. app UI), a rough density signal, the primary accent color, whether the font is proprietary, and suitable/unsuitable scenarios per style. Choose 1 style before opening any `DESIGN.md`, and mention the chosen style briefly before editing.
3. Read only the selected `design-md/<style>/DESIGN.md`; do not load the whole library. For large files (`> 25 KB`) on an app-surface task, prioritize frontmatter + `Overview`, `Colors`, `Typography`, `Elevation & Depth`, `Shapes`, and `Components`, and skip marketing-page `Iteration Guide` / `Agent Prompt Guide`.
5. Check that file's frontmatter `status` field:
   - `complete`: all 11 sections present, use as-is.
   - `incomplete_sections` / `custom_app_spec`: `missing_sections` lists what is not documented (also listed in `STYLE_INDEX.md`); do not invent content for those sections, fall back to `frontend-design-craft`'s general guidance for anything not covered.
   - `stub`: very thin source file (currently only `kraken`); treat as a last resort, prefer another style in the same category if one fits.
6. Apply the style as guidance for layout, color, typography, spacing, interaction feel, and component chrome. Before writing any Chinese copy or carrying over the style's font-size/letter-spacing numbers, read `frontend-design-craft`'s `references/style-translation.md` — Chinese typography rules always override the style file's Latin-script tracking and type scale.
7. Preserve existing product constraints, data density, accessibility, and framework conventions.
8. For existing apps, evolve the UI without breaking established flows unless the user explicitly asks for a redesign. Note that 71 of the 72 styles were captured from public marketing pages (`surface: marketing` in `STYLE_INDEX.md`), not from a logged-in app UI — treat their information-density conventions as a starting point for an app surface, not a direct template; `frontend-design-craft`'s `references/refactor-playbook.md` covers that gap.

## Default Style Mapping

- Developer tool, AI agent console, automation panel: `voltagent`, `cursor`, `warp`, `linear.app`, `raycast`.
- SaaS dashboard, task/project management, admin console: `linear.app`, `stripe`, `vercel`, `posthog`, `supabase`. These are themselves marketing-page captures (see `STYLE_INDEX.md`'s 取材 column) — treat the chosen palette/type/component chrome as the starting point and still work out real dashboard density yourself.
- Consumer/mobile-like polished product: `apple`, `airbnb`, `spotify`, `pinterest`, `notion`.
- Pet health app, compact wellness dashboard, personal-baseline monitoring: `petpace-app` (local research addition; functional app guidance, not a marketing landing page — `surface: app` in its frontmatter).
- Crypto/Web3/exchange/finance: `coinbase`, `binance`, `kraken` (thin source, `status: stub`, use only if nothing else fits), `revolut`, `wise`.
- AI lab/model/product page: `x.ai`, `mistral.ai`, `cohere`, `together.ai`, `runwayml`, `replicate`.
- Docs/developer portal: `mintlify`, `vercel`, `stripe`, `supabase`, `hashicorp`.
- Luxury/automotive/brand-heavy landing page: `bugatti`, `ferrari`, `lamborghini`, `bmw`, `tesla`, `nike`.

If several styles fit, choose the one that improves the specific screen most, not the flashiest one.

### Calibration Loop (Keep the Mapping Fresh)

`Default Style Mapping` is an initial baseline, not a fixed rule. When `frontend-design-craft` logs deliveries via `../frontend-design-craft/scripts/log-style-decision.mjs append` to a `.jsonl` log, run `node ../frontend-design-craft/scripts/log-style-decision.mjs summary --log <path>` every 5–10 deliveries:
- Act on `PROMOTE` / `DEMOTE` signals (`keptRate >= 0.75` vs `overrideOrSwapRate >= 0.60`) to re-order each row above.
- Act on `CODIFY_DEFAULT` signals to turn recurring human-confirmation items into explicit defaults in `references/style-selection.md`.

## Rules

- Do not blindly apply `voltagent` everywhere.
- Do not import a `DESIGN.md` into the target project unless the user asks; reading from the bundled library is enough.
- Do not copy large chunks of design text into the final answer.
- Do not override a project-level `DESIGN.md`; if it exists, treat it as the local routing note and then read the selected bundled style.
- Avoid generic AI UI defaults. Use the selected style's concrete tokens and component habits.
- `petpace-app` bundles UI, interaction, evidence and image references inside that style folder; read them only when selected.
- For projects that require a specific file encoding, follow the project's local instruction.

## Quick Commands

List available styles with their category, mode, surface, accent and fit notes from the skill root:

```powershell
Get-Content -Raw -Encoding UTF8 -LiteralPath '.\STYLE_INDEX.md'
```

Read one style from the skill root:

```powershell
Get-Content -Raw -Encoding UTF8 -LiteralPath '.\design-md\linear.app\DESIGN.md'
```

Rebuild `STYLE_INDEX.md` after editing a `DESIGN.md`'s frontmatter (`category`/`density`/`accent`/`status`/`missing_sections`), or after adding a new style:

```powershell
node ..\..\tools\build-style-index.mjs --root .
```

Verify post-install layout, frontmatter, `STYLE_INDEX.md`, and sibling paths (works from repo root or with `--skills-dir <agent-skills-dir>`):

```powershell
node ..\..\tools\check-install.mjs
```
