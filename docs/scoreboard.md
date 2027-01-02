# Scoreboard

Hill = feature parity × speed × ease of use. Measured with `npm run measure` (builds, serves `dist/` with `vite preview`, drives headless Chromium with Playwright, runs Lighthouse). `node scripts/measure.mjs --url=<url>` measures a deployed site instead. Output lands in `measurements/latest.json`.

Method, frozen at baseline:
- Parity: (✅ + ½·🟡) / rows of `docs/feature-map.md`, `Ours` column.
- Lighthouse: performance category, default mobile simulated throttling, median of 3 runs. TTI is the `interactive` audit.
- Input-to-preview: edit drawer width (fill + Tab), time from the edit until the preview's piece list changes in the DOM (MutationObserver, `performance.now`), median of N=15, alternating 18 and 26 in.
- Core tasks: scripted steps (fills, clicks) and wall time from a fresh page with cleared storage, median of N=15.
  1. Layout: enter width and height, pick a printer, wait for baseplates.
  2. Adjust grid: same as input-to-preview.
  3. Export: passes only if an export/download control exists.
  4. Share: click "Copy share link", read the clipboard, check it holds `share=`.
  5. Labels: scroll to the Bin labels section, confirm one label card per bin (spacers excluded), click "Print labels", confirm the print dialog/preview shows the label-only sheet.

## 2026-10-22, PR #145 (accessibility completion, F46)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`).

| Metric | Branch | Trunk (same box/day) |
| --- | --- | --- |
| Parity | 34.0% (15 ✅ + 4 🟡 / 50) | 33.0% |
| Lighthouse perf | 89 | 89 |
| TTI | 2986 ms | 3088 ms |
| Input-to-preview (median) | 41.8 ms | 41.0 ms |
| Layout task | 4 steps, 431 ms | 4 steps, 434 ms |
| Adjust-grid task | 1 edit, 41.8 ms | 1 edit, 41.0 ms |
| Export task | not supported | not supported |
| Share task | 1 click, 81 ms | 1 click, 75 ms |

Verdict: no regression — branch matches trunk on every speed metric (Lighthouse identical at 89; TTI, layout, adjust-grid, and share deltas all within run noise; the diff touches disclosure wrappers, dialog focus handling, and static content, not the drawer-width-edit → preview path). Parity +1.0pp (F46 🟡→✅); Job 7 accessibility completed with a published statement plus the accumulated a11y fixes (tour focus trap, visible-step renumbering, auto-expand of collapsed sections, explicit focus-visible rings, screen-reader label-sheet summary, selected-piece styling, heading outline fix). Bundle delta: index chunk 172,873 → 176,926 B (+2.3%).

## 2026-10-21, PR #144 (mobile-UX second slice, F45)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`).

| Metric | Branch | Trunk (same box/day) |
| --- | --- | --- |
| Parity | 33.0% (14 ✅ + 5 🟡 / 50) | 32.0% |
| Lighthouse perf | 58 | 57 |
| TTI | 5986 ms | 6267 ms |
| Input-to-preview (median) | 113.5 ms | 123.1 ms |
| Layout task | 4 steps, 798 ms | 4 steps, 912 ms |
| Adjust-grid task | 1 edit, 113.5 ms | 1 edit, 123.1 ms |
| Export task | not supported | not supported |
| Share task | 1 click, 232 ms | 1 click, 232 ms |

Verdict: no regression — branch is at or above trunk on every speed metric (both runs show the same box-level slowness vs the 2026-10-20 baselines; the deltas sit on code paths this diff does not touch — drawer-width edit to preview piece list is unchanged code, the new work is a disclosure wrapper plus a sticky bar). Parity +1.0pp (F45 🟡→✅); Job 7 mobile pass completed with collapsible input sections, a sticky results bar, and 44px inputs on small screens. Bundle delta: index chunk 171,226 → 172,873 B (+1.0%).

## 2026-10-19, PR #142 (per-bin bin contents, F10 slice)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`). The first branch run executed while the trunk worktree's `npm ci` + build was still compiling and showed inflated interaction numbers; it was discarded as contaminated and the branch re-run clean on a quiet box.

| Metric | Branch (clean re-run) | Trunk (same box/day) |
| --- | --- | --- |
| Parity | 31.0% (12 ✅ + 7 🟡 / 50) | 30.0% |
| Lighthouse perf | 68 | 60 |
| TTI | 3984 ms | 5586 ms |
| Layout task | 4 steps, 589 ms | 4 steps, 490 ms |
| Adjust-grid task | 1 edit, 66.7 ms | 1 edit, 45.5 ms |
| Export task | not supported | not supported |
| Share task | 1 click, 105 ms | 1 click, 83 ms |
| Labels task | per-bin overrides print on the matching card, group fallback elsewhere | group contents only |

Verdict: no credible regression. Lighthouse/TTI favor the branch; the interaction deltas (+21 ms adjust-grid, +99 ms layout, +22 ms share) sit on code paths this diff does not touch (drawer-width edit → preview piece list, share-link copy) and match the box's observed run-to-run noise (trunk alone swung 41.2 → 63.5 ms on input-to-preview across same-day runs this week). Parity +1.0pp (F10 🟡→✅). Bundle delta: index chunk 166,161 → 167,058 B (+0.5%).

## 2026-10-20, PR #143 (guided first-run tour, F43 slice)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`).

| Metric | Branch | Trunk (same box/day) |
| --- | --- | --- |
| Parity | 32.0% (13 ✅ + 6 🟡 / 50) | 31.0% |
| Lighthouse perf | 89 | 75 |
| TTI | 3087 ms | 3562 ms |
| Input-to-preview (median) | 49.8 ms | 59.8 ms |
| Layout task | 4 steps, 488 ms | 4 steps, 522 ms |
| Adjust-grid task | 1 edit, 49.8 ms | 1 edit, 59.8 ms |
| Export task | not supported | not supported |
| Share task | 1 click, 75 ms | 1 click, 110 ms |

Verdict: no regression — branch is at or above trunk on every speed metric (the deltas sit on code paths this diff barely touches; the tour renders only on demand). Parity +1.0pp (F43 🟡→✅); Job 6 onboarding extended with a 5-step guided tour. Bundle delta: index chunk 167,058 → 171,136 B (+2.4%).

## Baseline, 2026-10-14, main at a486b37

Local build on the box, three full runs; values are identical or within the spread shown.

| Metric | Local preview | Live gridfinitylayout.com |
| --- | --- | --- |
| Parity | 33.3% (11 ✅ + 2 🟡 / 36) | same |
| Lighthouse perf | 93 | 95 |
| TTI | 2557–2562 ms | 2319 ms |
| Input-to-preview (median) | 23–32 ms | 25 ms |
| Layout task | 4 steps, 330–335 ms | 4 steps, 338 ms |
| Adjust-grid task | 1 edit, 23–32 ms | 1 edit, 25 ms |
| Export task | not supported | not supported |
| Share task | 1 click, 46–49 ms | 1 click, 68 ms |

Noise: input-to-preview varies about ±5 ms between runs, so a change must beat that to count. Biggest speed lever seen in the build: the 634 KB `math-vendor` (mathjs) chunk.

## 2026-10-25, PR #150 (test fit first switch, F32)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`).

| Metric | Branch | Trunk (same box/day) |
| --- | --- | --- |
| Parity | 44.0% (20 ✅ + 4 🟡 / 50) | 43.0% |
| Lighthouse perf | 77 | 74 |
| TTI | 3508 ms | 3541 ms |
| Input-to-preview (median) | 44.8 ms | 39.7 ms |
| Layout task | 4 steps, 489 ms | 4 steps, 693 ms |
| Export task | supported | supported |
| Share task | 1 click, 83 ms | 1 click, 82 ms |

Verdict: no regression — branch is at or above trunk on every speed metric except input-to-preview (+5.1 ms), which sits inside the ±5 ms run noise and on a code path this diff does not touch (drawer-width edit → preview piece list is unchanged code; the new work is a switch plus one `planPlates` call over two parts). The first branch run (Lighthouse 59, TTI 5537 ms) executed while the trunk worktree's `npm ci` + build and the full test suite were still running on the same box; it was discarded as contaminated per the 2026-10-19 precedent and re-run clean on a quiet box. Parity +1.0pp (F32 ❌→🟡); Job 3 gains a test-fit workflow: a Test fit plate (1 × 1 baseplate + edge spacer) prints first, counts include it, choice persists. Bundle delta: index chunk 226,579 → 227,799 B (+0.5%).

## 2026-10-26, PR #154 (one-click test-piece download, F32)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`).

| Metric | Branch | Trunk (same box/day) |
| --- | --- | --- |
| Parity | 45.0% (21 ✅ + 3 🟡 / 50) | 44.0% |
| Lighthouse perf | 71 | 74 |
| TTI | 3732 ms | 3546 ms |
| Input-to-preview (median) | 49.5 ms | 41.4 ms |
| Layout task | 4 steps, 565 ms | 4 steps, 535 ms |
| Export task | supported | supported |
| Share task | 1 click, 102 ms | 1 click, 86 ms |

Verdict: no credible regression. Every metric overlaps across three same-day pairs: a reversed-order re-run gave Lighthouse 69 vs 68, TTI 3885 vs 3951 ms, layout 551 vs 552 ms, share 85 vs 94 ms; an `--n=30 --lh=1` pair gave input-to-preview 34.5 vs 33.2 ms, layout 481.5 vs 493.5 ms, share 81 vs 84 ms — the n=15 input-to-preview gap (+8.1 ms) did not reproduce at n=30 (+1.3 ms). The diff touches no measured code path (drawer-width edit → preview piece list is unchanged; the new work is one extra persisted settings key, a prop pass-through, and export code behind a lazy `import()` that only runs on download). Parity +1.0pp (F32 🟡→✅); Job 3 completes the test-fit workflow: with the switch on, the Download files zip includes the test pieces as their own STLs plus a first 3MF plate (`3mf/plate-0-test-fit.3mf`), counts merging into the layout's STLs when the part already exists. Bundle delta: index chunk 227,799 → 228,122 B (+0.1%).

## 2026-10-27, PR #155 (rough print estimates, F31)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, plus a reversed-order `--n=30 --lh=1` pair to check an outlier).

| Metric | Branch | Trunk (same box/day) |
| --- | --- | --- |
| Parity | 47.0% (22 ✅ + 3 🟡 / 50) | 45.0% |
| Lighthouse perf | 67 | 68 |
| TTI | 3990 ms | 3907 ms |
| Input-to-preview (median) | 111.4 ms | 39.0 ms |
| Layout task | 4 steps, 535 ms | 4 steps, 502 ms |
| Export task | supported | supported |
| Share task | 1 click, 97 ms | 1 click, 87 ms |

Verdict: no credible regression. The n=15 input-to-preview gap (+72.4 ms) did not reproduce in the reversed-order `--n=30 --lh=1` pair (36.4 vs 35.3 ms, +1.1 ms), and layout (475 vs 476.5 ms) and share (83 vs 79.5 ms) are identical there; Lighthouse (71 vs 77 at lh=1) and TTI (3628 vs 3553 ms) overlap the bands seen all week. The diff touches no measured code path (drawer-width edit → preview piece list is unchanged code; the new work is one `useMemo` over the already-grouped print parts — analytic volumes from the part geometry — plus one text line in the Print plan card). Parity +2.0pp (F31 ❌→✅); Job 3 gains rough print estimates on the Print plan card: ~time · ~grams PLA · ~$cost from the analytic volumes of the generated parts (default 15×12in layout: ~4 h 2 min · ~144 g PLA · ~$2.88), with the fixed assumptions (PLA 1.24 g/cm³, $20/kg, ~8 mm³/s) stated on the card. Bundle delta: index chunk 228,122 → 231,700 B (+1.6%); the lazy export chunk decreased (21.89 → 21.44 kB) because the profile constants moved into a light shared module while the mesh builders stay lazy.

## 2026-10-28, PR #156 (configurable estimate settings, F31 follow-up)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, plus a reversed-order `--n=30 --lh=1` pair and a second `--n=15 --lh=3` pair to check a load-metric gap).

| Metric | Branch | Trunk (same box/day) |
| --- | --- | --- |
| Parity | 47.0% (22 ✅ + 3 🟡 / 50) | 47.0% |
| Lighthouse perf | 68 | 73 |
| TTI | 3933 ms | 3665 ms |
| Input-to-preview (median) | 36.7 ms | 43.1 ms |
| Layout task | 4 steps, 553 ms | 4 steps, 536 ms |
| Export task | supported | supported |
| Share task | 1 click, 85 ms | 1 click, 82 ms |

Verdict: no credible regression. The first pair's load-metric gap (Lighthouse −5, TTI +268 ms) reproduced in the reversed-order `--n=30 --lh=1` pair (71 vs 77, 3732 vs 3499 ms) but FLIPPED in the second `--n=15 --lh=3` pair (72 vs 67, 3743 vs 3972 ms) — the sign flip is the signature of box noise, not a branch cost; trunk alone swung Lighthouse 73 → 77 → 67 and TTI 3665 → 3499 → 3972 ms across its three runs, and branch medians sit inside those bands (Lighthouse 71 vs 73, TTI 3743 vs 3665 ms). Interaction metrics overlap in every pair (layout, input-to-preview, and share all at or faster than trunk in at least one pair). The diff touches no measured code path (drawer-width edit → preview piece list is unchanged code; the new work is one persisted settings key, a popover that renders only when opened, and an `estimatePrint` call that now takes the settings). Parity unchanged (F31 stays ✅; the settings complete the feature); Job 3 gains estimates that match the user's filament: material (PLA/PETG/ABS), price ($/kg), and print speed (mm³/s) configurable on the Print plan card, persisted as `gridfinity_estimateSettings`. Bundle delta: index chunk 231,700 → 235,321 B (+1.6%); the lazy export chunk is unchanged (21,444 B).

## 2026-10-29, PR #157 (label tabs on bins, F34)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, plus a reversed-order second pair to check a load-metric gap).

| Metric | Branch | Trunk (same box/day) |
| --- | --- | --- |
| Parity | 49.0% (23 ✅ + 3 🟡 / 50) | 47.0% |
| Lighthouse perf | 71 / 74 | 78 / 76 |
| TTI | 3766 / 3630 ms | 3519 / 3612 ms |
| Input-to-preview (median) | 40.5 / 43.1 ms | 45.4 / 42.0 ms |
| Layout task | 4 steps, 482 / 531 ms | 4 steps, 492 / 486 ms |
| Export task | supported | supported |
| Share task | 1 click, 78 / 89 ms | 1 click, 87 / 88 ms |

Verdict: no credible regression. The first pair's load-metric gap (Lighthouse −7, TTI +247 ms) did not reproduce in the reversed-order pair (Lighthouse −2, TTI +18 ms) — the sign and magnitude collapsed, and trunk alone swung Lighthouse 78 → 76 and TTI 3519 → 3612 ms across its two runs. Interaction metrics overlap in both pairs (layout branch 482 → 531 ms vs trunk 492 → 486 ms; adjust-grid and share within a few ms throughout). The diff touches no measured code path (drawer-width edit → preview piece list is unchanged code; the new work is one switch, one persisted settings key, and export code behind a lazy `import()` that only runs on download). Parity +2.0pp (F34 ❌→✅); Job 4 gains a place for labels on the bins themselves: a Bin options switch adds a raised tab above the stacking lip to every generated bin STL (12 mm above the lip, 1.2 mm thick, up to 36 mm wide), persisted as `gridfinity_labelTabs` and local-only. Bundle delta: index chunk 235,321 → 236,207 B (+0.4%); the lazy export chunk 21,444 → 22,147 B (+3.3%) for the tab-box mesh code.

## 2026-10-30, PR #159 (dividers in bins, F18)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, plus a reversed-order second pair to check interaction-metric gaps).

| Metric | Branch | Trunk (same box/day) |
| --- | --- | --- |
| Parity | 50.0% (23 ✅ + 4 🟡 / 50) | 49.0% |
| Lighthouse perf | 73 / 71 | 72 / 65 |
| TTI | 3630 / 3772 ms | 3696 / 4127 ms |
| Input-to-preview (median) | 62.5 / 43.7 ms | 38.4 / 47.2 ms |
| Layout task | 4 steps, 562 / 515 ms | 4 steps, 558 / 509 ms |
| Export task | supported | supported |
| Share task | 1 click, 113 / 93 ms | 1 click, 91 / 90 ms |

Verdict: no credible regression. The first pair's interaction gaps (input-to-preview +24.1 ms, share +22 ms, both trunk-favoring) did not reproduce in the reversed-order pair (input-to-preview branch faster by 3.5 ms, share gap collapsed to +3 ms); trunk alone swung input-to-preview 38.4 -> 47.2 ms and branch 62.5 -> 43.7 ms. Layout within-pair gaps are +4/+6 ms noise, and both sides ran faster in pair 2. Load metrics favor the branch in both pairs, and trunk alone swung Lighthouse 72 -> 65 and TTI 3696 -> 4127 ms across pairs — wider than any branch-trunk gap. The diff touches no measured code path (drawer-width edit -> preview piece list is unchanged code; the new work is one switch, one persisted settings key, and export code behind a lazy `import()` that only runs on download). Parity +1.0pp (F18 ❌→🟡); Job 2 gains compartments: a Bin options switch adds one center divider down the middle of each bin's long side to every generated bin STL (1.2 mm thick, from the bin floor up to the top of the bin units, below the stacking lip so bins still stack), persisted as `gridfinity_dividers` and local-only; configurable divider counts and positions remain open. Bundle delta: index chunk 236,207 → 237,001 B (+0.3%); the lazy export chunk 22,147 → 22,830 B (+3.1%) for the divider-box mesh code.

## 2026-10-31, PR #160 (lids for bins, F16)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, plus a reversed-order second pair to check the first pair's load gap).

| Metric | Branch | Trunk (same box/day) |
| --- | --- | --- |
| Parity | 51.0% (23 ✅ + 5 🟡 / 50) | 50.0% |
| Lighthouse perf | 68 / 77 | 77 / 72 |
| TTI | 3958 / 3479 ms | 3514 / 3724 ms |
| Input-to-preview (median) | 41.9 / 32.7 ms | 40.2 / 186.5 ms |
| Layout task | 4 steps, 490 / 503 ms | 4 steps, 496 / 795 ms |
| Export task | supported | supported |
| Share task | 1 click, 83 / 79 ms | 1 click, 117 / 73 ms |

Verdict: no credible regression. Pair 1's load gap (Lighthouse -9, TTI +444 ms, both trunk-favoring) did not reproduce in the reversed-order pair (branch leads Lighthouse +5, TTI -245 ms); trunk alone swung Lighthouse 77 -> 72 and TTI 3514 -> 3724 ms, branch Lighthouse 68 -> 77 and TTI 3958 -> 3479 ms, and the load gaps reverse between pairs. Pair 2's trunk interaction numbers (input-to-preview 186.5 ms, layout 795 ms) are outliers against all three other runs (input-to-preview 32.7–41.9 ms, layout 490–503 ms) and that run overlapped the reviewer's concurrent test run; even taken at face value they favor the branch, so they cannot hide a branch regression. The diff touches no measured code path (drawer-width edit -> preview piece list is unchanged code; the new work is one switch, one persisted settings key, and export code behind a lazy `import()` that only runs on download). Parity +1.0pp (F16 ❌→🟡); Job 2 gains lids: a Bin options switch adds a flat 3 mm cover lid per placed bin as its own STL in the Download files zip (one per distinct bin footprint, shared across heights, counted in the Print plan card and estimates, with its own 3MF lid plates), persisted as `gridfinity_lids` and local-only; snap lip, hinge, and handle remain open. Bundle delta: index chunk 237,001 → 237,798 B (+0.3%); the lazy export chunk 22,830 → 23,535 B (+3.1%) for the lid mesh and lid plate planning.

## 2026-11-01, PR #161 (SVG plan export, F33)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, plus a reversed-order second pair to check the first pair's load gap).

| Metric | Branch | Trunk (same box/day) |
| --- | --- | --- |
| Parity | 52.0% (23 ✅ + 6 🟡 / 50) | 51.0% |
| Lighthouse perf | 75 / 79 | 78 / 76 |
| TTI | 3564 / 3421 ms | 3446 / 3552 ms |
| Input-to-preview (median) | 43.6 / 36.9 ms | 48.6 / 30.5 ms |
| Layout task | 4 steps, 480 / 500 ms | 4 steps, 503 / 499 ms |
| Export task | supported | supported |
| Share task | 1 click, 77 / 82 ms | 1 click, 75 / 73 ms |

Verdict: no credible regression. Pair 1's load gap (Lighthouse -3, TTI +118 ms, both trunk-favoring) reversed in pair 2 (branch leads Lighthouse +3, TTI -131 ms); within-side swings (trunk Lighthouse 78 -> 76, TTI 3446 -> 3552 ms; branch Lighthouse 75 -> 79, TTI 3564 -> 3421 ms) exceed every branch-trunk gap, and interaction metrics overlap across all four runs (input-to-preview 30.5-48.6 ms, layout 480-503 ms, share 73-82 ms). The diff touches no measured code path (drawer-width edit -> preview piece list is unchanged code; the new work is a pure function in the lazy export chunk that only runs on download, plus a title and screen-reader string change). Parity +1.0pp (F33 ❌→🟡); Job 3 gains an SVG plan: the Download files zip gains layout.svg, a real-scale millimetre top-view plan of the drawer (drawer outline, baseplate, spacer, and half-size rects, placed-bin rects with labels), documented in the zip README; DXF remains open. Bundle delta: index chunk 237,798 -> 237,857 B (+0.02%); the lazy export chunk 23,535 -> 25,153 B (+6.9%) for the SVG generator.

## 2026-11-02, PR #164 (DXF plan export, F33)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, plus a reversed-order second pair).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 54.0% (25 ✅ + 4 🟡 / 50) | 53.0% |
| Lighthouse perf | 73 / 76 | 70 / 75 |
| TTI | 3650 / 3443 ms | 3759 / 3610 ms |
| Input-to-preview (median) | 31.4 / 37.1 ms | 39.3 / 39.2 ms |
| Layout task | 4 steps, 479 / 507 ms | 4 steps, 480 / 497 ms |
| Export task | supported | supported |
| Share task | 1 click, 76 / 78 ms | 1 click, 80 / 75 ms |

Verdict: no credible regression. The branch leads Lighthouse, TTI, and input-to-preview in both pairs; the pair-2 layout (+10 ms) and share (+3 ms) trunk-favoring gaps sit inside the four-run bands (layout 479-507 ms, share 75-80 ms) and reverse pair 1. The diff touches no measured code path (drawer-width edit -> preview piece list is unchanged code; the new work is a pure function pair in the lazy export chunk that only runs on download, plus a title and screen-reader string change). Parity +1.0pp (F33 🟡→✅); Job 3 completes the vector plan: the Download files zip gains layout.dxf alongside layout.svg, a millimetre ASCII DXF with LWPOLYLINE rects on DRAWER/BASEPLATE/SPACER/HALF/BIN layers and TEXT labels, CAD Y-up, built from the same plan geometry as the SVG generator. Bundle delta: index chunk 237,857 -> 237,869 B (+0.01%); the lazy export chunk 25,153 -> 27,462 B (+9.2%) for the DXF generator and the shared plan module.

## 2026-11-03, PR #165 (saved layouts, F41)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, plus a reversed-order second pair).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 54.0% (25 ✅ + 4 🟡 / 50) | 53.0% |
| Lighthouse perf | 74 / 75 | 76 / 73 |
| TTI | 3608 / 3464 ms | 3560 / 3644 ms |
| Input-to-preview (median) | 33.7 / 51.5 ms | 32.4 / 33.7 ms |
| Layout task | 4 steps, 481 / 493 ms | 4 steps, 487 / 479 ms |
| Export task | supported | supported |
| Share task | 1 click, 64 / 81 ms | 1 click, 78 / 77 ms |

Verdict: no credible regression. Load metrics flip between pairs (pair 1 trunk-favoring Lighthouse -2, TTI +48 ms; pair 2 branch-favoring Lighthouse +2, TTI -180 ms), the sign flip being the signature of box noise rather than a branch cost. Interaction metrics overlap except pair 2's branch input-to-preview (51.5 ms), an outlier against the other three runs (32.4-33.7 ms) that did not reproduce in pair 1 (+1.3 ms); the pair-2 layout (+14 ms) and share (+4 ms) trunk-favoring gaps reverse pair 1 (-6 ms, -14 ms). The diff touches no measured code path (drawer-width edit -> preview piece list is unchanged code; the new work is a settings card plus localStorage snapshot code that runs on save and load, and a mount-time parse of an empty saved list in the harness, which runs with cleared storage). Parity +1.0pp (F41 🟡→✅); Job 5 gains named saved layouts: a Saved layouts section in the calculator saves the current layout under a name, loads it back, and deletes it, with the snapshot covering drawer, printer, grid options, bins with labels, print-plan switches, and estimate settings, saved on this device only and not in share links. Bundle delta: index chunk 237,869 -> 243,213 B (+2.2%); the lazy export chunk is unchanged (27,462 B).

## 2026-11-04, PR #166 (divider counts, F18)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, plus a reversed-order second pair).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 54.0% (25 ✅ + 4 🟡 / 50) | 54.0% |
| Lighthouse perf | 75 / 70 | 73 / 75 |
| TTI | 3600 / 3844 ms | 3584 / 3547 ms |
| Input-to-preview (median) | 55.9 / 32.6 ms | 34.5 / 36.3 ms |
| Layout task | 4 steps, 495 / 497 ms | 4 steps, 502 / 489 ms |
| Export task | supported | supported |
| Share task | 1 click, 76 / 79 ms | 1 click, 71 / 81 ms |

Verdict: no credible regression. Load metrics flip between pairs (pair 1 branch-favoring Lighthouse +2, TTI +16 ms; pair 2 trunk-favoring Lighthouse -5, TTI +297 ms), the sign flip being the signature of box noise rather than a branch cost; the four-run TTI band is 3547–3844 ms. Pair 1's branch input-to-preview (55.9 ms) is an outlier against the other three runs (32.6–36.3 ms) and did not reproduce in pair 2 (branch faster by 3.7 ms); layout and share gaps reverse between pairs. The diff touches no measured code path (drawer-width edit -> preview piece list is unchanged code; the new work is a Bin options stepper plus a settings/snapshot count that runs on change and load, and mesh/volume code behind the lazy export chunk that only runs on download). Parity unchanged at 54.0% (F18 stays 🟡); Job 2 gains configurable divider counts: Bin options now offers 0–3 evenly spaced dividers per bin instead of an on/off switch, with estimates, the print plan, and the download README following the count and legacy on/off storage and saved layouts migrating to 1/0. Bundle delta: index chunk 243,213 -> 243,960 B (+0.3%); the lazy export chunk 27,462 -> 27,602 B (+0.5%) for the multi-divider mesh loop and the count-aware README line.

## 2026-11-09, PR #176 (screw holes in bins, F17)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, plus a reversed-order second pair).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 60.0% (29 ✅ + 2 🟡 / 50) | 59.0% |
| Lighthouse perf | 76 / 79 | 69 / 74 |
| TTI | 3532 / 3420 ms | 3849 / 3616 ms |
| Input-to-preview (median) | 37.1 / 34.2 ms | 47.4 / 30.3 ms |
| Layout task | 4 steps, 498 / 473 ms | 4 steps, 497 / 484 ms |
| Export task | supported | supported |
| Share task | 1 click, 79 / 75 ms | 1 click, 74 / 79 ms |

Verdict: no credible regression. Branch leads on load in both pairs (Lighthouse +7 / +5, TTI −317 / −196 ms), but the diff touches no measured code path (drawer-width edit → preview piece list is unchanged code; the new work is a Bin options switch plus mesh/volume code behind the lazy export chunk that only runs on download), so the load lead is box noise in the branch's favor, not a branch speedup; input-to-preview flips sign between pairs (pair 1 branch-favoring by 10.3 ms, pair 2 trunk-favoring by 3.9 ms) across a 30.3–47.4 ms four-run band, and layout (473–498 ms) and share (74–79 ms) overlap across all four runs. Parity +1.0pp (F17 🟡→✅); Job 2 gains a bin option: a "Screw holes in bins" switch adds one Ø3.2 mm hole through the floor under each corner cell of every printed bin, for an M3 screw — with magnet holes on, the hole passes through the magnet pocket floor, so each corner holds either a magnet or a screw; the print plan, estimates, STL stems, and download README follow it, and saved layouts carry it. Bundle delta: index chunk 250,473 → 251,360 B (+0.35%) for the switch and settings plumbing; the lazy export chunk 29,636 → 32,081 B (+8.3%) for the screw-hole mesh (floor-cut triangulation and volume) and the README line.

## 2026-11-12, PR #177 (3D preview dark-mode lighting fix)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, plus a reversed-order second pair).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 60.0% (29 ✅ + 2 🟡 / 50) | 60.0% |
| Lighthouse perf | 76 / 78 | 78 / 76 |
| TTI | 3572 / 3439 ms | 3458 / 3517 ms |
| Input-to-preview (median) | 59.3 / 42.1 ms | 35 / 39.1 ms |
| Layout task | 4 steps, 489 / 483 ms | 4 steps, 496 / 460 ms |
| Export task | supported | supported |
| Share task | 1 click, 74 / 74 ms | 1 click, 76 / 77 ms |

Verdict: no credible regression — Lighthouse flips sign between pairs (76/78 vs 78/76), TTI overlaps (3439–3572 ms), and input-to-preview narrows from a 24.3 ms gap to within 3 ms across a 35–59.3 ms four-run band; layout and share overlap across all four runs. The diff touches no measured code path (the drawer-width edit → preview piece list is unchanged code; the new work is color math and lights behind the lazy 3D chunk, which only loads when the 3D view opens). Parity unchanged at 60.0%: a bug fix, not a feature. The 3D preview in dark mode rendered nearly black — it read the flat-UI dark theme tokens (plate 25.5%, bin 38% lightness) as Lambert material albedo, so the lit geometry had almost nothing to reflect. The scene now lifts dark-mode surface colors to a readable lightness in Oklab space (boxes 0.62, floor 0.30, hues preserved, selection color untouched), runs a stronger lighting rig in dark mode only (ambient 1.0, key 1.0, plus a hemisphere light and an opposite-side fill), and re-reads the theme live when the OS color scheme flips; light mode is pixel-identical (same rig, same colors). Bundle delta: index chunk unchanged at 251,360 B; the lazy 3D chunk 910,394 → 912,737 B (+0.26%) for the color conversion and the theme listener.

## 2026-11-13, PR #179 (scoop in bins, F19)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, plus a reversed-order second pair).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 63.0% (31 ✅ + 1 🟡 / 50) | 60.0% |
| Lighthouse perf | 74 / 78 | 68 / 73 |
| TTI | 3624 / 3489 ms | 3932 / 3719 ms |
| Input-to-preview (median) | 36 / 35.2 ms | 46.6 / 33.5 ms |
| Layout task | 4 steps, 489 / 509 ms | 4 steps, 499 / 480 ms |
| Export task | supported | supported |
| Share task | 1 click, 75 / 77 ms | 1 click, 75 / 72 ms |

Verdict: no credible regression. Branch leads on load in both pairs (Lighthouse +6 / +5, TTI −308 / −230 ms), but the diff touches no measured code path (the new work is a Bin options switch plus mesh/volume code behind the lazy export chunk that only runs on download; the drawer-width edit → preview piece list is unchanged code), so the load lead is box noise in the branch's favor, not a branch speedup; input-to-preview flips sign between pairs (pair 1 branch-favoring by 10.6 ms, pair 2 trunk-favoring by 1.7 ms) across a 33.5–46.6 ms four-run band, and layout (480–509 ms) and share (72–77 ms) overlap across all four runs. Parity +3.0pp (F19 ❌→✅ and F15 🟡→✅); the new work is a "Scoop in bins" switch: the front wall of every printed bin dips to half its height over the middle half of the front, with vertical step sides, and the stacking lip is cut flat at the dip height — the mesh, estimates, print plan, STL stems, and download README follow it, saved-layout snapshots carry it, and it conflicts with label tabs (same front edge), so the two switches disable each other with a reason. Bundle delta: index chunk 251,360 → 252,897 B (+0.61%) for the switch and settings plumbing; the lazy export chunk 32,081 → 35,971 B (+12.1%) for the scoop mesh (step-face triangulation and the profile split at the dip height) and the README line.

## 2026-11-14, PR #181 (example layouts gallery, F44)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, plus a reversed-order second pair). Both pairs below ran on the final head; three earlier pairs on the pre-fix head are covered in the verdict.

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 65.0% (32 ✅ + 1 🟡 / 50) | 63.0% |
| Lighthouse perf | 77 / 75 | 76 / 76 |
| TTI | 3497 / 3575 ms | 3518 / 3618 ms |
| Input-to-preview (median) | 32.5 / 36.4 ms | 32.2 / 28.2 ms |
| Layout task | 4 steps, 481 / 496 ms | 4 steps, 467 / 470 ms |
| Export task | supported | supported |
| Share task | 1 click, 80 / 72 ms | 1 click, 78 / 79 ms |

Verdict: no credible regression. Lighthouse (75–77 vs 76), TTI (3497–3575 vs 3518–3618 ms), input-to-preview (32.5–36.4 vs 28.2–32.2 ms), and share (72–80 vs 78–79 ms) all overlap across the four runs. The layout task runs +14/+26 ms (+3.0%/+5.5%) over trunk in both pairs on the final head. Three earlier pairs on the pre-fix head showed the same offset (+25–37 ms), which pointed at the gallery re-rendering its plan previews on every keystroke; wrapping the preview in React.memo narrowed it, and the residual is a fresh-load cost (the static section plus the 8 KB chunk), not the edit→preview path — input-to-preview shows no consistent offset in any of the five pairs, and the layout bands across all five pairs overlap (branch 481–531 ms, trunk 467–499 ms). Parity +2.0pp (F44 ❌→✅); the new work is an "Example layouts" section in the calculator with four named example drawers — kitchen utensils, screws & fasteners, desk tools, craft & sewing — each with a plan preview, drawer size, and bin count, and one click loads the drawer dims and placed bins with contents and labels through the saved-layout snapshot restore. Every example uses a real, sourced drawer size (IKEA ALEX interior measured by theworkspacehero; Husky 52-in 18-drawer chest drawers per the Home Depot listing), shown on the card with its source; examples are local-only, not in share links. Bundle delta: index chunk 257,015 → 264,994 B (+3.1%) for the gallery section, the example data, and the analytics source; the lazy export chunk is unchanged at 35,976 B.

## 2026-11-15, PR #182 (drawer presets, F12)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, plus a reversed-order second pair and a confirmatory third pair for the input-to-preview reading).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 67.0% (33 ✅ + 1 🟡 / 50) | 65.0% |
| Lighthouse perf | 68 / 74 | 73 / 67 |
| TTI | 3953 / 3604 ms | 3663 / 4004 ms |
| Input-to-preview (median) | 34.9 / 61.4 ms | 34.7 / 44.2 ms |
| Layout task | 4 steps, 534 / 510 ms | 4 steps, 505 / 511 ms |
| Export task | supported | supported |
| Share task | 1 click, 75 / 77 ms | 1 click, 75 / 80 ms |

Verdict: no credible regression. Load metrics flip sign between pairs (Lighthouse 68/74 vs 73/67; TTI 3953/3604 vs 3663/4004 ms), so the pair-1 branch load lag is box noise, not a branch slowdown. Layout (505–534 ms) and share (75–80 ms) overlap across all four runs. Input-to-preview reads 34.9 vs 34.7 ms in pair 1 and 61.4 vs 44.2 ms in pair 2; the pair-2 branch reading did not reproduce in a third confirmatory pair (branch 33.0 vs trunk 48.4 ms), and trunk alone spans 34.7–48.4 ms across the three pairs, so the 61.4 ms is an outlier on a noisy metric, not a branch effect — the diff adds a select to the Drawer card and the layout task, which exercises the same edit path, shows no offset in any pair. Parity +2.0pp (F12 ❌→✅); the new work is a "Drawer preset" picker beside the width/depth inputs with four named drawers — IKEA ALEX drawer unit 11.5 × 20.6 in, Husky 52-in chest full-length drawer 47.6 × 15.8 in, right-hand drawer 13.9 × 15.7 in, and left-hand large drawer 31.6 × 15.8 in — reusing only the drawer sizes already sourced and verified for the F44 examples; picking one fills the dims, editing either field flips the picker back to Custom size, and the choice itself is not persisted or shared (the dims travel as plain dims). The example projects now read their drawer sizes from the same preset list, so there is one source of truth for sourced sizes. The perf harness (`scripts/measure.mjs`) and the production smoke script (`scripts/smoke.mjs`, run by `prod-smoke.yml`) now target the printer picker by its accessible name and scope its options to the listbox: the new preset `<select>` is also a combobox with options, and both scripts previously clicked the first combobox on the page. Bundle delta: index chunk 264,994 → 266,689 B (+0.64%) for the picker, the preset data, and the harness locator fixes; the lazy export chunk is unchanged at 35,976 B.

## 2026-11-16, PR #184 (stack identical bins, F30)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, plus a reversed-order second pair and a confirmatory third pair for the load reading).

| Metric | Branch (pair 1 / pair 2 / pair 3) | Trunk (pair 1 / pair 2 / pair 3) |
| --- | --- | --- |
| Parity | 68.0% (34 ✅ + 0 🟡 / 50) | 67.0% |
| Lighthouse perf | 73 / 71 / 71 | 78 / 76 / 68 |
| TTI | 3647 / 3732 / 3792 ms | 3486 / 3501 / 3892 ms |
| Input-to-preview (median) | 34.4 / 34.8 / 31.1 ms | 32.7 / 36.8 / 31.0 ms |
| Layout task | 4 steps, 492 / 529 / 515 ms | 4 steps, 499 / 527 / 531 ms |
| Export task | supported | supported |
| Share task | 1 click, 76 / 74 / 86 ms | 1 click, 81 / 73 / 81 ms |

Verdict: no credible regression. The pair 1–2 load gap (Lighthouse −5 in both pairs, TTI +161/+231 ms) reversed in the third pair (branch leads Lighthouse +3, TTI −100 ms), and the box itself slowed for both sides in pair 3 (trunk TTI 3892 ms vs 3486 ms in pair 1), so the early gap is box noise, not a branch effect — the diff adds one switch and settings plumbing to the index chunk and the stacking path sits behind the lazy export chunk, which only runs on download. Interaction metrics overlap across all six runs (input-to-preview 31.0–36.8 ms, layout 492–531 ms, share 73–86 ms). Parity +1.0pp (F30 🟡→✅); the new work is a "Stack identical bins" switch on the Print plan card — identical bins stack in Z, nested on the stacking lip with a 0.4 mm separation gap, up to the printer's Z height, so the same parts print in fewer print jobs; persisted as `gridfinity_stackBins`, local-only, carried in saved-layout snapshots; label tabs disable stacking in both directions, since another bin cannot stack on top of a tabbed bin; the download README documents the stacking and the gap. The stack gap is verified geometrically in tests (the upper bin's foot clears the lower bin's lip inner wall by at least 0.25 mm everywhere in the overlap at the stack pitch), not by a live print. Also folded in: `findDrawerPreset` now matches with `unitMath.approxEqual`, so mm-mode typed dims (292.1 mm → 11.5 in exactly, via `unitMath.convert`) find the preset instead of showing "Custom size". Ease evidence (stacked layout: 4 identical 2×1 6u bins × 10 drawers = 40 bins, Bambu Lab A1): the download zip goes from 8 print jobs to 5 (the bin plate prints once instead of 4 times, stacked 5 high); same parts, same STL files. Bundle delta: index chunk 266,689 → 268,670 B (+0.74%) for the switch, settings, and snapshot plumbing; the lazy export chunk 35,976 → 36,418 B (+1.2%) for the stacking planner and Z transforms.

Fix round, same PR (2026-11-16): Lane B found the app crashes to the error boundary when the IKEA ALEX preset's own displayed dims (292.1 × 523.2 mm) are typed with bins placed — `planPlates` threw "spacer:252x19.2 and bin:42:42x42x3 are closer than 3 mm". Root cause is a pre-existing trunk bug, not the approxEqual fold-in (trunk build crashes identically on the same steps): the mm→inch→mm round-trip leaves the drawer remainder strip at 19.1999999999999 mm instead of 19.2, and after `center()` shifts the plate the exactly-3 mm gap between that strip and the next bin reads one ulp short, so the exact `<=` check in `findPlateProblems` rejects a placement the packer itself produced. Fix: `findPlateProblems` now forgives a 1e-9 mm (sub-nanometre) shortfall, `PLATE_GAP_EPSILON_MM`, in the gap check — a real shortfall (the existing 1 mm test case still reports) still throws, and the "21 of 42 bins need attention" state after the resize is legitimate (bins that no longer fit are flagged off-grid, not planned). The approxEqual fold-in is kept: the preset matches in mm mode (picker shows "IKEA ALEX" for 292.1 × 523.2 mm, no crash, verified in headless Chromium against the local build). Two regression tests in `src/utils/printPlan.test.ts` fail without the fix and pass with it. Confirmatory perf pair 4 (same box, back-to-back): branch LH 73 / TTI 3639 ms / input-to-preview 56.3 ms / layout 528 ms / share 78 ms vs trunk LH 75 / TTI 3598 ms / 55.7 ms / 530 ms / 74 ms — no credible regression (both sides' input-to-preview is elevated vs pairs 1–3, box warmth; the branch–trunk gap is 0.6 ms). Bundle after the fix round: index chunk 268,742 B (+72 B vs the pre-fix head), export chunk unchanged at 36,418 B.

## 2026-12-01, PR #198 (laser-cut bins, F23)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 84.0% (42 ✅ + 0 🟡 / 50) | 82.0% |
| Lighthouse perf | 73 / 71 | 74 / 71 |
| TTI | 3696 / 3816 ms | 3682 / 3755 ms |
| Input-to-preview (median) | 37.0 / 43.6 ms | 41.7 / 39.1 ms |
| Layout task | 4 steps, 535 / 546 ms | 4 steps, 519 / 511 ms |
| Export task | supported | supported |
| Share task | 1 click, 77 / 78 ms | 1 click, 84 / 75 ms |

Verdict: no credible regression past noise. Load metrics overlap (Lighthouse within 1 point in pair 1 and level in pair 2; TTI gaps of 14 and 61 ms sit inside the branch's own 120 ms pair-to-pair swing). Interaction metrics flip or overlap (input-to-preview branch-favoring in pair 1, trunk-favoring in pair 2; layout within 35 ms; share within 7 ms). Parity +2.0pp (F23 ❌→✅); a Laser-cut bins switch in Bin options adds finger-jointed flat panels (floor plus four walls per distinct bin size, true millimetre scale for 2-6 mm sheet) as `laser/laser-cut-bins.dxf` and `.svg` in the Download files zip, assembled into plain bins with no stacking lip or baseplate foot; persisted as `gridfinity_laserCut` and `gridfinity_laserThickness`, local-only, carried in saved-layout snapshots with legacy defaults off/3, excluded from share links. Bundle delta: index chunk 297,722 → 305,644 B (+2.7%).

## 2026-12-06, SEO basics (robots/sitemap, social cards, structured data)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 89.0% (44 ✅ + 1 🟡 / 50) | 89.0% |
| Lighthouse perf | 68 / 74 | 69 / 70 |
| TTI | 3925 / 3651 ms | 3844 / 3833 ms |
| Input-to-preview (median) | 45.2 / 47.3 ms | 47.8 / 38.6 ms |
| Layout task | 4 steps, 544 / 538 ms | 4 steps, 545 / 545 ms |
| Export task | supported | supported |
| Share task | 1 click, 79 / 79 ms | 1 click, 77 / 74 ms |

Verdict: no credible regression past noise. Load metrics flip sign between pairs (Lighthouse −1 in pair 1 and +4 in pair 2; TTI +81 and −182 ms), input-to-preview flips (−2.6 and +8.7 ms), layout is level within 7 ms, and share favors trunk by 2 and 5 ms — the diff adds static metadata plus a below-the-fold FAQ section and does not touch the drawer-edit, layout, or share paths. Parity unchanged at 89.0% on both sides; SEO basics shipped: robots.txt now points at the canonical https://gridfinitylayout.com/sitemap.xml (the old gridfinity-space-optimizer.com sitemap URL is gone), a one-URL sitemap.xml lists only https://gridfinitylayout.com/, Open Graph and Twitter cards carry an absolute 1200×630 og-image.png, and WebApplication plus FAQPage JSON-LD mirror a visible FAQ in the About section; the build-generated service worker precaches /sitemap.xml and /og-image.png, verified in dist alongside the metadata and parseable JSON-LD. Static-byte delta: +36,573 B (og-image.png 36,410 B + sitemap.xml 172 B − robots.txt 9 B). Bundle delta: index chunk 320,838 → 321,921 B (+0.34%).

## 2026-12-05, PR #202 (stacked bins, F9)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 89.0% (44 ✅ + 1 🟡 / 50) | 88.0% |
| Lighthouse perf | 70 / 73 | 74 / 72 |
| TTI | 3733 / 3679 ms | 3699 / 3799 ms |
| Input-to-preview (median) | 45.1 / 41.2 ms | 41.8 / 55.4 ms |
| Layout task | 4 steps, 538 / 566 ms | 4 steps, 526 / 527 ms |
| Export task | supported | supported |
| Share task | 1 click, 78 / 77 ms | 1 click, 75 / 82 ms |

Verdict: no credible regression past noise. Load metrics flip sign between pairs (Lighthouse −4 in pair 1 and +1 in pair 2; TTI +34 and −120 ms), and the interaction metrics do the same (input-to-preview +3.3 and −14.2 ms; share +3 and −5 ms); layout favors trunk by 12 and 39 ms on the drawer-dims-to-baseplates path this diff does not touch — the stacked stepper renders only with a bin selected, and grouping adds one constant-time stacked check per placed bin. Parity +1.0pp (F9 ❌→🟡); a placed bin can carry one same-footprint plain bin stacked on its lip with its own height (2–20u) and contents, counted in the print plan, estimates, parts list, labels, and 3D view, with one lid per stack; stacking is disabled under label tabs and scoop, persists per bin (`stackedHeight`/`stackedLabel`, local-only, carried in saved-layout snapshots and layout JSON, excluded from share links), and free layer-2 placement plus 3+ layers remain open. Bundle delta: index chunk 317,633 → 320,111 B (+0.78%); export chunk 52,732 → 53,029 B (+0.56%).

## 2026-12-04, PR #201 (foam pocket depths, F13)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 88.0% (44 ✅ + 0 🟡 / 50) | 87.0% |
| Lighthouse perf | 73 / 73 | 73 / 70 |
| TTI | 3687 / 3744 ms | 3673 / 3879 ms |
| Input-to-preview (median) | 49.1 / 34.0 ms | 38.7 / 52.0 ms |
| Layout task | 4 steps, 549 / 544 ms | 4 steps, 509 / 515 ms |
| Export task | supported | supported |
| Share task | 1 click, 77 / 73 ms | 1 click, 78 / 81 ms |

Verdict: no credible regression past noise. Load metrics favor the branch or sit level (Lighthouse level in pair 1 and +3 in pair 2; TTI gaps of +14 and −135 ms flip sign). Interaction metrics are mixed (input-to-preview +10.4 ms in pair 1 and −18.0 ms in pair 2; share favors the branch in both pairs; layout favors trunk by 40 and 29 ms on the drawer-dims-to-baseplates path this diff does not touch — the new stepper renders only with a bin selected and the foam sheet on). Parity +1.0pp (F13 🟡→✅); each bin's foam pocket depth defaults to its total height rounded to 5 mm and can be edited per bin in 5 mm steps (5–150 mm) in the piece details while the foam sheet is on, with a sheet-relative hint (partial cut, through one sheet, or glued layers); the foam DXF writes sorted `POCKET_<depth>MM` layers and the SVG groups pockets by depth with a visible depth line, and the README foam section explains the depth layers; printed mesh, estimates, print plan, and STL/3MF stems are unchanged, and depths persist per bin (`foamPocketDepthMm`, local-only, carried in saved-layout snapshots and layout JSON, excluded from share links). Bundle delta: index chunk 315,814 → 317,633 B (+0.58%); export chunk 52,514 → 52,732 B (+0.42%).

## 2026-12-03, PR #200 (foam insert sheet, F13)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 87.0% (43 ✅ + 1 🟡 / 50) | 86.0% |
| Lighthouse perf | 74 / 74 | 74 / 73 |
| TTI | 3644 / 3680 ms | 3719 / 3685 ms |
| Input-to-preview (median) | 34.8 / 44.7 ms | 33.6 / 36.2 ms |
| Layout task | 4 steps, 515 / 523 ms | 4 steps, 514 / 512 ms |
| Export task | supported | supported |
| Share task | 1 click, 78 / 77 ms | 1 click, 79 / 71 ms |

Verdict: no credible regression past noise. Load metrics favor the branch or sit level (Lighthouse level in pair 1 and +1 in pair 2; TTI gaps of −75 and −5 ms both favor the branch). Interaction metrics are small and mixed (input-to-preview +1.2 and +8.5 ms sits inside the branch's own 9.9 ms pair-to-pair swing; layout within 11 ms; share flips sign). Parity +1.0pp (F13 ❌→🟡); a Foam insert sheet switch in Bin options adds `foam/foam-insert.dxf` and `.svg` to the Download files zip at true millimetre scale — drawer outline including corner cutouts, one closed pocket per placed bin inset 2 mm inside its footprint with the bin contents as a text label, obstacles as keep-outs — sized by a 10–50 mm foam-thickness stepper, with a README foam section on pocket depth and gluing layers; persisted as `gridfinity_foamSheet` and `gridfinity_foamThickness`, local-only, carried in saved-layout snapshots with legacy defaults off/25, excluded from share links; the row stays partial with no foam-specific layout editor or per-pocket depth editing. Bundle delta: index chunk 310,050 → 315,814 B (+1.86%); export chunk 51,502 → 52,514 B (+1.97%).

## 2026-12-02, PR #199 (specialty holders, F24)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 86.0% (43 ✅ + 0 🟡 / 50) | 84.0% |
| Lighthouse perf | 77 / 72 | 76 / 73 |
| TTI | 3645 / 3757 ms | 3592 / 3691 ms |
| Input-to-preview (median) | 34.3 / 36.1 ms | 38.1 / 40.7 ms |
| Layout task | 4 steps, 529 / 535 ms | 4 steps, 516 / 494 ms |
| Export task | supported | supported |
| Share task | 1 click, 79 / 79 ms | 1 click, 80 / 75 ms |

Verdict: no credible regression past noise. Load metrics are close (Lighthouse within 1 point in both pairs and flipping sign; TTI gaps of 53 and 66 ms sit inside the branch's 112 ms pair-to-pair swing). Interaction metrics are mixed but small (input-to-preview favors the branch in both pairs; layout favors trunk by 13 and 41 ms; share within 4 ms). Parity +2.0pp (F24 ❌→✅); each placed bin can carry a specialty holder preset — pocket grids for AA, AAA, 18650, 21700, ¼ in bits, and pens, plus SD, microSD, card, CR2032, and USB slots — printed as 1.2 mm interior walls that replace dividers for that bin and are disabled under vase mode; the holder is stored on the bin, carried by snapshots and layout files, and excluded from share links. Bundle delta: index chunk 305,644 → 310,046 B (+1.44%); export chunk 50,335 → 51,502 B (+2.32%).

## 2026-11-30, PR #197 (drawer corner cutouts, F8)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 82.0% (41 ✅ + 0 🟡 / 50) | 81.0% |
| Lighthouse perf | 66 / 76 | 74 / 70 |
| TTI | 4118 / 3636 ms | 3708 / 3888 ms |
| Input-to-preview (median) | 34.4 / 53.3 ms | 38.5 / 38.3 ms |
| Layout task | 4 steps, 549 / 569 ms | 4 steps, 540 / 527 ms |
| Export task | supported | supported |
| Share task | 1 click, 75 / 79 ms | 1 click, 82 / 77 ms |

Verdict: no credible regression past noise. Load metrics flip across pairs (Lighthouse trunk-favoring in pair 1, branch-favoring in pair 2; TTI likewise) and both pair gaps sit inside the branch's own pair-to-pair swings (10 Lighthouse points, 482 ms TTI). Interaction metrics overlap or flip (input-to-preview and share change sign between pairs; layout within 42 ms). Parity +1.0pp (F8 🟡→✅); the Drawer card gains a Corner cutouts section adding up to 4 cutouts, one per corner, by width and depth in the active unit — cutout edges trim baseplate, half-size, and spacer rects at millimetre precision (whole cells the cut touches are removed, the partial-cell remainder prints as a spacer strip, spacerless edge extensions clip at the cut), bins cannot occupy cut cells, and the notched drawer outline renders in the 2D preview, the 3D view, and the SVG/DXF plans; persisted as `gridfinity_cornerCutouts`, local-only, carried in saved-layout snapshots with legacy default none and hostile-import clamping, excluded from share links. Bundle delta: index chunk 287,375 → 297,722 B (+3.6%).

## 2026-11-29, PR #194 (offline / PWA, F47)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed; re-measured after the review fix round moved registration to idle time and made the precache build-generated).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 81.0% (40 ✅ + 1 🟡 / 50) | 79.0% |
| Lighthouse perf | 76 / 71 | 77 / 73 |
| TTI | 3631 / 3831 ms | 3630 / 3672 ms |
| Input-to-preview (median) | 35.4 / 52.5 ms | 51.8 / 44 ms |
| Layout task | 4 steps, 495 / 528 ms | 4 steps, 501 / 526 ms |
| Export task | supported | supported |
| Share task | 1 click, 79 / 80 ms | 1 click, 79 / 74 ms |

Verdict: no credible regression past noise. Load metrics are level in pair 1 (Lighthouse 76 vs 77, TTI 3631 vs 3630 ms) and the pair-2 gap (71 vs 73, TTI +159 ms) sits inside the branch's own 200 ms pair-to-pair TTI swing — the consistent load gap from the pre-fix measurement is gone now that registration is idle-deferred after load. Interaction metrics overlap or flip across pairs (input-to-preview branch-favoring in pair 1, trunk-favoring in pair 2; layout level; share within 6 ms). Parity +2.0pp (F47 ❌→✅); the planner is now an installable PWA — web app manifest with 192/512/maskable icons plus a build-generated service worker that precaches every built asset (app shell, hashed JS/CSS, lazy export and 3D chunks, fonts, manifest, icons) under a build-derived cache name, with network-first navigations so deploys land immediately and the full planner works offline after first load. Bundle delta: index chunk 286,968 → 287,375 B (+0.14%); PWA static assets (manifest, generated service worker, icons) total ~16 KB.

## 2026-11-28, PR #193 (STEP export, F26)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed, plus a third pair to check the load-metric gap).

| Metric | Branch (pair 1 / pair 2 / pair 3) | Trunk (pair 1 / pair 2 / pair 3) |
| --- | --- | --- |
| Parity | 79.0% (39 ✅ + 1 🟡 / 50) | 77.0% |
| Lighthouse perf | 74 / 72 / 69 | 80 / 78 / 74 |
| TTI | 3652 / 3881 / 3808 ms | 3511 / 3576 / 3717 ms |
| Input-to-preview (median) | 36.5 / 38.2 / 34.3 ms | 43.2 / 34.4 / 69.6 ms |
| Layout task | 4 steps, 577 / 533 / 520 ms | 4 steps, 495 / 518 / 605 ms |
| Export task | supported | supported |
| Share task | 1 click, 79 / 76 / 78 ms | 1 click, 75 / 71 / 84 ms |

Verdict: no credible regression past noise. Load metrics favor trunk in all three pairs (Lighthouse −5 to −6, TTI +91 to +305 ms), but both sides drift down together across the session (trunk 80 → 78 → 74, branch 74 → 72 → 69) and the served load code is identical — the index chunk is byte-identical modulo chunk-hash names and the CSS is byte-identical — so the gap is box noise, not a branch effect; the new work sits in the lazy export chunk and only runs on download. Interaction metrics overlap or flip across pairs (input-to-preview branch-favoring in pairs 1 and 3, layout and share flipping to branch-favoring in pair 3). Parity +2.0pp (F26 ❌→✅); the Download files zip gains one .step per distinct part beside its STL, mirroring the STL name and quantity — an AP214 faceted B-rep in millimetres generated from the same closed meshes, one planar face per triangle over deduped vertices and edges, structurally validated (closed shell, edge-loop chaining, positive signed volume); no CAD-kernel validation claimed; faceted, not parametric, and the README says so. Bundle delta: index chunk unchanged at 286,968 B; the lazy export chunk 43,980 → 48,170 B (+9.5%) for the STEP writer; the lazy ThreeDPreview chunk unchanged at 913,126 B.

## 2026-11-27, PR #192 (layout JSON import/export, F40)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed, plus a third pair to check an input-to-preview outlier).

| Metric | Branch (pair 1 / pair 2 / pair 3) | Trunk (pair 1 / pair 2 / pair 3) |
| --- | --- | --- |
| Parity | 77.0% (38 ✅ + 1 🟡 / 50) | 75.0% |
| Lighthouse perf | 74 / 79 / 74 | 74 / 72 / 77 |
| TTI | 3725 / 3527 / 3729 ms | 3748 / 3719 / 3581 ms |
| Input-to-preview (median) | 39.1 / 48.0 / 36.8 ms | 38.8 / 32.7 / 43.2 ms |
| Layout task | 4 steps, 505 / 496 / 504 ms | 4 steps, 506 / 502 / 504 ms |
| Export task | supported | supported |
| Share task | 1 click, 76 / 76 / 75 ms | 1 click, 78 / 77 / 76 ms |

Verdict: no credible regression past noise. Load metrics overlap (Lighthouse 74–79 vs 72–77, TTI 3527–3729 vs 3581–3748 ms), and layout/share are level or branch-favoring in every pair. Input-to-preview pair 2 read 48.0 vs 32.7 ms, but the branch itself swung 39.1 → 48.0 → 36.8 ms across pairs while trunk swung 38.8 → 32.7 → 43.2 ms, and pair 3 reversed the gap (36.8 vs 43.2 ms); the drawer-width-edit → preview path is untouched by this diff — the new work is a download button and file input in the collapsed Saved layouts card plus JSON serialize/parse on click — so the pair-2 gap is box noise, not a branch effect. Parity +2.0pp (F40 ❌→✅); the new work is layout JSON import/export in Saved layouts — Download layout JSON saves the current layout as a versioned .json file with a slugified filename, and Import layout file loads one back through the saved-layout snapshot, sanitized on import (legacy defaults, tampered bins/obstacles cleaned, scoop+vase resolves to scoop), upserting it into the saved list; files over 1 MB are rejected before reading and a bad file leaves the layout and saved list untouched; no new localStorage key and no share-format change; CSV and STL import remain open. Bundle delta: index chunk 284,506 → 286,968 B (+0.87%) for the layout-file utils, Saved layouts controls, and the import-sanitization bounds added in the review fix round; the lazy export and ThreeDPreview chunks unchanged.

## 2026-11-26, PR #191 (spacerless fitting, F21)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 75.0% (37 ✅ + 1 🟡 / 50) | 73.0% |
| Lighthouse perf | 72 / 77 | 73 / 81 |
| TTI | 3762 / 3629 ms | 3798 / 3490 ms |
| Input-to-preview (median) | 37.3 / 42.6 ms | 37.9 / 52.9 ms |
| Layout task | 4 steps, 524 / 495 ms | 4 steps, 542 / 537 ms |
| Export task | supported | supported |
| Share task | 1 click, 73 / 75 ms | 1 click, 76 / 76 ms |

Verdict: no credible regression past noise. Load metrics overlap (Lighthouse 72–77 vs 73–81, TTI 3629–3762 vs 3490–3798 ms; trunk itself swung 8 Lighthouse points between pairs), and interaction metrics favor the branch in both pairs (input-to-preview 37.3–42.6 vs 37.9–52.9 ms; layout 495–524 vs 537–542 ms; share 73–75 vs 76 ms). With spacerless fitting off, the measured drawer-width-edit path is unchanged apart from the new switch; the new work is the extension math in `calculateGrids`, the extended baseplate mesh and volume, and extension-aware counts, plans, and piece details. Parity +2.0pp (F21 ❌→✅); the new work is a Spacerless fitting switch in the Grid card — right and bottom edge baseplates extend by the leftover millimetres as a solid frame-height ledge instead of printing spacers, whole-cell sockets and bin placement unchanged, edge pieces narrowed when needed so the extended footprint still fits the bed (falling back to a spacer on an axis the bed cannot reserve), half-size gap filling bypassed while on, obstacle transforms clip extensions at blocked cells, and no connector lands on an extended or obstacle-facing edge; persisted as `gridfinity_spacerless`, local-only, not in share links; saved-layout snapshots carry it. Symmetric distribution remains a follow-up. Bundle delta: index chunk 280,641 → 284,506 B (+1.38%) for the switch, settings, extension math, and preview wiring; the lazy export chunk 41,660 → 43,980 B (+5.57%) for the extended mesh, volume, and README note; the lazy ThreeDPreview chunk unchanged at 913,126 B.

## 2026-11-25, PR #190 (drawer obstacles, F8)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 73.0% (36 ✅ + 1 🟡 / 50) | 72.0% |
| Lighthouse perf | 78 / 72 | 79 / 74 |
| TTI | 3586 / 3814 ms | 3586 / 3643 ms |
| Input-to-preview (median) | 35.9 / 38.7 ms | 38.2 / 38 ms |
| Layout task | 4 steps, 549 / 532 ms | 4 steps, 541 / 539 ms |
| Export task | supported | supported |
| Share task | 1 click, 75 / 78 ms | 1 click, 69 / 80 ms |

Verdict: no credible regression past noise. Load metrics are level in pair 1 (Lighthouse 78 vs 79, TTI 3586 ms both) and trunk-favoring in pair 2 (Lighthouse 72 vs 74, TTI 3814 vs 3643 ms), but the branch itself swung 228 ms of TTI between pairs and trunk swung 5 Lighthouse points, so the pair-2 load gap sits inside box variation. Interaction metrics overlap across all four runs (input-to-preview 35.9–38.7 vs 38–38.2 ms; layout 532–549 vs 539–541 ms; share 75–78 vs 69–80 ms). With no obstacles set, the measured drawer-width-edit path returns the calculated layout unchanged; the new work is the Drawer obstacles form, the obstacle post-process when zones exist, preview/3D rendering, and plan export. Parity +1.0pp (F8 ❌→🟡); the new work is a Drawer obstacles section in the Drawer card — up to 8 rectangular keep-out zones by distance from the left and top edges plus obstacle width and depth in the active unit. Blocked cells snap outward to the 42/21 mm grid and are subtracted from baseplate, half-size, and spacer pieces with counts recomputed from the transformed layout; bins cannot be placed into blocked cells and existing overlapping bins surface through the off-grid issue UI; baseplate connectors require the centered tab span to engage the matching recess span, so no tab or recess lands on an obstacle-facing or misaligned partial seam. Zones render hatched in the 2D preview, as blocks in the 3D view, and as rects in the SVG/DXF plans; persisted as `gridfinity_obstacles`, local-only, not in share links; saved-layout snapshots carry them with a legacy empty default. Custom perimeters and cutouts remain open. Bundle delta: index chunk 273,114 → 280,641 B (+2.76%) for the obstacles form, settings, post-process, and preview wiring; the lazy export chunk 40,973 → 41,660 B (+1.68%) for plan rects and README notes; the lazy ThreeDPreview chunk 912,794 → 913,126 B (+0.04%) for obstacle blocks.

## 2026-11-24, PR #189 (baseplate connectors, F22)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 72.0% (36 ✅ + 0 🟡 / 50) | 70.0% |
| Lighthouse perf | 67 / 78 | 72 / 76 |
| TTI | 4105 / 3640 ms | 3715 / 3547 ms |
| Input-to-preview (median) | 39.2 / 37.5 ms | 34.7 / 35.6 ms |
| Layout task | 4 steps, 529 / 501 ms | 4 steps, 523 / 531 ms |
| Export task | supported | supported |
| Share task | 1 click, 70 / 77 ms | 1 click, 71 / 76 ms |

Verdict: no credible regression — the pair-1 load gap reverses in pair 2 (Lighthouse 67 → 78 branch vs 72 → 76 trunk; TTI gap 390 ms → 93 ms, inside trunk's own 168 ms swing), and layout/share overlap across all four runs (layout 501–529 vs 523–531 ms; share 70–77 vs 71–76 ms). Input-to-preview reads ~2–4 ms slower on the branch in both pairs (39.2/37.5 vs 34.7/35.6 ms), but trunk alone swung 0.9 ms between its own pairs and the drawer-width-edit → preview path is untouched by this diff — the new work is a Bin options switch plus baseplate-mesh generation that runs in the lazy export chunk on download — so the gap is box noise, not a branch effect. Parity +2.0pp (F22 ❌→✅); the new work is a "Connectors between baseplates" switch in Bin options — where the grid is split for the print bed, each split seam gets a dovetail tab on one side and a matching recess on the other, 2.5 mm tall at the base of the 5 mm frame, 2 mm deep with 0.4 mm clearance, so the printed pieces slide together and lock; mesh, estimates, print plan, STL stems, and the download README follow it; persisted as `gridfinity_connectors`, local-only; saved-layout snapshots carry it; no conflicts with bin switches. The connector mesh is verified closed in tests (nine configurations, 42 + 21 mm, 1×1 to 4×3) with mesh volume matching the analytic trapezoid-prism volume to 1e-6. Bundle delta: index chunk 270,455 → 272,648 B (+0.81%) for the switch, settings, and snapshot plumbing; the lazy export chunk 36,763 → 40,813 B (+11.0%) for the connector mesh, seam signatures, and volume.

## 2026-11-23, PR #188 (vase-mode bins, F20)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 70.0% (35 ✅ + 0 🟡 / 50) | 68.0% |
| Lighthouse perf | 73 / 75 | 76 / 73 |
| TTI | 3633 / 3562 ms | 3529 / 3665 ms |
| Input-to-preview (median) | 36.8 / 37.7 ms | 34.0 / 36.1 ms |
| Layout task | 4 steps, 517 / 505 ms | 4 steps, 519 / 511 ms |
| Export task | supported | supported |
| Share task | 1 click, 70 / 71 ms | 1 click, 75 / 78 ms |

Verdict: no credible regression — Lighthouse and TTI overlap across both pairs (branch 73/75 vs trunk 76/73; TTI 3633/3562 vs 3529/3665 ms, the pair-1 gap reversing in pair 2), and layout/share overlap too (layout 505–517 vs 511–519 ms; share 70–71 vs 75–78 ms). Input-to-preview reads ~2 ms slower on the branch in both pairs (36.8/37.7 vs 34.0/36.1 ms), but trunk alone swung 2.1 ms between its own pairs and the drawer-width-edit → preview path is untouched by this diff — the new work is a Bin options switch plus bin-mesh generation that runs in the lazy export chunk on download — so the gap is box noise, not a branch effect. Parity +2.0pp (F20 ❌→✅); the new work is a "Vase-mode bins" switch in Bin options — every placed bin prints as a single-wall spiralized bin (a 0.45 mm shell: the wall profile keeps the outer wall and stacking lip and returns inside at one extrusion width, with the floor spanning to the single wall); mesh, estimates, print plan, STL stems, and the download README follow it; persisted as `gridfinity_vaseMode`, local-only; saved-layout snapshots carry it; the switch disables dividers and label tabs with a reason, and vice versa. The single-wall geometry is verified in tests (the vase mesh volume matches the analytic thin-shell volume to 1e-6, and the floor spans to 0.45 mm inside the outer wall). Bundle delta: index chunk 268,742 → 270,193 B (+0.54%) for the switch, settings, and snapshot plumbing; the lazy export chunk 36,418 → 36,763 B (+0.95%) for the vase wall profile and volume.

## 2026-11-08, PR #173 (magnet holes in bins, F17)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, plus a reversed-order second pair).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 59.0% (28 ✅ + 3 🟡 / 50) | 58.0% |
| Lighthouse perf | 77 / 75 | 76 / 74 |
| TTI | 3496 / 3572 ms | 3640 / 3632 ms |
| Input-to-preview (median) | 35 / 34.3 ms | 39.5 / 38.2 ms |
| Layout task | 4 steps, 493 / 506 ms | 4 steps, 480 / 518 ms |
| Export task | supported | supported |
| Share task | 1 click, 75 / 75 ms | 1 click, 73 / 77 ms |

Verdict: no credible regression. Branch leads on load in both pairs (Lighthouse +1, TTI −144 / −60 ms) and on input-to-preview (35 / 34.3 vs 39.5 / 38.2 ms); layout and share overlap across all four runs (480–518 ms, 73–77 ms), with the pair-1 trunk leads on both reversing or vanishing in pair 2. The diff touches no measured code path (drawer-width edit → preview piece list is unchanged code; the new work is a Bin options switch plus mesh/volume code behind the lazy export chunk that only runs on download). Parity +1.0pp (F17 ❌→🟡); Job 2 gains a bin option: a "Magnet holes in bins" switch adds one Ø6.2 × 2 mm magnet pocket under each corner cell of every printed bin — press a 6 × 2 mm magnet into each pocket from below; the print plan, estimates, STL stems, and download README follow it, and saved layouts carry it. Bundle delta: index chunk 248,682 → 250,473 B (+0.7%) for the switch and settings plumbing; the lazy export chunk 28,796 → 29,636 B (+2.9%) for the pocket mesh and volume.

## 2026-11-07, PR #170 (3D preview, F7)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, plus a reversed-order second pair).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 58.0% (28 ✅ + 2 🟡 / 50) | 56.0% |
| Lighthouse perf | 73 / 74 | 78 / 72 |
| TTI | 3619 / 3604 ms | 3500 / 3709 ms |
| Input-to-preview (median) | 35.2 / 37 ms | 30 / 33.5 ms |
| Layout task | 4 steps, 491 / 496 ms | 4 steps, 506 / 511 ms |
| Export task | supported | supported |
| Share task | 1 click, 75 / 81 ms | 1 click, 77 / 74 ms |

Verdict: no credible regression. Pair 1's load gap (Lighthouse −5, TTI +119 ms, both trunk-favoring) reversed in pair 2 (branch leads Lighthouse +2, TTI −105 ms); trunk alone swung Lighthouse 78 → 72 and TTI 3500 → 3709 ms across its two runs, wider than any branch-trunk gap. Interaction metrics overlap across all four runs (layout 491–511 ms, adjust-grid 30.0–37.0 ms, share 74–81 ms). The diff touches no measured code path (drawer-width edit → preview piece list is unchanged code; the new work is a toolbar toggle plus a lazily-imported component that only loads when 3D is opened, and the 2D drawing renders identically until then). Parity +2.0pp (F7 ❌→✅); Job 1 gains depth: a [2D | 3D] switch in the drawing toolbar opens an interactive 3D view — instanced boxes for baseplates, half-size baseplates, spacers, and bins at their printed heights, orbit/zoom/pan, click a bin or piece to select it like the 2D view, Reset view returns to the three-quarter view; colors come from the same CSS tokens as 2D, the control hides where WebGL is unavailable, and a failed chunk load toasts and stays in 2D. Bundle delta: index chunk 246,916 → 248,682 B (+0.7%) for the toggle and wiring; the lazy export chunk is unchanged (28,801 → 28,796 B); new lazy chunk ThreeDPreview 910,389 B (235 kB gzip), loaded only when 3D opens and under the CI 1500 KB single-file limit.

## 2026-11-06, PR #169 (custom divider positions, F18)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, plus a reversed-order second pair).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 56.0% (27 ✅ + 2 🟡 / 50) | 55.0% |
| Lighthouse perf | 75 / 76 | 77 / 73 |
| TTI | 3572 / 3554 ms | 3531 / 3631 ms |
| Input-to-preview (median) | 32 / 30.2 ms | 34.6 / 35 ms |
| Layout task | 4 steps, 473 / 522 ms | 4 steps, 483 / 491 ms |
| Export task | supported | supported |
| Share task | 1 click, 68 / 74 ms | 1 click, 79 / 74 ms |

Verdict: no credible regression. Load metrics flip between pairs (pair 1 trunk-favoring Lighthouse −2, TTI +41 ms; pair 2 branch-favoring Lighthouse +3, TTI −77 ms), the sign flip being the signature of box noise rather than a branch cost. Interaction metrics overlap across all four runs (layout 473–522 ms, adjust-grid 30.2–35 ms, share 68–79 ms); the pair-2 layout gap (+31 ms trunk-favoring) reverses pair 1 (−10 ms). The diff touches no measured code path (drawer-width edit → preview piece list is unchanged code; the new work is a BinDetails disclosure plus settings plumbing, and mesh/volume code behind the lazy export chunk that only runs on download). Parity +1.0pp (F18 🟡→✅); Job 2 completes compartments: each divider's position is set per bin in the piece details panel (5% steps, 10–90% across the bin's short side from the bin's reference edge (the label-tab edge on wide bins, the left edge in the preview on tall bins)), with the mesh, print plan, STL stems, and download README following the positions; positions persist on the device and in saved layouts, local-only like the count (share links fall back to evenly spaced dividers). Bundle delta: index chunk 244,483 → 246,916 B (+1.0%); the lazy export chunk 28,358 → 28,801 B (+1.6%).

## 2026-11-05, PR #168 (lid locating lip, F16)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, plus a reversed-order second pair and an `--n=30 --lh=1` pair to check the layout gap).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 55.0% (26 ✅ + 3 🟡 / 50) | 54.0% |
| Lighthouse perf | 74 / 76 | 72 / 74 |
| TTI | 3619 / 3503 ms | 3668 / 3655 ms |
| Input-to-preview (median) | 37.4 / 53 ms | 34.4 / 33.8 ms |
| Layout task | 4 steps, 515 / 526 ms | 4 steps, 467 / 494 ms |
| Export task | supported | supported |
| Share task | 1 click, 82 / 76 ms | 1 click, 76 / 80 ms |

Verdict: no credible regression. Load metrics favor the branch in both n=15 pairs (Lighthouse +2 in each, TTI -49/-152 ms) and flip at lh=1 (branch 79 / 3455 ms vs trunk 82 / 3334 ms on a single Lighthouse run). The n=15 layout gaps (+48/+32 ms) did not reproduce at n=30 (branch 487 ms vs trunk 474.5 ms, +12.5 ms) and adjust flipped to branch-favoring there (31.7 vs 40.5 ms); the pair-2 branch input-to-preview (53 ms) is an outlier against the other five runs (31.7–40.5 ms). Share overlaps in every pair (71–82 ms). The diff touches no measured code path (drawer-width edit -> preview piece list is unchanged code; the new work is a mesh builder + volume function behind the lazy export chunk that only runs on download, plus copy). Parity +1.0pp (F16 🟡→✅); Job 2 gains lids that stay put: every lid gains a 1.2 mm rounded-rect locating lip, 2.5 mm tall, that nests inside the bin mouth with 0.2 mm clearance per side; print lip-up and flip onto the bin; hinge and handle remain open. Bundle delta: index chunk 243,960 -> 244,483 B (+0.2%); the lazy export chunk 27,602 -> 28,358 B (+2.7%) for the lip-ring mesh code.

## 2026-10-23, PR #148 (print plan card, F28)

Catch-up: main moved twice since the 2026-10-22 entry — arena PRs #146 (UI redesign + 18 bug fixes) and #147 (placed bins + STL/3MF export) merged 2026-10-22, moving the map from 34.0% to 42.0% (F6, F14, F25, F27 → ✅; F15 → 🟡; F30 stays 🟡 with plate packing; F10/F45/F46 cell updates). The scoreboard entries between 2026-10-22 and this one record only this run's slice; the map's honesty log carries the #146/#147 detail.

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`).

| Metric | Branch | Trunk (same box/day) |
| --- | --- | --- |
| Parity | 43.0% (20 ✅ + 3 🟡 / 50) | 42.0% |
| Lighthouse perf | 76 | 78 |
| TTI | 3491 ms | 3442 ms |
| Input-to-preview (median) | 36.3 ms | 36.0 ms |
| Layout task | 4 steps, 473 ms | 4 steps, 461 ms |
| Export task | supported | supported |
| Share task | 1 click, 77 ms | 1 click, 86 ms |

Verdict: no regression — every speed delta sits inside run noise (Lighthouse −2.6%, TTI +1.4%, input-to-preview +0.3 ms, layout +2.6%; share favors the branch). The diff adds one card and a pure part-grouping module; the mesh-building code stays behind its lazy `import()`. Parity +1.0pp (F28 🟡→✅); Job 3 print/export gains an in-app print plan: plate rows with per-plate part counts plus a Copy list (one line per part). Bundle delta: index chunk 221,250 → 226,570 B (+2.4%).

## 2026-10-15, PR #86 (printable bin labels + half-size results fix)

Local preview, branch vs trunk measured back-to-back on the same box. TTI/Lighthouse are noisy run-to-run here (trunk alone swung 2696–3282 ms across two same-day runs), so the gate reads the overlap, not single points.

| Metric | Branch (4 runs) | Trunk (2 runs, same box/day) |
| --- | --- | --- |
| Parity | 36.1% (12 ✅ + 2 🟡 / 36) | 33.3% |
| Lighthouse perf | 84–91 | 81–92 |
| TTI | 2920–3157 ms | 2696–3282 ms |
| Input-to-preview (median) | 38.9–47.4 ms | 40.9–42.6 ms |
| Layout task | 4 steps, 430–465 ms | 4 steps, 445–470 ms |
| Adjust-grid task | 1 edit, 38.9–47.4 ms | 1 edit, 40.9–42.6 ms |
| Export task | not supported | not supported |
| Share task | 1 click, 77–95 ms | 1 click, 71–78 ms |
| Labels task (new core task 5) | 1 click, print dialog opens label-only sheet | not supported |

Verdict: no regression past noise on any speed metric; parity +2.8pp; labels job new. Bundle delta: index chunk 157.27 → 158.91 kB (+1%).

## 2026-10-16, PR #87 (multiple bin-label styles, F27)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`).

| Metric | Branch | Trunk (same box/day) |
| --- | --- | --- |
| Parity | 38.9% (13 ✅ + 2 🟡 / 36) | 36.1% |
| Lighthouse perf | 92 | 86 |
| TTI | 2788 ms | 3050 ms |
| Input-to-preview (median) | 52.6 ms | 47.2 ms |
| Layout task | 4 steps, 454 ms | 4 steps, 523 ms |
| Adjust-grid task | 1 edit, 52.6 ms | 1 edit, 47.2 ms |
| Export task | not supported | not supported |
| Share task | 1 click, 82 ms | 1 click, 88 ms |
| Labels task | 3 styles selectable; per-style print sheet | 1 style (paper card) |

Verdict: no credible regression. TTI/Lighthouse overlap the 81–93 / 2557–3282 bands seen 2026-10-14/15; the +5.4 ms input-to-preview delta sits on a code path this diff does not touch (drawer-width edit → preview piece list is unchanged code). Parity +2.8pp; labels job extended to 3 styles. Bundle delta: index chunk 158.91 → 160.68 kB (+1.1%).

## 2026-10-16, PR #84 (feature map expanded to 35 tools as columns)

Docs-only merge: `docs/feature-map.md` replaced by the 50-row / 35-tool map (Ours + 34 competitor columns). Rebased onto main, incorporating the Ours ✅ flips for printable bin labels (#86) and multiple label styles (#87) plus andymai's label-systems cell. No app code changed; no speed/ease re-measurement (bundle identical to trunk).

| Metric | This merge |
| --- | --- |
| Parity | 27.0% (10 ✅ + 7 🟡 / 50), via live harness `measureParity()` on the merged file |

Note: parity denominator changes here from 36 rows (narrow map) to 50 rows (expanded map), so 27.0% does not compare directly with the 38.9% above — same counting rule, wider row set. The expanded map is now the source of record for parity.

## 2026-10-18, PR #133 (per-group bin contents, F10 slice)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`; branch re-run `--n=15 --lh=1` to check a first-run outlier).

| Metric | Branch | Trunk (same box/day) |
| --- | --- | --- |
| Parity | 30.0% (11 ✅ + 8 🟡 / 50) | 29.0% |
| Lighthouse perf | 82–89 | 80 |
| TTI | 3125–3393 ms | 3298 ms |
| Input-to-preview (median) | 43.8–63.5 ms | 41.2 ms |
| Layout task | 4 steps, 445–553 ms | 4 steps, 417 ms |
| Adjust-grid task | 1 edit, 43.8–63.5 ms | 1 edit, 41.2 ms |
| Export task | not supported | not supported |
| Share task | 1 click, 77–81 ms | 1 click, 70 ms |
| Labels task | contents set per group in piece details, printed on all 3 styles | no contents |

Verdict: no credible regression. The first branch run's 63.5 ms input-to-preview did not reproduce (43.8 ms on re-run vs trunk 41.2 ms — inside the ±5 ms run noise plus box warmth after the build); Lighthouse/TTI overlap the bands seen all week. The delta sits on a code path this diff does not touch (drawer-width edit → preview piece list is unchanged code; the added per-row work is one object lookup). Parity +1.0pp (F10 ❌→🟡); labels job extended with contents. Bundle delta: index chunk 164,485 → 165,966 B (+0.9%).

## 2026-10-17, PR #114 (drawer measurement guidance, F42)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`). An earlier branch run executed while the trunk build was still compiling and showed inflated numbers; it was discarded as contaminated and re-run clean.

| Metric | Branch | Trunk (same box/day) |
| --- | --- | --- |
| Parity | 29.0% (11 ✅ + 7 🟡 / 50) | 27.0% |
| Lighthouse perf | 75 | 66 |
| TTI | 3543 ms | 4396 ms |
| Input-to-preview (median) | 62.5 ms | 151.8 ms |
| Layout task | 4 steps, 794 ms | 4 steps, 820 ms |
| Adjust-grid task | 1 edit, 62.5 ms | 1 edit, 151.8 ms |
| Export task | not supported | not supported |
| Share task | 1 click, 94 ms | 1 click, 188 ms |

Verdict: no credible regression — branch is at or above trunk on every speed metric (the trunk run itself shows the same box-level slowness vs the 2026-10-16 baselines, consistent with the day's dependency updates and VM load, not with this diff, which adds one static content block to the input card). Parity +2.0pp; F42 (measurement guidance) ships. Bundle delta: index chunk 156.91 → 159.04 kB (+1.4%).

## 2026-12-07, PR #215 (analytics depth)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 89.0% (44 ✅ + 1 🟡 / 50) | 89.0% |
| Lighthouse perf | 74 / 73 | 75 / 67 |
| TTI | 3696 / 3698 ms | 3635 / 4023 ms |
| Input-to-preview (median) | 44.3 / 43.7 ms | 39.7 / 44.7 ms |
| Layout task | 4 steps, 552 / 559 ms | 4 steps, 545 / 532 ms |
| Export task | supported | supported |
| Share task | 1 click, 85 / 73 ms | 1 click, 72 / 78 ms |

Verdict: no credible regression past noise. Load metrics flip sign between pairs (Lighthouse −1 in pair 1 and +6 in pair 2; TTI +61 and −325 ms), input-to-preview flips (+4.6 and −1.0 ms), layout favors trunk by 7 and 27 ms on the drawer-dims-to-baseplates path this diff does not touch, and share flips (+13 and −5 ms) — the diff adds analytics event calls on existing handlers plus a one-time HEAD probe at init when a proxy host is configured, and touches no layout, preview, or share code path. Parity unchanged at 89.0% on both sides; analytics depth shipped: privacy-safe PostHog events for export format (json), download errors, share copied/opened, example/preset picks, and PWA install/offline state, plus a `formats` breakdown on `files_downloaded` and a one-time proxy fallback to `https://us.i.posthog.com` when the `stats.gridfinitylayout.com` host cannot be reached; documented in `docs/analytics.md` with the funnel pageview → layout_created → bins_added → files_downloaded and its referrer/device/printer breakdowns. Bundle delta: index chunk 322,220 → 323,493 B (+0.40%); export chunk unchanged at 53,340 B.

## 2026-12-08, indexable content pages (P0)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 89.0% (44 ✅ + 1 🟡 / 50) | 89.0% |
| Lighthouse perf | 71 / 74 | 74 / 71 |
| TTI | 3765 / 3667 ms | 3715 / 3772 ms |
| Input-to-preview (median) | 48.2 / 52.6 ms | 58.6 / 53.8 ms |
| Layout task | 4 steps, 540 / 543 ms | 4 steps, 551 / 548 ms |
| Export task | supported | supported |
| Share task | 1 click, 74 / 76 ms | 1 click, 76 / 74 ms |

Verdict: no credible regression past noise — every delta flips sign or sits inside run noise between the two pairs (Lighthouse −3 then +3; TTI +50 then −105 ms; input-to-preview favors branch in both pairs), and the diff touches no layout, preview, or share code path: the eight guides are build-generated static HTML outside the app bundle, and the only app changes are the footer Guides row and the one-time `?preset=` deep-link effect. Parity unchanged at 89.0% on both sides; indexable content pages shipped: eight static guides (baseplate generator, bin generator, drawer organizer, IKEA ALEX, Husky tool chest, labels, foam inserts, laser-cut bins) with canonical/OG/Twitter metadata and visible-FAQ-mirrored FAQPage JSON-LD, a nine-URL sitemap, footer Guides links, and `?preset=` deep links from the ALEX and Husky guides into the planner. Bundle delta: index chunk 323,493 → 325,043 B (+0.48%); static delta: eight guide pages, 68,699 B total, precached by the service worker.

## 2026-12-09, privacy and trust pages (P0)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 89.0% (44 ✅ + 1 🟡 / 50) | 89.0% |
| Lighthouse perf | 69 / 67 | 68 / 72 |
| TTI | 3881 / 3976 ms | 3924 / 3800 ms |
| Input-to-preview (median) | 57.3 / 42.2 ms | 41.9 / 61.4 ms |
| Layout task | 4 steps, 575 / 576 ms | 4 steps, 582 / 547 ms |
| Export task | supported | supported |
| Share task | 1 click, 77 / 83 ms | 1 click, 83 / 76 ms |

Verdict: no credible regression past noise — input-to-preview and share flip sign between pairs, load metrics overlap the bands seen all week, and the diff touches no layout, preview, or share code path: the three trust pages are build-generated static HTML outside the app bundle, and the only app change is three footer links. Parity unchanged at 89.0% on both sides; privacy and trust pages shipped: `/privacy/` (cookieless PostHog configuration, DNT/GPC and automated-browser opt-out, the three blockable analytics hosts, event categories, what is never sent, on-device storage, and share-link contents), `/about/` (free, no account, MIT open source, author), and `/contact/` (no email address; GitHub issues primary), all with canonical/OG/Twitter metadata and no FAQPage JSON-LD, a twelve-URL sitemap, footer About/Privacy/Contact links, and the README `POSTHOG_HOST` row naming `stats.gridfinitylayout.com` as the production value. Bundle delta: index chunk 325,043 → 325,256 B (+0.07%); static delta: three trust pages, 18,500 B total, precached by the service worker.

## 2026-12-10, static root guide links (P0)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 89.0% (44 ✅ + 1 🟡 / 50) | 89.0% |
| Lighthouse perf | 71 / 73 | 65 / 72 |
| TTI | 3839 / 3700 ms | 4087 / 3712 ms |
| Input-to-preview (median) | 36.0 / 37.9 ms | 43.6 / 59.5 ms |
| Layout task | 4 steps, 524 / 544 ms | 4 steps, 559 / 587 ms |
| Export task | supported | supported |
| Share task | 1 click, 76 / 74 ms | 1 click, 79 / 78 ms |

Verdict: no credible regression past noise — branch is at or ahead of trunk on every speed metric in both pairs, and the diff touches no layout, preview, or share code path: it adds a static `<noscript>` Guides nav to `index.html` (mirroring the footer guide labels, hrefs, and order, so the eight guide URLs are present in the raw root HTML for non-rendering crawlers and no-JS visitors, with no visible change when JavaScript runs) and moves the `GUIDES` list into `src/components/guides.ts` so a test can assert the static nav and the footer list never drift. Parity unchanged at 89.0% on both sides. Bundle delta: index chunk unchanged at 325,256 B; static delta: `index.html` grows by the noscript nav only.

## 2026-12-11, agentic readiness docs (P0)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 90.0% (44 ✅ + 2 🟡 / 50) | 89.0% |
| Lighthouse perf | 67 / 67 | 68 / 69 |
| TTI | 4011 / 4040 ms | 3972 / 3931 ms |
| Input-to-preview (median) | 56.2 / 66.4 ms | 60.3 / 50.6 ms |
| Layout task | 4 steps, 554 / 576 ms | 4 steps, 595 / 629 ms |
| Export task | supported | supported |
| Share task | 1 click, 84 / 75 ms | 1 click, 81 / 76 ms |

Verdict: no credible regression past noise — input-to-preview and share flip sign between pairs, TTI sits within ~3% of trunk, Lighthouse stays inside the 65–74 band seen all week, and the layout task favors the branch in both pairs; the diff touches no layout, preview, or share code path: it adds a static `public/llms.txt` (tool summary, the eight guide URLs, trust pages, `?share=` and layout-JSON summaries, repo link, explicit no-MCP-server statement) plus `docs/agent-format.md` (the `?share=` payload fields and layout-JSON schema, verified against `src/utils/shareLayout.ts` and `src/utils/layoutFile.ts`) and tests, with no app code change. Parity 89.0% → 90.0% (F48 ❌→🟡). Bundle delta: index chunk unchanged at 325,256 B (same `index-BXYlBl5D.js` hash as trunk); static delta: `llms.txt`, 2,416 B, precached by the service worker.

## 2026-12-12, third-layer stacked bins (F9)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 90.0% (44 ✅ + 2 🟡 / 50) | 90.0% |
| Lighthouse perf | 71 / 71 | 73 / 71 |
| TTI | 3842 / 3780 ms | 3707 / 3809 ms |
| Input-to-preview (median) | 38.4 / 43.6 ms | 50.8 / 58.6 ms |
| Layout task | 4 steps, 568 / 568 ms | 4 steps, 549 / 541 ms |
| Export task | supported | supported |
| Share task | 1 click, 77 / 76 ms | 1 click, 68 / 68 ms |

Verdict: no credible regression past noise — input-to-preview favors the branch in both pairs, Lighthouse and TTI overlap, and the small layout (+19/+27 ms) and share (+9/+8 ms) offsets sit inside the bands seen all week on paths this diff only touches with one constant-time stacked-layer check per placed bin. Parity unchanged at 90.0% (F9 stays 🟡; free layer-2 placement and 4+ layers remain open); a placed bin can now carry up to two same-footprint plain bins stacked on its lip (three layers total), each with its own height (2–20u) and contents, counted in the print plan, estimates, parts list, labels, and 3D view, with one lid per stack; stacking is disabled under label tabs and scoop, persists per bin (`stackedThirdHeight`/`stackedThirdLabel`, local-only, carried in saved-layout snapshots and layout JSON, excluded from share links, orphan third layers dropped on sanitize), and removing the second layer clears the third. Also folded in: CI now checks `cmp public/llms.txt dist/llms.txt` right after the production build. Bundle delta: index chunk 325,256 → 327,037 B (+0.55%); export chunk 53,340 → 53,397 B (+0.11%).

## 2026-12-13, free stacked-bin footprint (F9)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 90.0% (44 ✅ + 2 🟡 / 50) | 90.0% |
| Lighthouse perf | 71 / 68 | 72 / 71 |
| TTI | 3766 / 3833 ms | 3784 / 3817 ms |
| Input-to-preview (median) | 41.9 / 40.2 ms | 44.5 / 49.0 ms |
| Layout task | 4 steps, 520 / 538 ms | 4 steps, 543 / 532 ms |
| Export task | supported | supported |
| Share task | 1 click, 74 / 74 ms | 1 click, 78 / 78 ms |

Verdict: no credible regression past noise — Lighthouse sits 1–3 points under trunk inside the 65–74 band seen all week, TTI overlaps, and input-to-preview, layout, and share favor the branch in both pairs on paths this diff touches with one constant-time stacked-footprint clamp per placed bin. Parity unchanged at 90.0% (F9 stays 🟡; arbitrary non-cell placement and 4+ layers remain open); the stacked layers on a placed bin can now be smaller than the base bin and offset within it in whole cells of the bin's own cell size (42 mm or 21 mm half-grid), with the third layer inheriting that footprint and offset, counted in the print plan, estimates, parts list, labels, 2D dashed inset, and 3D view, with one lid per stack sized to the top printed layer; stacking stays disabled under label tabs and scoop with the fields preserved but inert, persists per bin (`stackedColumns`/`stackedRows`/`stackedOffsetX`/`stackedOffsetY`, local-only, carried in saved-layout snapshots and layout JSON, excluded from share links, clamped on sanitize and on base-bin resize), and removing the second layer clears the footprint, offset, and third layer. Bundle delta: index chunk 327,037 → 331,043 B (+1.22%); export chunk 53,397 → 53,604 B (+0.39%); 3D chunk 914,050 → 914,168 B (+0.01%).

## 2026-12-14, independent third-layer stacked footprint (F9)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 90.0% (44 ✅ + 2 🟡 / 50) | 90.0% |
| Lighthouse perf | 70 / 70 | 67 / 66 |
| TTI | 3826 / 3932 ms | 4035 / 3928 ms |
| Input-to-preview (median) | 49.6 / 46.6 ms | 41.2 / 43.6 ms |
| Layout task | 4 steps, 544 / 544 ms | 4 steps, 537 / 535 ms |
| Export task | supported | supported |
| Share task | 1 click, 76 / 80 ms | 1 click, 77 / 76 ms |

Verdict: no credible regression past noise — Lighthouse and TTI favor the branch in both pairs, share overlaps, and the small input-to-preview (+8.4/+3.0 ms) and layout (+7/+9 ms) offsets sit inside the bands seen all week on paths this diff touches with one constant-time third-footprint clamp per placed bin. Parity unchanged at 90.0% (F9 stays 🟡; arbitrary non-cell placement, spanning base bins, and 4+ layers remain open); the third stacked layer can now be smaller than the stacked bin below it and offset within it in whole cells of the bin's own cell size (42 mm or 21 mm half-grid), with absent fields inheriting the stacked footprint, counted in the print plan, estimates, parts list, labels, 2D dashed/dotted insets, and 3D view, with one lid per stack sized to the top printed layer; stacking stays disabled under label tabs and scoop with the fields preserved but inert, persists per bin (`stackedThirdColumns`/`stackedThirdRows`/`stackedThirdOffsetX`/`stackedThirdOffsetY`, local-only, carried in saved-layout snapshots and layout JSON, excluded from share links, clamped on sanitize and on base/stacked-bin resize), and removing the second or third layer clears the third footprint. Bundle delta: index chunk 331,043 → 334,772 B (+1.13%); export chunk 53,604 → 53,632 B (+0.05%); 3D chunk 914,168 → 914,287 B (+0.01%).

## 2026-12-15, dependency maintenance (Dependabot sweep)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 90.0% (44 ✅ + 2 🟡 / 50) | 90.0% |
| Lighthouse perf | 70 / 64 | 69 / 73 |
| TTI | 3817 / 4208 ms | 4016 / 3705 ms |
| Input-to-preview (median) | 41.6 / 44.2 ms | 50.2 / 37.8 ms |
| Layout task | 4 steps, 528 / 568 ms | 4 steps, 541 / 563 ms |
| Export task | supported | supported |
| Share task | 1 click, 81 / 79 ms | 1 click, 76 / 76 ms |

Verdict: no credible regression past noise — Lighthouse, TTI, and input-to-preview flip sign between pairs, layout overlaps, and the small share offset (+5/+3 ms) sits inside the band seen all week on a path this diff does not touch. Parity unchanged at 90.0% (maintenance only, no F1–F50 cell change); six mergeable Dependabot bumps land in one PR: the Radix UI patch group (25 direct packages, e.g. react-switch 1.4.1 → 1.4.4, react-select 2.4.1 → 2.4.4, react-slot ^1.2.4 → ^1.5.3), @testing-library/user-event 14.6.13 → 14.6.15, actions/checkout → v7, actions/setup-node → v7, actions/upload-artifact → v7, and treosh/lighthouse-ci-action v12 → v13, with package-lock.json regenerated (Radix/floating-ui transitives and user-event only). Bundle delta: ui-vendor chunk 80,582 → 84,038 B (+4.29%, the Radix patches); index chunk unchanged at 334,772 B; export and 3D chunks unchanged.

## 2026-12-16, manual photo tool-outline trace (F49)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 91.0% (44 ✅ + 3 🟡 / 50) | 90.0% |
| Lighthouse perf | 70 / 63 | 68 / 63 |
| TTI | 3841 / 4280 ms | 3910 / 4309 ms |
| Input-to-preview (median) | 44.0 / 40.2 ms | 60.9 / 37.7 ms |
| Layout task | 4 steps, 543 / 532 ms | 4 steps, 534 / 537 ms |
| Export task | supported | supported |
| Share task | 1 click, 77 / 75 ms | 1 click, 83 / 76 ms |

Verdict: no credible regression past noise — Lighthouse and TTI favor or match the branch in both pairs, and input-to-preview, layout, and share overlap inside the bands seen all week on paths this diff does not touch. Parity 90.0% to 91.0% (F49 ❌ to 🟡; automatic tracing and generated holders remain open); a collapsed "Trace a tool outline" card lets users add an optional on-device photo (object URL only, never uploaded or saved), click two calibration points and enter their real distance, click around the tool to trace its outline with undo/clear and a self-intersection guard, see point count, bounding box, and area in millimetres, and download a true-millimetre closed SVG or DXF (OUTLINE layer, CAD Y-up) for a foam pocket or laser cut, with a sample outline for trying it without a photo; outline points and calibration persist locally (`gridfinity_toolOutline`, sanitized and clamped on load), excluded from share links, saved-layout snapshots, and layout JSON. Bundle delta: index chunk 334,772 → 344,768 B (+2.99%); export, ui-vendor, and 3D chunks unchanged.

## 2026-12-17, printer-preset refresh + Vite 8.4.4

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 91.0% (44 ✅ + 3 🟡 / 50) | 91.0% |
| Lighthouse perf | 69 / 71 | 70 / 70 |
| TTI | 3904 / 3873 ms | 3853 / 3811 ms |
| Input-to-preview (median) | 42.2 / 39.8 ms | 43.8 / 43.7 ms |
| Layout task | 4 steps, 563 / 534 ms | 4 steps, 547 / 536 ms |
| Export task | supported | supported |
| Share task | 1 click, 77 / 81 ms | 1 click, 75 / 84 ms |

Verdict: no credible regression past noise — Lighthouse, layout, and share flip or overlap between pairs, input-to-preview favors the branch in both pairs, and the small TTI offset (+51/+62 ms) sits inside the band seen all week while the shipped bundle got smaller. Parity unchanged at 91.0% (no F1–F50 cell change); printer presets grow 16 → 42 with every legacy name and size unchanged (share links keep validating), adding 26 modern models at manufacturer-spec build volumes — Bambu Lab P2S/X2D/A2L/H2C/H2D/H2S, Prusa MK4S/CORE One/CORE One L/MINI+/XL, Creality Ender-3 V3 SE/Hi/K1 Max/K1C/K2/K2 Plus, Elegoo Centauri Carbon/Neptune 4 Pro, Anycubic Kobra 3/Kobra S1, Qidi Plus4/Q1 Pro, Snapmaker U1, Sovol SV08, Flashforge Adventurer 5M — and the printer picker now searches by bed size (typing 340 finds the H2S). Vite 8.3.4 → 8.4.4 (Dependabot #228) folds in. Bundle delta: index chunk 346,360 → 345,556 B (−0.23%); ui-vendor 84,038 → 83,672 B (−0.44%); 3D chunk 914,287 → 914,007 B (−0.03%); export chunk unchanged at 53,632 B.

## 2026-12-18, generated holder tray STL from traced outline (F49)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 91.0% (44 ✅ + 3 🟡 / 50) | 91.0% |
| Lighthouse perf | 68 / 72 | 70 / 69 |
| TTI | 3870 / 3699 ms | 3816 / 3865 ms |
| Input-to-preview (median) | 38.7 / 36.1 ms | 48.7 / 37.9 ms |
| Layout task | 4 steps, 554 / 539 ms | 4 steps, 534 / 560 ms |
| Export task | supported | supported |
| Share task | 1 click, 77 / 77 ms | 1 click, 75 / 73 ms |

Verdict: no credible regression past noise — Lighthouse, TTI, input-to-preview, and layout flip sign or overlap between pairs, and the small share offset (+2/+4 ms) sits inside the band seen all week on a path this diff does not touch; the holder mesh code loads only on the download click. Parity unchanged at 91.0% (F49 stays 🟡; manual trace only, automatic tracing remains open); the traced outline now also downloads as a generated holder tray STL (`tool-holder.stl`) sized to whole 42 mm Gridfinity cells with at least 3 mm of wall around the pocket, a 5–50 mm pocket-depth stepper in 5 mm steps (default 20 mm, persisted locally in `gridfinity_toolOutline`, legacy outlines default), a 2 mm floor under the pocket, and a flat bottom with no stacking foot or lip, stated honestly in the card copy alongside advice to trace about 1 mm outside the tool for clearance; the pocket is the traced polygon centred in the footprint, ear-clipping triangulated with the top ring bridged to the outer rectangle, closed and manifold in tests for sample, triangle, concave, and star outlines; share links, saved-layout snapshots, and layout JSON are unchanged. Bundle delta: index chunk 345,556 → 344,911 B (−0.19%); new lazy toolHolderMesh chunk 2,973 B plus a shared stl chunk 1,605 B extracted from the export chunk (53,632 → 52,173 B, −2.72%); ui-vendor and 3D chunks unchanged.

## 2026-12-19, photo auto-trace (F49)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 92.0% (45 ✅ + 2 🟡 / 50) | 91.0% |
| Lighthouse perf | 71 / 74 | 71 / 71 |
| TTI | 3744 / 3655 ms | 3705 / 3721 ms |
| Input-to-preview (median) | 43.0 / 39.9 ms | 40.1 / 39.1 ms |
| Layout task | 4 steps, 521 / 551 ms | 4 steps, 547 / 560 ms |
| Export task | supported | supported |
| Share task | 1 click, 68 / 77 ms | 1 click, 77 / 77 ms |

Verdict: no credible regression past noise — Lighthouse and TTI favor or match the branch, and input-to-preview, layout, and share overlap inside the bands seen all week on paths this diff does not touch; the auto-trace pipeline loads only on the auto-trace click. Parity 91.0% to 92.0% (F49 🟡 to ✅); the "Trace a tool outline" card gains an Auto-trace mode — with a photo loaded, clicking inside the tool runs a client-side flood fill (seed colour averaged over its 3×3 neighbourhood, tolerance slider 0–120, default 32, re-click to re-seed) on a copy of the photo downsampled to at most 1024 px, extracts the region contour with marching squares, and Douglas–Peucker-simplifies it into at most 200 outline points in the existing calibration coordinate space, replacing the manual points with a one-step undo back to the pre-auto-trace points, kept across re-traces and cleared by any manual edit; the photo is still never uploaded or saved, points persist in the existing `gridfinity_toolOutline` key, and share links, saved-layout snapshots, and layout JSON are unchanged; clicks that flood the background (over 85% of the photo or reaching every border), match almost nothing, or produce a degenerate or self-intersecting outline toast an honest explanation and keep the existing outline, and the card copy states auto-trace works best on a plain, contrasting background with manual tracing as the fallback, and that it follows the tool's exact edge with no clearance (an exact-fit pocket; trace by hand about 1 mm outside for clearance). Bundle delta: index chunk 345,190 → 348,760 B (+1.03%); new lazy toolAutoTrace chunk 4,080 B loaded only on an auto-trace click; export, ui-vendor, and 3D chunks unchanged.

## 2026-12-20, half-size round-trip fix + non-major dependency subset

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed). The branch carries Lighthouse 13.9 and Playwright 1.66 (newer Chromium) against trunk's Lighthouse 13.5 / Playwright 1.64, so Lighthouse and TTI are not strictly like-for-like.

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 92.0% (45 ✅ + 2 🟡 / 50) | 92.0% |
| Lighthouse perf | 81 / 81 | 68 / 71 |
| TTI | 3386 / 3419 ms | 3860 / 3725 ms |
| Input-to-preview (median) | 51.0 / 44.3 ms | 41.9 / 39.3 ms |
| Layout task | 4 steps, 553 / 539 ms | 4 steps, 548 / 566 ms |
| Export task | supported | supported |
| Share task | 1 click, 84 / 72 ms | 1 click, 73 / 78 ms |

Verdict: no credible regression past noise attributable to this diff — Lighthouse/TTI favor the branch in both pairs but ride the Lighthouse/Chromium bump, layout and share flip sign between pairs, and the input-to-preview offset (+9.1/+5.0 ms) sits inside the band seen all week on a path whose only code change is a removed setter call. Parity unchanged at 92.0% (45 ✅ + 2 🟡 / 50; no F1–F50 cell change); turning the half-size grid on no longer clears "Fill gaps with half-size baseplates" — the gap-filler row now mirrors Uniform baseplates (disabled and unchecked with explanatory copy while the half-size grid or spacerless fitting makes it inert, setting remembered and restored exactly when the half-size grid is switched back off, persisted value untouched), fixing the silent print-plan count loss on a half-size round-trip; calculation already ignored the setting under a half-size grid and share/saved-layout serialization still coerces it off there, so no URL or saved-design format changes. Non-major dependency subset from Dependabot #230/#223/#185 folds in at latest-within-major (Playwright, Tailwind, plugin-react, Lighthouse, typescript-eslint, React Query, lucide-react, posthog-js, and peers; typescript-eslint 8.76 surfaced three unused React imports, removed); deferred majors remain: eslint/@eslint/js 10, typescript 7, jsdom 31, @react-three/fiber 9, framer-motion 15, @hookform/resolvers 7, @stripe/react-stripe-js 8. Bundle delta: index chunk 348,760 → 351,537 B (+0.80%); export chunk 52,173 → 52,682 B (+0.98%); ui-vendor and 3D chunks unchanged.

Fix rounds (Snyk Open Source): npm overrides clear pre-existing transitive alerts the lockfile change surfaced — es-toolkit 1.52.0 → 1.54.0 (via recharts; alert cleared) and a single global fflate ^0.8.4 override (round 1's nested posthog-js/@posthog/browser-common overrides left three-stdlib's fflate 0.6.11 in the tree and Snyk still flagged 1 high fflate alert; the global override dedupes every copy — posthog ^0.4.8, three-stdlib ^0.6.9, @types/three ~0.8.3 — onto the direct fflate 0.8.4, the only fflate version left in the lockfile). three-stdlib uses only gunzipSync/unzipSync/unzlibSync/strFromU8, all present in 0.8.4; posthog-js bundles fflate inline, so no runtime change there. No source change; bundle delta not material.

## 2026-12-21, fourth stacked layer (F9) + snapshot gap-filler fix + non-major dependencies

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 92.0% (45 ✅ + 2 🟡 / 50) | 92.0% |
| Lighthouse perf | 80 / 81 | 82 / 78 |
| TTI | 3570 / 3566 ms | 3267 / 3603 ms |
| Input-to-preview (median) | 57.2 / 40.5 ms | 43.6 / 34.8 ms |
| Layout task | 4 steps, 585 / 554 ms | 4 steps, 548 / 551 ms |
| Export task | supported | supported |
| Share task | 1 click, 81 / 72 ms | 1 click, 71 / 79 ms |

Verdict: no credible regression past noise — Lighthouse, TTI, and share flip sign or overlap between pairs, layout is equal in pair 2, and the input-to-preview offset (+13.6/+5.7 ms) is smaller than the branch's own pair-to-pair spread (40.5–57.2 ms) on a metric that has ranged 34–61 ms all week; the diff adds one constant-time fourth-footprint clamp per placed bin plus the dependency bumps below. Parity unchanged at 92.0% (F9 stays 🟡; arbitrary non-cell placement, spanning base bins, and 5+ layers remain open); a placed bin can now carry three bins stacked on its lip (four layers total), the fourth with its own height (2–20u) and contents and a footprint no larger than the third layer's, offset within it in whole cells of the bin's own cell size (42 mm or 21 mm half-grid), absent fields inheriting the third footprint, counted in the print plan, estimates, parts list, labels, 2D solid inset, and 3D view, with one lid per stack sized to the top printed layer (a too-tall fourth layer is skipped and the lid falls back to the third); stacking stays disabled under label tabs and scoop with the fields preserved but inert, persists per bin (`stackedFourthHeight`/`stackedFourthLabel`/`stackedFourthColumns`/`stackedFourthRows`/`stackedFourthOffsetX`/`stackedFourthOffsetY`, local-only, carried in saved-layout snapshots and layout JSON, excluded from share links, clamped on sanitize and on lower-layer shrink, orphan fourth layers dropped), and removing the second or third layer clears the fourth. A snapshot saved with the half-size grid on now keeps the "Fill gaps with half-size baseplates" setting instead of coercing it off (share-link encode/decode coercion unchanged, so no URL or saved-design format change). Non-major dependency fold-ins: the Radix UI group from Dependabot #237 (27 patch/minor bumps) and the non-major subset of #236 (posthog-js 1.458.9 → 1.465.1, react-day-picker 10.0.2 → 10.0.3, tw-animate-css 1.4.0 → 1.5.0); the majors in #236 (resolvers, fiber, stripe-react, framer-motion) and #235/#234 remain deferred. Bundle delta: index chunk 351,537 → 357,180 B (+1.61%, fourth-layer UI/logic); ui-vendor chunk 83,672 → 91,162 B (+8.95%, Radix bumps); posthog module.slim chunk 162,123 → 170,304 B (+5.04%); export chunk 52,682 → 52,703 B (+0.04%); 3D chunk 914,042 → 914,089 B (+0.01%).

## 2026-12-22, print-plan CSV download (F28) + contiguous stacked-layer height-skip fix (F9) + posthog-js bump

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 92.0% (45 ✅ + 2 🟡 / 50) | 92.0% |
| Lighthouse perf | 80 / 82 | 83 / 81 |
| TTI | 3353 / 3402 ms | 3425 / 3364 ms |
| Input-to-preview (median) | 47.1 / 39.2 ms | 35.9 / 52.4 ms |
| Layout task | 4 steps, 573 / 568 ms | 4 steps, 544 / 556 ms |
| Export task | supported | supported |
| Share task | 1 click, 64 / 78 ms | 1 click, 78 / 77 ms |

Verdict: no credible regression past noise — Lighthouse, TTI, input-to-preview, and share flip sign or overlap between pairs, and the layout offset (+29/+12 ms) sits inside the 534–585 ms band seen all week on a path this diff does not touch (the CSV builder runs only on its button click; the height-skip change is a loop break in bin grouping). Parity unchanged at 92.0% (F28 stays ✅, F9 stays 🟡); the Print plan card gains a "Download CSV" button beside Copy list that saves the same parts as `gridfinity-print-plan.csv` (part, count, width/depth/height in mm, kind, and the file stem matching the Download files zip STL names, RFC-4180 quoting, CRLF line endings, no metadata rows), firing the existing `export_format_selected` event with `format: csv`. A stacked layer too tall for the printer's Z now also suppresses every layer above it in the print plan and estimates (previously a short fourth layer still printed above a skipped third), and the lid falls back to the highest contiguous printed layer instead of the highest layer that individually fits; the fields stay persisted and inert, and the 3D view and bin labels still show every configured layer because neither receives the printer height. posthog-js 1.465.1 → 1.467.0 folds in from Dependabot #239 (its deferred majors remain). Bundle delta: index chunk 357,180 → 357,714 B (+0.15%, CSV builder + button); posthog module.slim chunk 170,304 → 167,924 B (−1.40%); ui-vendor, export, and 3D chunks unchanged.

## 2026-12-23, stacked-layer label printability (F9) + CSV BOM (F28) + posthog-js bump

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 92.0% (45 ✅ + 2 🟡 / 50) | 92.0% |
| Lighthouse perf | 80 / 82 | 81 / 81 |
| TTI | 3416 / 3401 ms | 3471 / 3363 ms |
| Input-to-preview (median) | 35.3 / 34.8 ms | 38.0 / 50.8 ms |
| Layout task | 4 steps, 571 / 554 ms | 4 steps, 522 / 543 ms |
| Export task | supported | supported |
| Share task | 1 click, 74 / 84 ms | 1 click, 83 / 76 ms |

Verdict: no credible regression past noise — Lighthouse, TTI, input-to-preview, and share favor the branch or overlap between pairs, and the layout offset (+49/+11 ms) sits inside the 522–585 ms band seen this week on a path this diff does not meaningfully change (a prefix loop over at most three stacked heights). Parity unchanged at 92.0% (F9 stays 🟡, F28 stays ✅); the bin-label sheet now receives the printer's max bin height and only labels the contiguous printable stacked layers, matching the print plan, estimates, and lid fallback — a too-tall stacked layer suppresses labels for itself and every layer above it, while the 2D and 3D design views still show every configured layer and the fields stay persisted and inert. The contiguous rule is extracted into a shared `printableStackedLayers` helper reused by bin grouping, lid footprint selection, and the label sheet. The print-plan CSV now starts with a UTF-8 BOM so Excel on Windows decodes it as UTF-8 (header remains the first line, no metadata rows, RFC-4180 quoting and CRLF unchanged), and its dead options parameter is removed. posthog-js 1.467.0 → 1.467.2 folds in from Dependabot #239 (its deferred majors remain). Bundle delta: index chunk 357,714 → 357,789 B (+0.02%); posthog module.slim chunk unchanged at 167,924 B; ui-vendor, export, and 3D chunks unchanged.

## 2026-12-24, label sheet matches print-plan skips (F9)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 92.0% (45 ✅ + 2 🟡 / 50) | 92.0% |
| Lighthouse perf | 81 / 79 | 83 / 80 |
| TTI | 3508 / 3447 ms | 3349 / 3563 ms |
| Input-to-preview (median) | 55.9 / 50.6 ms | 39.8 / 47.8 ms |
| Layout task | 4 steps, 559 / 558 ms | 4 steps, 555 / 544 ms |
| Export task | supported | supported |
| Share task | 1 click, 76 / 66 ms | 1 click, 77 / 72 ms |

Verdict: no credible regression past noise — Lighthouse, TTI, and share overlap or flip sign between pairs, the layout offset (+4/+14 ms) sits inside the 522–585 ms band seen this week, and the input-to-preview offset (+16.1/+2.8 ms) shrinks to noise in the reversed pair on a metric that has ranged 34–61 ms all week; the diff adds one set-membership filter per bin plus copy. Parity unchanged at 92.0% (F9 stays 🟡); the bin-label sheet now receives every bin plus the print plan's skipped bin IDs (derived with the same `binIssues` limits the print plan uses, including the 12 mm label-tab allowance in the shared `maxBinHeight` helper, so a bin the plan skips only because tabs are on is unlabeled too) and labels exactly the bins the plan prints — including a shorter bin that only fits because a tab-skipped tall bin frees its cell — and none of the skipped ones — no base label and no stacked labels — matching the print plan, which skips such a bin wholesale; the sheet copy no longer claims one label for every bin when some are left out, instead stating how many bins left out of the print plan aren't labeled, and a layout where every bin is skipped shows that message with no print button instead of an empty sheet. The download README stacked-bin sentence is now printable-only (one extra plain bin for each stacked layer that fits the printer, up to the first layer that doesn't; each printed stacked bin gets its own label, and bins left out of the print plan get no label). No URL, saved-design, share-format, or storage change. Bundle delta: index chunk 357,789 → 358,420 B (+0.18%); export chunk 52,703 → 52,828 B (+0.24%); ui-vendor, posthog module.slim, and 3D chunks unchanged.

## 2026-12-25, fifth stacked layer (F9)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 92.0% (45 ✅ + 2 🟡 / 50) | 92.0% |
| Lighthouse perf | 82 / 79 | 81 / 83 |
| TTI | 3420 / 3541 ms | 3488 / 3392 ms |
| Input-to-preview (median) | 40.8 / 46.9 ms | 36.6 / 45.9 ms |
| Layout task | 4 steps, 537 / 572 ms | 4 steps, 559 / 560 ms |
| Export task | supported | supported |
| Share task | 1 click, 73 / 81 ms | 1 click, 72 / 75 ms |

Verdict: no credible regression past noise — Lighthouse, TTI, and share flip sign or overlap between pairs, layout favors the branch in pair 1 and is +12 ms in pair 2 inside the 522–585 ms band seen all week, and the input-to-preview offset (+4.2/+1.0 ms) shrinks to noise in the reversed pair; the diff adds one constant-time fifth-footprint clamp per placed bin. Parity unchanged at 92.0% (F9 stays 🟡; arbitrary non-cell placement, spanning base bins, and 6+ layers remain open); a placed bin can now carry four bins stacked on its lip (five layers total), the fifth with its own height (2–20u) and contents and a footprint no larger than the fourth layer's, offset within it in whole cells of the bin's own cell size (42 mm or 21 mm half-grid), absent fields inheriting the fourth footprint, counted in the print plan, estimates, parts list, labels, 2D inset, and 3D view, with one lid per stack sized to the top printed layer (a too-tall fourth layer suppresses the fifth and the lid falls back to the third); stacking stays disabled under label tabs and scoop with the fields preserved but inert, persists per bin (`stackedFifthHeight`/`stackedFifthLabel`/`stackedFifthColumns`/`stackedFifthRows`/`stackedFifthOffsetX`/`stackedFifthOffsetY`, local-only, carried in saved-layout snapshots and layout JSON, excluded from share links, clamped on sanitize and on lower-layer shrink, orphan fifth layers dropped), and removing the second, third, or fourth layer clears the fifth. No URL, saved-design, share-format, or storage change. Dependabot #242/#235/#234 remain blocked on deferred majors; open non-PR issues 0; PR #66 untouched. Bundle delta: index chunk 358,441 → 364,176 B (+1.60%, fifth-layer UI/logic); CSS 80,014 → 80,131 B (+0.15%, fifth inset style); export chunk 52,828 → 52,836 B (+0.02%); 3D chunk 914,089 → 914,131 B (+0.005%); ui-vendor and posthog module.slim chunks unchanged.

## 2026-12-26, custom magnet size (F17)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 92.0% (45 ✅ + 2 🟡 / 50) | 92.0% |
| Lighthouse perf | 81 / 82 | 81 / 82 |
| TTI | 3330 / 3386 ms | 3359 / 3445 ms |
| Input-to-preview (median) | 44.2 / 53.3 ms | 38.6 / 39.4 ms |
| Layout task | 4 steps, 575 / 561 ms | 4 steps, 567 / 557 ms |
| Export task | supported | supported |
| Share task | 1 click, 79 / 75 ms | 1 click, 78 / 71 ms |

Verdict: no credible regression past noise — Lighthouse is identical in both pairs, TTI favors the branch in both pairs, layout (+8/+4 ms) and share (+1/+4 ms) offsets sit inside the bands seen this week, and the input-to-preview offset (+5.6/+13.9 ms) stays inside the 34–61 ms range this metric has shown all week on a diff that adds two persisted settings and two steppers hidden until magnet holes are on. Parity unchanged at 92.0% (F17 stays ✅; baseplate magnet and screw holes remain open); Bin options now shows magnet diameter (4–8 mm, 0.5 steps, default 6) and magnet thickness (1–3 mm, 0.5 steps, default 2) steppers when magnet holes are on, the pocket diameter is the magnet diameter plus 0.2 mm clearance and the pocket depth is the thickness, so the defaults reproduce the previous Ø6.2 × 2 mm pocket, mesh, README, label, and stem exactly, while a non-default size suffixes the part label, stem, and key (for example `magnets-8x3`) and parameterizes the download README pocket sentence; the size persists locally (`gridfinity_magnetDiameter`/`gridfinity_magnetThickness`), is carried in saved-layout snapshots and layout JSON with legacy defaults and hostile values clamped, and is excluded from share links; screw holes still pass through the pocket floor and the deepest pocket (3 mm) stays well above the 7 mm bin base. No URL or share-format change. Dependabot #242/#235/#234 remain blocked on deferred majors; open non-PR issues 0; PR #66 untouched. Bundle delta: index chunk 364,176 → 367,139 B (+0.81%, magnet-size UI/settings); export chunk 52,836 → 53,095 B (+0.49%); CSS, ui-vendor, posthog module.slim, and 3D chunks unchanged.

## 2026-12-26, MCP server for agents (F48)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 93.0% (46 ✅ + 1 🟡 / 50) | 92.0% |
| Lighthouse perf | 79 / 79 | 82 / 81 |
| TTI | 3334 / 3458 ms | 3424 / 3499 ms |
| Input-to-preview (median) | 45.8 / 42.6 ms | 40.3 / 40.9 ms |
| Layout task | 4 steps, 540 / 520 ms | 4 steps, 535 / 556 ms |
| Export task | supported | supported |
| Share task | 1 click, 80 / 77 ms | 1 click, 78 / 80 ms |

Verdict: no credible regression past noise — the client bundle is byte-identical to trunk (index chunk `index-CsxllwwQ.js`, 367,139 B, unchanged name and size; the MCP code ships only as a Netlify Function), TTI favors the branch in both pairs, layout and share overlap or flip sign, and the Lighthouse offset (79/79 vs 82/81) sits inside the 79–83 band this metric has shown all week on identical client code. Parity 92.0% → 93.0% (F48 🟡→✅; no in-app Ask AI panel, unlike andymai); `POST /mcp` is a stateless streamable-HTTP MCP endpoint (Netlify Function, the site's first backend, owner-approved 2026-12-26) with four read-only tools — `plan_drawer` (drawer size in inches or mm, printer preset or custom bed, drawer count, grid options, placed bins in half-grid steps; returns grid/remainders, baseplate and spacer counts per drawer and total, unprintable-bin warnings, and a share v2 link, computed by the same `calculateGrids` the planner uses), `bin_dimensions`, `printer_fit` (rotation and diagonal placement, print-plan clearance), and `list_printers` — protocol versions 2025-06-18/2025-03-26/2024-11-05, 64 KiB body cap, hostile-input validation, 60/min per-IP in-memory rate limit, open CORS, nothing stored; llms.txt and docs/agent-format.md document it (agent-format also corrects `dw`/`dh` to inches, the planner's internal unit), and the privacy page discloses it. Cloudflare hosts the zone's DNS but the apex is DNS-only to Netlify, so no WAF rule would see `/mcp`; the in-function limiter is the protection and proxying the apex stays an owner decision. No URL, share-format, or storage change. Bundle delta: index chunk unchanged at 367,139 B; function bundle ~1.4 MB unminified (mathjs via unitMath), server-side only.

## 2026-12-26, Order printed via Slant 3D (issue #248, prototype)

Parity unchanged at 93.0% (no feature-map row covers print-farm ordering; F50 note still holds — the planner is free and sells nothing, Slant 3D is the merchant). The print plan gains an "Order this printed" dialog, lazy-loaded as its own chunk (OrderPrinted 13,489 B; index chunk 334,873 B after mesh/stl code split into shared chunks), so initial load carries only the button. Order plans reuse collectPrintParts, split baseplates/spacers to Slant's 220 mm part limit, exclude unsplittable parts with warnings, and generate deduped STLs client-side; a new Netlify Function (`/api/slant-quote`) proxies Slant 3D's public MCP quote flow (materials, per-part upload with quantities, set quantity, shipping rating, Stripe checkout link) with hostile-input validation, per-IP rate limits, address redaction in errors, and no storage. Customer pays Slant directly; labels/magnets/assembly excluded in copy. Analytics: slant_quote_started/received/checkout_clicked counts only. Privacy page and llms.txt disclose the flow.
## 2026-12-26, MCP analytics + send_feedback (F48, issue #247)

Verdict: no client perf change possible — analytics code ships only in the Netlify Function, plus static llms.txt/privacy text, so the client bundle is unchanged from trunk. Parity unchanged at 93.0% (F48 stays ✅). The MCP endpoint now emits PostHog's canonical MCP analytics events directly from the function (`$mcp_initialize`, `$mcp_tools_list`, `$mcp_tool_call`, `$mcp_unknown_tool`, `$exception` on failure) with tool name, declared input field names only, success/failure, and duration — never argument values, results, share links, or client addresses, person profiles disabled — and advertises a virtual `send_feedback` tool (missing_capability/issue/praise/other + sentiment, 2,048-char text caps) captured as `$mcp_feedback` for PostHog's MCP analytics and Missing capabilities views. Direct capture was chosen over the `@posthog/mcp` SDK, which captures parameter/response values by default and would add two dependencies; no separate `get_more_tools` tool, since `missing_capability` feedback is that channel. Sending is fire-and-forget (waitUntil where available, 2 s bounded otherwise) and never changes a tool response. Bundle delta: client bundle unchanged from trunk; no new dependencies.

## 2026-12-28, baseplate magnet and screw holes (F17)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 93.0% (46 ✅ + 1 🟡 / 50) | 93.0% |
| Lighthouse perf | 84 / 80 | 79 / 84 |
| TTI | 3578 / 3424 ms | 3676 / 3471 ms |
| Input-to-preview (median) | 36.6 / 41.6 ms | 38.6 / 36.4 ms |
| Layout task | 4 steps, 541 / 520 ms | 4 steps, 544 / 540 ms |
| Export task | supported | supported |
| Share task | 1 click, 72 / 85 ms | 1 click, 68 / 83 ms |

Verdict: no credible regression past noise — Lighthouse flips sign between pairs (84/80 vs 79/84), TTI and layout favor the branch in both pairs, and input-to-preview and share offsets flip or sit inside the bands seen this week. Parity unchanged at 93.0% (F17 stays ✅); two mutually exclusive Bin options switches add magnet holes or screw holes to baseplates by putting a solid floor slab under the open 5 mm frame (magnet thickness + 0.5 mm with an underside pocket centered under each cell at the configured magnet size, aligned with our bin magnet pockets and explicitly not the standard 8 mm positions, or a 2.5 mm slab with a Ø3.2 mm hole and Ø6 mm countersink per cell for a flush M3 flat head), so the plate gets taller, bins sit higher in the print plan and 3D view, and spacers stay 5 mm; mesh, estimates, labels, stems, keys, test-fit part, order-printed splits, download README, and analytics follow it, it persists locally (`gridfinity_baseplateMagnets`/`gridfinity_baseplateScrews`), snapshots and layout JSON carry it with legacy defaults and magnets winning when both are on, and share links exclude it. Non-major Dependabot bumps folded in: vite 8.4.6, @vitejs/plugin-react 6.4.0, globals 17.15.1, @supabase/supabase-js 2.121.0, lucide-react 1.96.0, posthog-js 1.467.13, react-resizable-panels 4.28.1; three 0.188 and the deferred majors in #251/#252/#253 remain. No URL or share-format change. Bundle delta: index chunk 334,901 → 338,170 B (+0.98%, baseplate-hole UI/settings); exportFiles chunk 33,835 → 34,734 B (+2.66%); gridfinityMesh chunk 19,513 → 23,254 B (+19.2%, floored mesh, lazy); posthog module.slim chunk 167,924 → 173,101 B (+3.08%, posthog-js bump); 3D chunk 914,163 → 914,342 B (+0.02%); CSS and ui-vendor unchanged.

## 2026-12-29, defect-fix bundle (spacerless 4.0 mm export crash + copy consistency)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 93.0% (46 ✅ + 1 🟡 / 50) | 93.0% |
| Lighthouse perf | 81 / 81 | 83 / 81 |
| TTI | 3578 / 3486 ms | 3502 / 3639 ms |
| Input-to-preview (median) | 55.1 / 40.4 ms | 48.9 / 42.1 ms |
| Layout task | 4 steps, 552 / 559 ms | 4 steps, 541 / 550 ms |
| Export task | supported | supported |
| Share task | 1 click, 76 / 85 ms | 1 click, 82 / 76 ms |

Verdict: no credible regression past noise — TTI, input-to-preview, and share flip sign or overlap between pairs, and the layout offset (+11/+9 ms) sits inside the band this metric has shown all week on a diff that only corrects labels and a mesh edge case. Parity unchanged at 93.0%; a spacerless extension ledge of exactly 4.0 mm (the baseplate corner radius, e.g. a 340 mm drawer leaving 8 × 42 + 4.0 mm) no longer duplicates outline seam points onto the plate corner, which previously made Download files throw a degenerate-triangle error — the fix omits the seam point that lands exactly on the corner, on either axis, with the magnet/screw floor on or off and on half-size cells, verified closed-manifold with analytic volume. The stacked-bin height copy in bin details now includes the floored baseplate slab (7.5 mm total at the default magnet size instead of the bare 5 mm frame), matching the print plan, and Parts-to-print baseplate and half-size rows carry the same magnet/screw suffix as the print plan (spacer and bin rows unchanged). Non-major Dependabot fold-in: @typescript-eslint/eslint-plugin and @typescript-eslint/parser 8.77.0 only; the deferred majors in #251 (eslint 10), #255 (@eslint/js 10, jsdom 31, TypeScript 7), and #256 (resolvers 7, fiber 9, stripe 8, framer 15, html-to-image 2, three 0.188 deferred with fiber 9) remain. No URL, share-format, or storage change. Bundle delta: index chunk 338,170 → 338,470 B (+0.09%, suffix/slab copy); gridfinityMesh chunk 23,254 → 23,248 B (−0.03%); exportFiles chunk unchanged at 34,734 B; CSS and vendor chunks unchanged.

## 2026-12-30, rotate placed bin (F6)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 93.0% (46 ✅ + 1 🟡 / 50) | 93.0% |
| Lighthouse perf | 83 / 79 | 79 / 80 |
| TTI | 3503 / 3654 ms | 3760 / 3567 ms |
| Input-to-preview (median) | 52.1 / 50.9 ms | 32.4 / 50.1 ms |
| Layout task | 4 steps, 543 / 559 ms | 4 steps, 544 / 573 ms |
| Export task | supported | supported |
| Share task | 1 click, 74 / 68 ms | 1 click, 78 / 78 ms |

Verdict: no credible regression past noise — Lighthouse and TTI flip sign between pairs, layout and share favor the branch in both pairs, and the input-to-preview offset in pair 1 (+19.7 ms) collapses to +0.8 ms in pair 2 while trunk itself swings 32.4 → 50.1 ms between pairs. Parity unchanged at 93.0% (F6 stays ✅); a placed bin now rotates in one click — the Rotate button in bin details or the R key on a focused bin swaps its width and depth at the top-left anchor, shifting the anchor by whole cells when the rotated bin would leave the tiles and refusing with a "No room to rotate this bin" toast when every nearby spot overlaps another bin or hits an obstacle or corner cutout. Stacked-layer footprints and offsets swap columns/rows and X/Y on all four stacked layers (absent fields stay absent and inherit the rotated footprint), divider positions complement (25% becomes 75%) so compartments rotate with the bin and the print-plan stem follows, square bins are a no-op, and undo/redo covers the rotation. No URL, share-format, or storage change. Non-major Dependabot fold-in: @tanstack/react-query 5.108.9 → 5.108.10 only; the deferred majors in #255, #258, and #259 remain. Bundle delta: index chunk 338,470 → 338,926 B (+0.13%, Rotate button/key handling); format chunk 36,599 → 38,168 B (+4.29%, rotateBin helper); exportFiles chunk 34,734 → 34,739 B (+0.01%); CSS and vendor chunks unchanged.

## 2026-12-31, custom-pitch advisor (F11)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 94.0% (46 ✅ + 2 🟡 / 50) | 93.0% |
| Lighthouse perf | 79 / 79 | 81 / 81 |
| TTI | 3455 / 3694 ms | 3475 / 3647 ms |
| Input-to-preview (median) | 38.2 / 44.9 ms | 47.2 / 36.4 ms |
| Layout task | 4 steps, 567 / 580 ms | 4 steps, 537 / 576 ms |
| Export task | supported | supported |
| Share task | 1 click, 78 / 69 ms | 1 click, 82 / 73 ms |

Verdict: no credible regression past noise — the Lighthouse offset (−2 in both pairs) sits inside the 79–83 band this metric has shown all week, TTI and input-to-preview flip sign between pairs, share favors the branch in both pairs, and the layout offset collapses from +30 ms in pair 1 to +4 ms in pair 2. Parity 93.0% → 94.0% (F11 ❌→🟡); a Custom pitch advisor card under the results searches pitches from 39.0 to 45.0 mm in 0.1 mm steps for the entered drawer size, scoring each by waste-area fraction plus half its relative deviation from 42 mm (ties toward 42 mm, then the smaller pitch), and shows the best pitch against the 42 mm baseline — grid columns × rows, leftover mm per axis, and waste % for both (500 × 400 mm advises 44.4 mm, 11 × 9, 11.6 × 0.4 mm leftover, 2.4% waste versus 12.7% at 42 mm; an exact-fit 378 × 294 mm drawer keeps 42.0 mm at 0.0% waste). It is planning only and says so in the UI: generated baseplates, bins, and exports remain on the standard 42 mm grid, parts, stems, and counts are unchanged, and custom-pitch generation remains open. Nothing is persisted or shared, and there is no URL, share-format, or storage change. Non-major Dependabot fold-ins: minimatch 11.0.19 → 11.0.31 (dev, #261) and @tanstack/react-query 5.108.10 → 5.108.11; the deferred majors in #255, #258, and #259 remain. Bundle delta: index chunk 338,926 → 341,552 B (+0.77%, advisor card and search); all other chunks unchanged.

## 2027-01-01, MCP advise_pitch tool (F11)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 94.0% (46 ✅ + 2 🟡 / 50) | 94.0% |
| Lighthouse perf | 81 / 79 | 80 / 78 |
| TTI | 3520 / 3654 ms | 3777 / 3503 ms |
| Input-to-preview (median) | 47.9 / 39.7 ms | 44.1 / 54.4 ms |
| Layout task | 4 steps, 598 / 572 ms | 4 steps, 611 / 578 ms |
| Export task | supported | supported |
| Share task | 1 click, 72 / 79 ms | 1 click, 84 / 77 ms |

Verdict: no credible regression past noise — Lighthouse and layout favor the branch in both pairs, TTI, input-to-preview, and share flip sign between pairs, and the new tool ships only in the Netlify Function. Parity unchanged at 94.0% (F11 stays 🟡); the MCP server gains a sixth tool, `advise_pitch`, exposing yesterday's custom-pitch advisor to agents: drawer width/depth in inches or mm (validated exactly like `plan_drawer`) returns the best pitch from 39.0 to 45.0 mm in 0.1 mm steps against the standard 42 mm baseline — pitch, grid columns × rows, leftover mm per axis, and waste % for both, plus `improves` and the explicit planning-only note that generated baseplates, bins, and exports remain on the standard 42 mm grid (500 × 400 mm advises 44.4 mm, 11 × 9, 2.42% waste versus 12.68% at 42 mm; an exact-fit 378 × 294 mm drawer keeps 42.0 mm with `improves: false`). The advisor is hardened with a non-finite-input guard and a test pinning the deviation-penalty coefficient (a 210 × 360 mm drawer keeps 42 mm only because the penalty outweighs the lower waste at 40 mm). llms.txt, docs/agent-format.md, and the initialize instructions document the tool; `send_feedback` accepts it as a `tool_name`. No UI, URL, share-format, or storage change, and custom-pitch generation remains open. Non-major Dependabot fold-ins: js-yaml 4.3.2 → 4.3.3 (dev, #263) and @tanstack/react-query 5.108.11 → 5.109.0 (from #259); the deferred majors in #255, #258, and #259 remain. Bundle delta: index chunk 341,552 → 341,592 B (+0.01%, the advisor non-finite guard and the react-query patch); all other chunks unchanged.

## 2027-01-02, true-clockwise rotate internals (F6)

Branch vs trunk measured back-to-back on the same box, local preview (`node scripts/measure.mjs --n=15 --lh=3`, two pairs, second reversed).

| Metric | Branch (pair 1 / pair 2) | Trunk (pair 1 / pair 2) |
| --- | --- | --- |
| Parity | 94.0% (46 ✅ + 2 🟡 / 50) | 94.0% |
| Lighthouse perf | 81 / 81 | 80 / 81 |
| TTI | 3687 / 3537 ms | 3588 / 3547 ms |
| Input-to-preview (median) | 45.7 / 49.0 ms | 54.6 / 48.0 ms |
| Layout task | 4 steps, 578 / 557 ms | 4 steps, 566 / 566 ms |
| Export task | supported | supported |
| Share task | 1 click, 76 / 75 ms | 1 click, 80 / 76 ms |

Verdict: no regression past noise — Lighthouse matches or favors the branch in both pairs, and TTI, input-to-preview, layout, and share deltas flip sign or sit within run noise; the diff only changes rotate internals, a path the measured tasks do not exercise. Parity unchanged at 94.0% (F6 stays ✅, corrected): rotate now turns each stacked layer's footprint true-clockwise within its parent layer — offset (ox, oy) with size (w, h) in a (W, D) parent becomes (D − oy − h, ox) with size (h, w) — instead of transposing offsets, which mirrored corner-offset stacked layers; absent footprint fields stay absent (inheriting the rotated parent) except a clockwise offset that must materialize to stay correct. Square bins no longer no-op: asymmetric stacked layers and divider positions rotate in place at the same anchor, while a truly symmetric square bin still returns untouched. Divider positions keep the existing complement. No URL, share-format, or storage change. Non-major Dependabot fold-ins: @typescript-eslint/eslint-plugin and @typescript-eslint/parser 8.77.0 → 8.79.0, posthog-js 1.467.13 → 1.467.15, and react-resizable-panels 4.28.1 → 4.28.2 (partial fold-ins from #265/#266; their deferred majors remain, as does #255). Bundle delta: format chunk 38,168 → 40,051 B (+1,883 B, the clockwise layer transform and square-bin comparison); index chunk unchanged at 341,592 B and all other chunks unchanged.
