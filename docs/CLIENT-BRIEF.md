# Token log surface

## Scope

One native DSH panel, using the Host's React runtime and theme tokens. No independent server, additional chart library, copied branding, or simulated production data.

## Layout

1. Header card with a time-range selector, live connection state, refresh, export, and management actions.
2. Four KPI cards for reported totals, model calls, cache hit rate, and output usage.
3. Model-consumption and Token-breakdown cards, hidden when the selected range contains no requests.
4. View tabs and a filter workspace with clearable applied conditions.
5. An eight-column request table with right-aligned numbers and bounded pagination. Model and session summaries support drill-down.

Request details and storage management use panel-local slide-over drawers. Container queries reflow controls; only the data table scrolls horizontally.

## Interaction and accessibility

Use native buttons and labeled inputs. Move focus into a drawer and restore it after releasing the background's `inert` state. Keep focus cycling local to the plugin panel, respect composed input and handled Escape events, and preserve DSH's global overlay hierarchy. Honor reduced-motion preferences.

## Data presentation

Distinguish reported, unverified, and missing usage. Never infer provider bills, missing totals, root-session ownership, or separately unreported reasoning counts. Exports use applied filters across all pages; cleanup requires a reviewed scope and a second confirmation.

## Verification boundary

Source checks and pure-function tests are not browser rendering or screenshot evidence. Actual light/dark, narrow-screen, screen-reader, and download behavior require separate browser verification.
