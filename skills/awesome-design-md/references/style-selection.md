# Style Selection Notes

Use this only when the project context does not clearly imply a style. See `STYLE_INDEX.md` for the full table (category, light/dark, source surface, density, accent, font, fit notes) before picking from the lists below.

## Strong Defaults

- Technical dark console: `voltagent`
- Dense productivity dashboard: `linear.app`
- Pet health or compact monitoring app: `petpace-app`; prioritize daily tasks, status, and drill-down rather than a marketing Hero.
- Command palette / launcher: `raycast`
- Code editor or AI coding surface: `cursor`
- Terminal / dev infra: `warp`
- Clean SaaS landing or docs: `vercel`
- Payments / B2B finance: `stripe`
- Crypto exchange / market UI: `coinbase` or `binance`
- Minimal AI lab product: `x.ai`
- Knowledge base / workspace: `notion`

## A marketing-page style is not an app-surface template

`STYLE_INDEX.md`'s 取材 (source surface) column reads `营销页` (marketing page) for 71 of the 72 styles — including `linear.app`, `stripe`, `vercel`, `supabase` and the other "SaaS dashboard" defaults above. Each of those `DESIGN.md` files captured a public marketing/docs page, not the vendor's own logged-in product UI; several (`cursor`, `expo`, `ibm`, `raycast`, `revolut`, `stripe`) say so explicitly in their own text.

So "dense productivity dashboard → `linear.app`" means: borrow `linear.app`'s color roles, type scale, component chrome and restraint — not its actual page layout, which is a marketing canvas with generous whitespace, not a real dashboard's row/column density. When the task is an actual app surface (real tables, real task lists, real logged-in state):

- Only carry over colour/typography/materials, not composition: pull the `colors`/`typography`/`rounded` tokens and the "accent only on action" discipline, and rebuild layout density from `frontend-design-craft`'s own app-surface guidance (`references/design-foundations.md`'s 工作台/功能界面 column, `references/data-display.md` for tables and charts).
- Don't assume the `DESIGN.md`'s "Responsive Behavior" or "Components" section documents how a data-dense table or form should behave; it was written against a marketing page's components (hero, pricing table, feature grid), which rarely include a real data grid.
- If the user specifically wants the marketing-canvas feel (a product's public landing page, not its app), the style's own layout guidance applies directly — the caveat above is only about app surfaces.

`petpace-app` is the one exception: `surface: app` in its frontmatter, written specifically as functional app guidance, not sourced from a marketing page.

## Avoid

- Do not pick luxury car styles for dense dashboards unless the user asks for a brand-heavy landing page.
- Do not pick consumer lifestyle styles for internal automation tools unless the task is explicitly a public marketing surface.
- Do not pick dark-only styles for accessibility-sensitive forms without checking contrast and focus states.
- Do not pick `kraken` (`status: stub` in `STYLE_INDEX.md`, 4.5 KB source) when another style in the same category (`coinbase`, `binance`, `revolut`, `wise`) fits — it only has a thin description to go on.

## Calibrating Defaults Over Time

`Strong Defaults` and `SKILL.md`'s `Default Style Mapping` should evolve from machine-readable usage logs rather than hand-written guesses. Pair them with `../frontend-design-craft/scripts/log-style-decision.mjs`:

- Every 5–10 deliveries, run `node ../frontend-design-craft/scripts/log-style-decision.mjs summary --log <path>` to aggregate `keptRate`, `overrideOrSwapRate`, and recurring `confirmations`.
- Follow emitted `PROMOTE` / `DEMOTE` signals to reorder defaults, and `CODIFY_DEFAULT` signals to document recurring human-confirmation answers here so future runs stop re-asking them.
