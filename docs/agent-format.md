# Agent format: MCP server, share links, and layout JSON

This document describes the machine-readable surfaces Gridfinity Layout
offers agents, grounded in the code that reads and writes them: an MCP
server for planning, plus the share-link and layout-JSON formats.

## MCP server (`POST /mcp`)

`https://gridfinitylayout.com/mcp` is a stateless streamable-HTTP MCP
endpoint (JSON-RPC POST; `GET` returns 405 because there is no server-sent
event stream). No account or API key; CORS is open for browser agents.
Protocol versions 2025-06-18, 2025-03-26, and 2024-11-05 are accepted.
Requests are capped at 64 KiB and rate-limited per client IP. Planning
inputs are processed to compute the answer and are not stored; tool calls
are counted in PostHog MCP analytics as described below. Sources:
`netlify/functions/mcp.mts`, `src/mcp/handler.ts`, `src/mcp/tools.ts`,
`src/mcp/analytics.ts`.

Tools:

- `plan_drawer` — `drawer_width` and `drawer_depth` (interior size), `unit`
  (`"in"` default, or `"mm"`), optional `printer` preset name or
  `custom_printer` (`x_mm`/`y_mm`/`z_mm`), `num_drawers` (1–100),
  `use_half_size`, `prefer_half_size`, `prefer_uniform_baseplates`, and
  optional `bins` (at most 200; `x`/`y`/`width`/`depth` in 21 mm half-grid
  steps, `height` in 7 mm height units, optional `label`). Returns the grid
  size and remainders, baseplate/spacer counts per drawer and in total
  (baseplate keys are width × depth in grid cells, spacer keys are
  millimetres), warnings for placed bins that do not fit the printer, and a
  `share_url` in the format below. The plan is computed by the same
  `calculateGrids` the planner uses.
- `bin_dimensions` — `width_units`/`depth_units` (multiples of 0.5) and
  `height_units` (2–20); returns nominal and printed outer millimetres.
- `printer_fit` — bin size in units plus `printer` or `custom_printer`;
  returns `fits_bed` (rotation and 45° diagonal placement included, same
  clearance as the print plan), `fits_height`, and `max_bin_height_units`.
- `list_printers` — every printer preset name with its bed size in
  millimetres.
- `advise_pitch` — `drawer_width` and `drawer_depth` (interior size) and
  `unit` (`"in"` default, or `"mm"`), validated like `plan_drawer`.
  Returns the drawer size in mm and inches, `best` (the advised pitch from
  39.0–45.0 mm in 0.1 mm steps, scored by waste-area fraction plus half
  the relative deviation from 42 mm) and `baseline_42mm`, each with
  `pitch_mm`, `columns`, `rows`, `leftover_width_mm`,
  `leftover_depth_mm`, and `waste_percent`, plus `improves` and a
  planning-only note: generated baseplates, bins, and exports remain on
  the standard 42 mm grid, and custom-pitch generation is not offered. A
  drawer smaller than one 39 mm cell on either axis is an error.
- `send_feedback` — agent feedback for the developers: `feedback_type`
  (`missing_capability`, `issue`, `praise`, or `other`) and `summary` are
  required; optional `details`, `friction_points`,
  `suggested_improvement` (each at most 2,048 characters), `tool_name`,
  and `sentiment` (`positive`, `neutral`, `negative`, or `mixed`). It
  records the report and returns an acknowledgement; it does not add or
  change tools. There is no separate `get_more_tools` tool:
  `missing_capability` feedback is the missing-capability channel.

MCP analytics: the endpoint emits PostHog's canonical MCP analytics
events (`$mcp_initialize`, `$mcp_tools_list`, `$mcp_tool_call`,
`$mcp_unknown_tool`, `$exception` on failure, and `$mcp_feedback` for
`send_feedback`, which never also emits `$mcp_tool_call`) from the
function, using the site's public PostHog project token from the
`POSTHOG_KEY`/`POSTHOG_HOST` environment. Events carry the tool name,
declared input field names (`$mcp_input_keys`; undeclared names are
recorded as `[redacted]`), success or failure, duration, protocol
version, and the client name/version/user-agent the client volunteers.
Argument values, results, share links, bin labels, and client addresses
are never sent, and person profiles are disabled. Feedback text is the
one exception: it is stored as feedback, so agents are told to leave out
personal or sensitive details. Analytics sending is fire-and-forget and
never changes a tool response.

Sources: `src/utils/shareLayout.ts` (`SHARE_VERSION`, `MAX_SHARE_PARAM_LENGTH`,
`LONG_SHARE_PARAM_LENGTH`), `src/utils/layoutFile.ts`
(`LAYOUT_FILE_FORMAT`, `LAYOUT_FILE_VERSION`, `LAYOUT_FILE_MAX_BYTES`),
`src/utils/savedLayouts.ts` (`SavedLayoutSnapshot`, `sanitizeSnapshot`),
`src/utils/bins.ts` (`sanitizeBins`), `src/types/gridfinity.ts` (`Bin`).

## Share links (`?share=`)

The planner's "Copy share link" button produces a URL of the form
`https://gridfinitylayout.com/?share=<payload>`, built by
`buildShareUrl` in `src/utils/shareLayout.ts`.

### Encoding

- `<payload>` is the JSON payload below, encoded with base64url (URL-safe
  base64: `+` becomes `-`, `/` becomes `_`, trailing `=` padding stripped).
- The payload's `v` field is the format version. The writer emits
  `SHARE_VERSION = 2`. The reader accepts `v: 1` and `v: 2` and rejects
  anything else. A version 1 payload carries no bins.
- The encoded parameter is at most `MAX_SHARE_PARAM_LENGTH = 16000`
  characters; anything longer is rejected on decode.
- If the label-carrying encoding would exceed `LONG_SHARE_PARAM_LENGTH =
  8000` characters, the writer re-encodes the same bins without labels.

### Payload fields

All field names are the exact keys `encodeShareSettings` writes and
`decodeShareSettings` reads. There are no long-form aliases.

| Key | Type | Meaning |
| --- | --- | --- |
| `v` | number | Format version. `2` (current). |
| `dw` | number | Drawer width in inches (the planner's internal unit; `mm` only picks the display unit), greater than 0 and at most 200. |
| `dh` | number | Drawer depth in inches, greater than 0 and at most 200. |
| `p` | string | Selected printer: a named preset from `printerSizes`, or `"Custom Printer"`. |
| `c` | object, optional | Custom printer size, present only when `p` is `"Custom Printer"`. `{ x, y, z }`, each greater than 0 and at most 2000, plus an optional `exclusionZone` with any of `front`, `back`, `left`, `right`, each 0 to 1000. |
| `hs` | boolean | Half-size bins enabled. |
| `ph` | boolean | Prefer half-size baseplates. Never true together with `hs`. |
| `ub` | boolean | Prefer uniform baseplates. |
| `n` | number | Number of drawers, an integer from 1 to 100. Defaults to 1 when absent. |
| `mm` | boolean | Millimetres are the active unit (as opposed to inches). |
| `b` | array, optional | Placed bins, at most 1000 entries. Absent means no bins. |

### Bin tuples

Each entry of `b` is an array `[x, y, width, depth, height]` with an
optional sixth element, the bin `label`:

- `x`, `y`: bin position in half-grid steps (one step is 21 mm), integers
  from 0.
- `width`, `depth`: bin footprint in half-grid steps, integers from 1.
- `height`: bin height in Gridfinity units, an integer from 2 to 20.
- `label`: optional string, at most 60 characters. The writer omits it for
  unlabeled bins and drops all labels when the payload would exceed 8000
  characters (see above).

On decode, bins get generated ids (`shared-1`, `shared-2`, ...) and their
millimetre coordinates are `steps * 21`.

### Decode rejections

`decodeShareSettings` returns null (the link is ignored) when the parameter
is missing, longer than 16000 characters, contains characters outside
`[A-Za-z0-9_-]`, is not valid base64url JSON, has an unsupported `v`, has
an out-of-range drawer size, names an unknown printer, has an invalid
custom printer size, has both `hs` and `ph` true, has a non-integer or
out-of-range `n`, or has a malformed bin tuple. Unknown extra keys are
ignored; missing optional keys take the defaults above.

### What share links do NOT carry

A share link carries only the drawer size, the printer, the five grid
flags (`hs`, `ph`, `ub`, `n`, `mm`), and the placed bins' positions,
footprints, heights, and labels. It does not carry any of the following,
even though the planner stores them locally and layout JSON carries them:

- Drawer obstacles (`obstacles`) and corner cutouts (`cornerCutouts`).
- Print-plan switches: test fit, label tabs, divider count, lids, magnet
  holes and magnet size, screw holes, scoop, vase mode, baseplate connectors,
  magnet holes in baseplates, screw holes in baseplates, stack
  identical bins, spacerless fitting, laser-cut bins and thickness, foam
  sheet and thickness.
- Estimate settings (material, price per kg, flow rate).
- Per-bin detail: divider positions (`dividerPositions`), holder presets
  (`holder`), foam pocket depth (`foamPocketDepthMm`), stacked height and
  stacked label (`stackedHeight`, `stackedLabel`), third stacked height
  and label (`stackedThirdHeight`, `stackedThirdLabel`), fourth stacked
  height and label (`stackedFourthHeight`, `stackedFourthLabel`), fifth
  stacked height and label (`stackedFifthHeight`, `stackedFifthLabel`),
  the
  stacked footprint and offset (`stackedColumns`, `stackedRows`,
  `stackedOffsetX`, `stackedOffsetY`), the third stacked footprint and
  offset (`stackedThirdColumns`, `stackedThirdRows`,
  `stackedThirdOffsetX`, `stackedThirdOffsetY`), the fourth stacked
  footprint and offset (`stackedFourthColumns`, `stackedFourthRows`,
  `stackedFourthOffsetX`, `stackedFourthOffsetY`), and the fifth stacked
  footprint and offset (`stackedFifthColumns`, `stackedFifthRows`,
  `stackedFifthOffsetX`, `stackedFifthOffsetY`).

A layout opened from a share link therefore loses exactly that state; use
layout JSON (below) for a lossless transfer.

## Layout JSON files

"Download layout JSON" exports a `.json` file and "Import layout file"
reads one back. Both go through `src/utils/layoutFile.ts`; the snapshot
inside is validated by `sanitizeSnapshot` in `src/utils/savedLayouts.ts`.

### Envelope

```json
{
  "format": "gridfinitylayout",
  "version": 1,
  "name": "Workshop",
  "exportedAt": "2026-11-27T12:00:00.000Z",
  "snapshot": { "...": "..." }
}
```

- `format` must be exactly `"gridfinitylayout"` and `version` exactly `1`
  (`LAYOUT_FILE_FORMAT`, `LAYOUT_FILE_VERSION`); anything else is rejected.
- `name` is the layout name, trimmed and capped at 200 characters; an
  empty name falls back to a generated default name.
- `exportedAt` is an ISO 8601 timestamp written at export time; it is not
  read back.
- The whole file is at most `LAYOUT_FILE_MAX_BYTES = 1 MiB`; anything
  larger is rejected before parsing.

### Snapshot fields (`SavedLayoutSnapshot`)

The `snapshot` object holds the full layout state. Every field is
sanitized on import (out-of-range values are clamped or dropped to
defaults; unknown fields are ignored), so a hand-written file that
passes `sanitizeSnapshot` is a valid layout.

| Field | Type | Meaning |
| --- | --- | --- |
| `drawerSize` | `{ width, height }` | Drawer size in inches (the planner's internal unit; `useMm` only picks the display unit). |
| `selectedPrinter` | string | Named printer preset, or `"Custom Printer"`. |
| `useHalfSize` | boolean | Half-size bins enabled. |
| `preferHalfSize` | boolean | Prefer half-size baseplates. |
| `preferUniformBaseplates` | boolean | Prefer uniform baseplates. |
| `numDrawers` | number | Number of drawers. |
| `useMm` | boolean | Millimetres are the active unit. |
| `customPrinterSize` | `{ x, y, z, exclusionZone? }` | Custom printer dimensions. |
| `bins` | `Bin[]` | Placed bins, full records (below). |
| `obstacles` | `Obstacle[]` | Drawer keep-out zones (`{ id, x, y, width, depth }`). |
| `cornerCutouts` | `CornerCutout[]` | Drawer corner cutouts (`{ corner, width, depth }`). |
| `testFit` | boolean | Test-fit mode. |
| `labelTabs` | boolean | Label tabs on bins. |
| `dividerCount` | number | Dividers per bin (0-3). |
| `lids` | boolean | Lids for bins. |
| `magnets` | boolean | Magnet holes in bins. |
| `magnetDiameter` | number | Magnet diameter in mm (4-8, 0.5 steps, default 6; pocket is diameter + 0.2 mm). |
| `magnetThickness` | number | Magnet thickness in mm (1-3, 0.5 steps, default 2; pocket depth). |
| `screws` | boolean | Screw holes in bins. |
| `scoop` | boolean | Scoop in bins. |
| `vaseMode` | boolean | Vase-mode bins. |
| `connectors` | boolean | Connectors between baseplates. |
| `baseplateMagnets` | boolean | Magnet holes in baseplates: a solid floor under the frame with a magnet pocket centered under each cell (uses `magnetDiameter`/`magnetThickness`); mutually exclusive with `baseplateScrews`, magnets win if both are true. Legacy default false. |
| `baseplateScrews` | boolean | Screw holes in baseplates: a solid 2.5 mm floor under the frame with a countersunk M3 hole centered in each cell; mutually exclusive with `baseplateMagnets`. Legacy default false. |
| `stackBins` | boolean | Stack identical bins in the 3MF packer. |
| `spacerless` | boolean | Spacerless fitting. |
| `laserCut` | boolean | Laser-cut bins. |
| `laserThickness` | number | Laser-cut material thickness in mm. |
| `foamSheet` | boolean | Foam insert sheet. |
| `foamThickness` | number | Foam thickness in mm. |
| `estimateSettings` | `{ material, priceUsdPerKg, flowMm3PerS }` | Print estimate settings. |

### Bin records

Each entry of `snapshot.bins` is a full `Bin` (`src/types/gridfinity.ts`,
validated by `sanitizeBins` in `src/utils/bins.ts`):

- Required: `id` (string), `x`, `y`, `width`, `depth` (millimetres),
  `height` (Gridfinity units, clamped to 2-20), `label` (string, capped at
  60 characters).
- Optional, carried only by layout JSON and saved layouts, never by share
  links: `dividerPositions` (array of fractions strictly between 0 and 1),
  `holder` (one of `aa`, `aaa`, `18650`, `21700`, `bits`, `pens`, `sd`,
  `microsd`, `cards`, `cr2032`, `usb`), `foamPocketDepthMm`,
  `stackedHeight`, `stackedLabel`, `stackedThirdHeight`,
  `stackedThirdLabel` (the third layer is valid only when `stackedHeight`
  is present; an orphan third layer is dropped on import),
  `stackedFourthHeight`, `stackedFourthLabel` (the fourth layer is valid
  only when `stackedThirdHeight` is present; an orphan fourth layer is
  dropped on import), `stackedFifthHeight`, `stackedFifthLabel` (the
  fifth layer is valid only when `stackedFourthHeight` is present; an
  orphan fifth layer is dropped on import),
  `stackedColumns`, `stackedRows`, `stackedOffsetX`, `stackedOffsetY`
  (the stacked bin's footprint and offset in cells of the bin's own cell
  size, 42 mm or 21 mm half-grid; absent means the same footprint as the
  base bin at offset 0, values are clamped to the base footprint on
  import, and the fields are dropped when `stackedHeight` is absent),
  `stackedThirdColumns`, `stackedThirdRows`, `stackedThirdOffsetX`,
  `stackedThirdOffsetY` (the third layer's footprint and its offset
  within the stacked bin, in the same cells; absent means the third
  layer inherits the stacked footprint at offset 0 within it, values are
  clamped to the stacked footprint on import, and the fields are dropped
  when `stackedThirdHeight` is absent), `stackedFourthColumns`,
  `stackedFourthRows`, `stackedFourthOffsetX`, `stackedFourthOffsetY`
  (the fourth layer's footprint and its offset within the third bin, in
  the same cells; absent means the fourth layer inherits the third
  footprint at offset 0 within it, values are clamped to the third
  footprint on import, and the fields are dropped when
  `stackedFourthHeight` is absent), `stackedFifthColumns`,
  `stackedFifthRows`, `stackedFifthOffsetX`, `stackedFifthOffsetY` (the
  fifth layer's footprint and its offset within the fourth bin, in the
  same cells; absent means the fifth layer inherits the fourth footprint
  at offset 0 within it, values are clamped to the fourth footprint on
  import, and the fields are dropped when `stackedFifthHeight` is
  absent).

### Import behaviour

Import loads the file through the same saved-layout snapshot restore as
loading a saved layout, so the imported layout joins the saved-layout list
under its `name`. Hostile or malformed files are rejected (wrong format or
version, oversize, unparseable JSON, or a snapshot that fails sanitization).
