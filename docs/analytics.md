# Analytics

Product analytics run through PostHog (`src/services/analytics.ts`). They are
off unless a project token is set at build time, and they need no cookie
banner: PostHog runs in cookieless mode with in-memory persistence, sets no
cookies, never builds person profiles, and is never loaded when Do Not Track
or Global Privacy Control is on, or in an automated browser. Only the named
events below are sent: no autocapture, session replay, heatmaps, surveys,
feature flags, or external scripts.

## What is never sent

Bin contents, layout names, and the share-link payload are never sent, and
`share=` is stripped from every URL before an event leaves the browser. No
event carries a file name, a file size, a layout payload, typed text, or an
error message — `download_error` carries only a coarse kind (`timeout`,
`aborted`, `failed`). The layout summary is six numbers and labels:
`drawer_width_mm`, `drawer_depth_mm`, `units`, `printer`, `drawers`, and
`bins` (a count).

## Events

| Event | Sent when | Properties |
| --- | --- | --- |
| `$pageview`, `$pageleave` | The page opens or closes | PostHog's standard browser, screen, and referrer properties |
| `layout_created` | The first change to the layout in a visit | `change`: `drawer_size`, `printer`, `grid`, `drawer_count`, `bin_options`, `bins`, `obstacles`, or `corner_cutouts` |
| `layout_edited` | Each later change, at most once per 2 seconds for each kind of change | `change` |
| `bins_added` | Bins are drawn, added, filled, or duplicated | `count` (bins added), `total` |
| `preview_3d_opened` | The 3D preview opens | none |
| `layout_saved` | A layout is saved on the device | layout summary |
| `layout_loaded` | A saved layout, example, import, or share link is opened | layout summary, `source` (`saved`, `share_link`, `example`, or `import`) |
| `layout_shared` | A share link is created | layout summary |
| `share_copied` | The share link actually reaches the clipboard | none |
| `share_opened` | A visit opens with a `?share=` link that parses | none |
| `example_selected` | An example layout is loaded | `example`: the example id (`kitchen-utensils`, `screws-fasteners`, `desk-tools`, `craft-sewing`) |
| `preset_selected` | A drawer preset is picked | `preset`: the preset id (`ikea-alex`, `husky-52-full-length`, `husky-52-right-hand`, `husky-52-left-large`) |
| `export_format_selected` | A standalone export format is chosen | `format`: `json` (layout JSON download) or `csv` (print-plan CSV download) |
| `download_error` | The print-files download fails | `format`: `zip` (the bundled download), `error`: `timeout`, `aborted`, or `failed` |
| `pwa_installed` | The app is installed from the browser (`appinstalled`) | none |
| `pwa_offline_state` | Connectivity changes while the app is open | `online`: `true` or `false` |
| `files_downloaded` | The print files download | layout summary, `baseplates`, `spacers`, `parts`, `prints`, `skipped_bins`, `formats`, `test_fit`, `label_tabs`, `dividers`, `lids`, `magnets`, `screws`, `scoop`, `vase_mode`, `connectors`, `baseplate_magnets`, `baseplate_screws`, `stack_bins`, `laser_cut`, `foam_sheet` |
| `labels_printed` | Bin labels are sent to the printer | `labels`, `style` |

### Export formats

The Download files button ships one zip, so there is no per-format choice to
count there. Instead `files_downloaded` carries `formats`, the formats the
bundle held: `stl` and `step` when it holds parts, `3mf` when it holds print
plates, and always `dxf` and `svg` for the to-scale layout plans. The standalone
format choices today are the layout JSON download and the print-plan CSV
download, which fire `export_format_selected` with `format: json` and
`format: csv` respectively. If a per-format download menu
is added later, it should fire `export_format_selected` with `stl`, `3mf`,
`dxf`, `svg`, or `step` for the format the person picks.

## The funnel

The funnel is `pageview` → `layout_created` → `bins_added` →
`files_downloaded`: a visit that opens the planner, changes the layout, adds
bins, and downloads print files. In PostHog, build it as a Funnels insight
with those four steps in order, over the last 30 days, and read the
conversion at each step.

Break it down to find where people stall:

- **Referrer** — break any step down by `$referrer` (or `$referring_domain`)
  to compare search, social, and direct visits. A step that converts well
  from one referrer and badly from another is an onboarding problem for that
  audience, not a product problem.
- **Device** — break down by `$device_type`, `$browser`, and `$os` to find
  mobile or browser-specific drop-off. The planner is a desktop-first tool,
  so a mobile-heavy referrer converting poorly at `bins_added` is expected
  and not a defect by itself.
- **Printer** — break `files_downloaded` down by its `printer` property to
  see which printers people actually plan for. Filter `layout_created` to
  `change = printer` to count how often people change printer on a new
  layout — that counts printer changes, not which printer they picked
  (`layout_created` carries no printer name).

Supporting reads, all from the same events:

- **Share loop** — `share_copied` ÷ `layout_shared` is the copy success rate;
  `share_opened` ÷ `share_copied` (same period, not joined) is the rough
  share-through rate. A `share_opened` with no later `layout_created` is a
  visit that looked and left.
- **Examples and presets** — `example_selected` and `preset_selected`,
  broken down by their `example` / `preset` property, show which starting
  points people actually use. A preset nobody picks is a candidate for
  replacement, not for removal without asking.
- **Download health** — `download_error` ÷ `files_downloaded` is the failure
  rate. Break `download_error` down by `error` to separate timeouts (slow
  generation) from aborts (the person cancelled) and plain failures.
- **PWA** — `pwa_installed` counts installs; `pwa_offline_state` with
  `online: false` counts visits that kept working offline. Both are
  small-number signals: the PWA exists for workshop Wi-Fi, not for growth.

## Proxy fallback

Production sends events through the reverse proxy at
`https://stats.gridfinitylayout.com` (the `POSTHOG_HOST` build variable).
Before initializing PostHog against a configured proxy host, the app probes
it with a `HEAD` request for `/static/array.js`. If the probe cannot reach
the host, or takes longer than 3 seconds, initialization retries once
against `https://us.i.posthog.com` directly. The fallback keeps the same
privacy settings (cookieless, memory-only, `person_profiles: never`) — only
the host changes. When no proxy host is configured, the app initializes
against `https://us.i.posthog.com` with no probe. A failed probe costs one
retry and no events: events tracked while PostHog is loading are queued (up
to 100) and flushed once it starts.

## Verifying the new events after a deploy

Open the site with Do Not Track off, pick a preset, load an example, copy a
share link, download the layout JSON, and download the print files, then
look in PostHog → Activity for `preset_selected`, `example_selected`,
`share_copied`, `export_format_selected`, and `files_downloaded` with its
`formats` list. The production smoke check runs in an automated browser, so
it sends nothing and cannot verify these events.
