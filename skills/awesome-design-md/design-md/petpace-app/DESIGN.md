---
version: alpha
name: PetPace App — compact pet health UI
description: |
  Read [UI guidance](references/petpace-app.md) for layout, [interaction guidance](references/petpace-motion.md) for transitions, and [evidence](references/petpace-evidence.md) for provenance. Relevant images are linked from the UI guide. This style is self-contained.
surface: app
mode: light
fonts:
  proprietary: false
status: custom_app_spec
note: |
  Legacy document: colors and typography are documented in prose below, not in a
  colors:/typography: frontmatter block. Read the body before using this style.
category: "宠物健康应用（功能界面，非营销页）"
density: 低
accent: "#17142B"
---

# PetPace App — compact pet health UI

Read [UI guidance](references/petpace-app.md) for layout, [interaction guidance](references/petpace-motion.md) for transitions, and [evidence](references/petpace-evidence.md) for provenance. Relevant images are linked from the UI guide. This style is self-contained.

## Fit and priorities

Use for a pet health homepage, monitoring overview, care log, or compact wellness dashboard. Preserve the product's existing tasks, brand constraints, and supported data. A user-selected PetPace direction takes precedence over a generic dark SaaS theme.

Establish polish through stable alignment, restrained surfaces, readable values, and clear state changes. Keep one primary health summary, a visible next action, and compact secondary information. Do not shrink all text or enlarge a marketing Hero to create visual distinction.

## Information architecture

- Compact identity strip: pet, profile switch, device state, latest valid sync, notification entry.
- Primary zone: current health summary, short explanation, and relevant metrics. Urgent tasks may move ahead of the summary according to actual priority.
- Adjacent or following zone: care tasks and actionable alerts; completed and pending items are clearly distinct.
- Details: selected metric, time range, comparator, chart, statistics, then explanation. Desktop side panel and mobile detail navigation are options, not mandatory patterns.
- Secondary entries: family activity, camera events, handoff and nutrition according to use frequency. Commerce does not displace health and care actions.

For a wide app, a 7/12 health and 5/12 tasks split is a starting point. Reorder on mobile around the most frequent task; retain complete functions and accessible entries. Avoid making every module an equal-weight card or nesting multiple framed cards.

## Palette and typography

Use these starting colors when the project has no established palette; otherwise transfer the hierarchy to its existing brand.

| Role | Value |
| --- | --- |
| Background / quiet surface | `#FFFFFF` / `#F5F4FA` |
| Lavender surface | `#EEEBFB` |
| Primary / secondary text | `#17142B` / `#55526A` |
| Action / deep action | `#5A4FCF` / `#3F35A8` |
| Normal graphic / text | `#62CF43` / `#237A12` |
| Changed graphic / text | `#F7867F` / `#B8372F` |
| Learning segment | `#E3E2EA` plus an explicit label |

Use bright status colors for graphics, deeper colors for text, and check contrast in actual combinations. Status must also have a word/icon. Purple indicates action or selection, not health severity.

Suggested app scales: body 14–16px, supporting text 12–13px, key values 28–36px; spacing 4/8/12/16/24/32px, with tighter grouping inside a task and larger separation between tasks. Start with 16–20px container radii and 8–12px control radii. Reserve shadows for elevated elements and overlays. Adjust these dimensions to actual content and density.

Use the project's readable sans-serif stack. For Chinese, evaluate real Chinese labels and line wrapping rather than copying English tracking or the introduction page's display serif. Prefer tabular numerals for changing metric values.

## Components and data meaning

- **Metric row:** stable order of name, value/unit, change, comparison status. Normal rows can be quiet; abnormal rows gain a label and a restrained outline.
- **Double ring, when supported:** outer comparison against a defined peer group, inner comparison against the pet's own baseline. It is categorical comparison, not a completion gauge. Do not force 11 metrics or invent peer data to match the reference.
- **Selection:** a shared metric ID links ring, text options, summary and detail. Provide a readable list alternative to thin SVG targets and preserve selection on scroll.
- **AI card:** brief conclusion first, detail on request; loading, success, insufficient data and failure remain in one predictable area. Completion follows the actual request, not a timer.
- **Trend:** visible range, units, comparator and legend; missing values remain missing. Today's actual series ends at the latest observation; a full-day usual pattern is separately labeled.
- **Readiness:** distinguish learning, no data, stale data, offline device and health changes. Do not copy PetPace's milestone dates, score meanings, thresholds or feature claims.

Generate labels and explanations from the same series mapping.

## Interaction and transition recommendations

Use these app transition starting points:

| Change | Suggested behavior |
| --- | --- |
| Select a metric | Immediate feedback, 120–160ms highlight; no entry delay |
| Switch a tab | 160–220ms indicator, interruptible; update data and label coherently |
| Replace a summary | 180–240ms fade, optional 4–8px movement; do not animate through invented readings |
| Expand details | 200–260ms, robust to dynamic content, preserving focus and scroll |
| Open details/panel | 200–280ms with 12–16px light movement if suitable for the platform |
| Receive analysis | 180–240ms in-place fade after a real result; explicit failure/retry |

Reuse the existing motion system. `cubic-bezier(.2,.8,.2,1)` is a reasonable light entry curve; use scoped transitions. Rapid input must cancel or supersede prior transitions and stale requests.

The source website uses longer staggered ring entrances, scroll-driven reveals, horizontal showcase stages and six-second automatic demo tabs. Keep these in explanatory presentations. Daily app views remain stable and user-controlled. Reduced-motion mode keeps final content and state feedback while removing spatial motion, automatic cycling and decorative loops in both CSS and JS.

## Review

Open the actual desktop and mobile implementation. Check hierarchy, units, comparison labels, real task completion, selected-state persistence, keyboard/touch access, loading/error/stale states, and reduced motion. Use the bundled interaction guide for detailed state checks.
