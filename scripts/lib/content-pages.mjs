export const SITE_ORIGIN = "https://gridfinitylayout.com";

export const PAGES = [
  {
    slug: "gridfinity-baseplate-generator",
    label: "Baseplate generator",
    title: "Gridfinity Baseplate Generator — split to fit your print bed | Gridfinity Layout",
    description:
      "Plan Gridfinity baseplates for your drawer: enter the inside dimensions and your printer, and get baseplates split to fit your print bed, with spacers for the leftover space.",
    h1: "Gridfinity baseplate generator",
    intro: [
      "Gridfinity Layout plans the baseplates for a whole drawer at once. Enter the drawer's inside dimensions and pick your 3D printer, and it works out how many 42 mm grid cells fit, how the baseplates split so every piece fits your print bed, and what fills the leftover millimetres at the edges.",
      "Baseplates here are planned as part of a drawer layout rather than as a single standalone plate: the same plan also covers the bins that sit on the grid, so the plate sizes, spacers, and bin positions always agree with each other.",
    ],
    howItWorks: [
      "Measure the inside of your drawer, width and depth, and enter those dimensions in inches or millimetres.",
      "Pick your printer, or enter a custom build volume. Baseplates are split into pieces that fit the usable bed, and you can mark exclusion zones on the bed that pieces must avoid.",
      "Choose how the leftover space is handled: printed spacers, half-size grid cells, or spacerless fitting that extends the edge baseplates by the leftover millimetres.",
      "Download the files: the zip contains STL, 3MF, and STEP files for every distinct part, plus a print plan grouped by plate.",
    ],
    features: [
      "Baseplates split to fit your printer's bed, with bed exclusion zones",
      "Spacers, half-size cells, and spacerless edge fitting for leftover space",
      "Optional connectors between split baseplates: a dovetail tab and matching recess at each seam",
      "Drawer obstacles and corner cutouts trim baseplates and spacers around keep-out zones",
      "STL, 3MF, and STEP files for every distinct part in one download",
      "Rough print time, filament weight, and cost estimates on the print plan",
    ],
    limitations: [
      "This is a drawer planner, not a single-plate designer: baseplate sizes come from your drawer dimensions and printer, so you cannot type in an arbitrary plate size in cells and export just that plate.",
      "Magnet and screw holes are available in bins, not in baseplates.",
    ],
    faqs: [
      {
        q: "How are the baseplates split for my printer?",
        a: "You pick your printer or enter a custom build volume, and the planner splits the drawer-sized grid into baseplate pieces that each fit the usable bed. You can also mark exclusion zones on the bed that the pieces must avoid.",
      },
      {
        q: "What fills the space that is not a whole 42 mm cell?",
        a: "Your choice: printed spacers sized to the leftover millimetres, half-size grid cells, or spacerless fitting, which extends the right and bottom edge baseplates by the leftover amount instead of printing spacers.",
      },
      {
        q: "Can the baseplates work around something already in the drawer?",
        a: "Yes. Drawer obstacles mark rectangular keep-out zones and corner cutouts change the drawer outline; baseplates and spacers are trimmed around them and bins cannot be placed in the blocked cells.",
      },
      {
        q: "What file formats do I get?",
        a: "The download zip contains STL, 3MF, and STEP files for every distinct part, a true-scale SVG and DXF plan of the drawer, and a README describing each part.",
      },
    ],
    ctas: [{ href: "/", label: "Plan baseplates for your drawer" }],
  },
  {
    slug: "gridfinity-bin-generator",
    label: "Bin generator",
    title: "Gridfinity Bin Generator — bins placed in your drawer layout | Gridfinity Layout",
    description:
      "Generate Gridfinity bins as part of a drawer layout: 42 mm grid footprints and unit heights, dividers, scoop fronts, label tabs, lids, magnet and screw holes, and specialty holders.",
    h1: "Gridfinity bin generator",
    intro: [
      "Gridfinity Layout generates the bins for a drawer layout: you place bins on the 42 mm grid inside your drawer dimensions, set each bin's height in Gridfinity units, and download print-ready files for every distinct bin.",
      "Bins are generated from the layout, so identical bins are grouped into one part with a quantity, and the print plan, estimates, and labels all count the same bins you see in the preview.",
    ],
    howItWorks: [
      "Enter your drawer dimensions and printer so the grid and baseplates are planned first.",
      "Place bins on the grid, drag them into position, and set each bin's footprint and height in units.",
      "Turn on the bin options you want: dividers, scoop fronts, label tabs, lids, magnet or screw holes, vase mode, or a specialty holder.",
      "Download the zip with STL, 3MF, and STEP files for every distinct bin, grouped with quantities in the print plan.",
    ],
    features: [
      "42 mm grid footprints with heights in Gridfinity units, including half-size bins",
      "0 to 3 dividers per bin with custom divider positions",
      "Scoop fronts that dip the front wall to half height, and raised label tabs",
      "Flat lids with a locating lip, one per distinct footprint",
      "Magnet pockets and M3 screw holes in bin floors",
      "Vase-mode single-wall bins, and specialty holders for batteries, bits, cards, and pens",
      "Stacked bins: one same-footprint bin carried on another bin's lip, with its own height and contents",
    ],
    limitations: [
      "This is not an arbitrary parametric single-bin designer: bins are placed in a drawer layout on the standard 42 mm grid, so custom wall thicknesses, fillets, and one-off bin shapes are out of scope.",
      "Some options exclude each other; for example, a specialty holder replaces dividers for that bin, and label tabs and scoop fronts cannot combine.",
    ],
    faqs: [
      {
        q: "Can I design one bin with custom dimensions?",
        a: "Not directly. Bins are placed on the standard 42 mm Gridfinity grid inside a drawer layout, with footprints in whole or half cells and heights in units. If you only need one bin, make a small drawer layout and place just that bin.",
      },
      {
        q: "What bin options are available?",
        a: "Dividers with custom positions, scoop fronts, raised label tabs, lids, magnet pockets, screw holes, vase mode, specialty holders for things like AA batteries and SD cards, and a second bin stacked on a bin's lip.",
      },
      {
        q: "Are identical bins grouped for printing?",
        a: "Yes. Bins with the same footprint, height, and options are grouped into one distinct part with a quantity, and the print plan packs them onto plates for your printer.",
      },
      {
        q: "Can bins hold specific items like batteries or bits?",
        a: "Yes. The per-bin Holder option prints pocket grids or card slots inside the bin for AA, AAA, 18650, and 21700 batteries, 1/4 inch bits, pens, SD and microSD cards, CR2032 cells, and USB sticks.",
      },
    ],
    ctas: [{ href: "/", label: "Place bins in your drawer" }],
  },
  {
    slug: "gridfinity-drawer-organizer",
    label: "Drawer organizer",
    title: "Gridfinity Drawer Organizer Planner — layout, bins, and print plan | Gridfinity Layout",
    description:
      "Plan a whole Gridfinity drawer organizer: enter drawer dimensions and your printer, place bins, and download baseplates, spacers, bins, and labels split to fit your print bed.",
    h1: "Gridfinity drawer organizer planner",
    intro: [
      "Gridfinity Layout plans a complete drawer organizer in one pass: baseplates and spacers for the drawer floor, bins placed on the grid with their contents, printed labels, and a print plan that splits everything across plates for your printer.",
      "Start from your own drawer dimensions or from a named example layout, adjust until the preview matches the drawer you want, then download every file in one zip.",
    ],
    howItWorks: [
      "Enter the drawer's inside dimensions and pick your printer, or start from an example layout such as kitchen utensils, screws and fasteners, desk tools, or craft and sewing.",
      "Place bins on the grid, name their contents, and set heights and options like dividers, lids, and label tabs.",
      "Check the 2D and 3D previews and the print plan with rough time, filament, and cost estimates.",
      "Download the zip of STL, 3MF, and STEP files, print the labels, or copy a share link to send the layout to someone else.",
    ],
    features: [
      "Baseplates, spacers, and bins planned together for one drawer",
      "Example layouts for kitchen, screws and fasteners, desk tools, and craft supplies",
      "Saved layouts on this device, shareable layout links, and layout JSON import and export",
      "Drawer obstacles and corner cutouts for drawers that are not plain rectangles",
      "Print plan with plate packing, rough time, filament weight, and cost estimates",
      "Printable bin labels in three styles",
    ],
    limitations: [
      "Layouts are planned for one drawer at a time; a multi-drawer unit is planned drawer by drawer, though you can set a drawer count for repeated identical drawers.",
      "Share links carry the core layout; some local-only options, such as obstacles and foam settings, stay on this device and travel in saved layouts and layout JSON instead.",
    ],
    faqs: [
      {
        q: "What do I need to start?",
        a: "Your drawer's inside width and depth and your printer model. The planner works out the grid, baseplates, and spacers, and you place the bins.",
      },
      {
        q: "Can I share a layout or come back to it later?",
        a: "Yes. Copy a share link to send the layout to someone else, save named layouts on this device, or download the layout as a JSON file and import it again later.",
      },
      {
        q: "What if my drawer is not a plain rectangle?",
        a: "Drawer obstacles mark rectangular keep-out zones inside the drawer and corner cutouts change the outline; baseplates, spacers, and bin placement all respect them.",
      },
      {
        q: "Does it estimate print time and filament?",
        a: "Yes. The print plan shows rough time, filament weight, and cost estimates, and you can set the material, price per kilogram, and print speed behind them.",
      },
    ],
    ctas: [{ href: "/", label: "Plan your drawer organizer" }],
  },
  {
    slug: "ikea-alex-gridfinity",
    label: "IKEA ALEX",
    title: "Gridfinity for IKEA ALEX Drawers — 11.5 × 20.6 in preset | Gridfinity Layout",
    description:
      "Plan a Gridfinity layout for an IKEA ALEX drawer: the preset fills the 11.5 by 20.6 inch interior, then baseplates, spacers, and bins are planned and split for your printer.",
    h1: "Gridfinity for IKEA ALEX drawers",
    intro: [
      "The IKEA ALEX drawer unit is a common home for Gridfinity storage. Gridfinity Layout includes an IKEA ALEX preset that fills the drawer interior dimensions, 11.5 by 20.6 inches, so you can go straight to placing bins.",
      "The preset size is the measured interior of the ALEX drawer, sourced from a published ALEX drawer-dimensions reference. Measure your own drawer before printing if you want to confirm the fit.",
    ],
    howItWorks: [
      "Open the planner with the IKEA ALEX preset and the drawer dimensions are filled in for you.",
      "Pick your printer; baseplates for the 11.5 by 20.6 inch interior are split to fit your print bed.",
      "Place bins on the grid, name their contents, and choose options like dividers, lids, and labels.",
      "Download the zip of STL, 3MF, and STEP files and print the plan plate by plate.",
    ],
    features: [
      "One-click preset for the 11.5 × 20.6 in IKEA ALEX drawer interior",
      "Baseplates split to fit your printer, with spacers or spacerless fitting for the leftover space",
      "Bins with contents, dividers, lids, label tabs, and printable labels",
      "Saved layouts and share links, handy when several ALEX drawers get the same treatment",
      "Print plan with rough time, filament, and cost estimates",
    ],
    limitations: [
      "The preset is one measured interior size. ALEX units and drawers can vary, so measure your drawer and adjust the dimensions if yours differ.",
      "Each drawer is planned separately; identical drawers can reuse a saved layout or a share link.",
    ],
    faqs: [
      {
        q: "What drawer size does the IKEA ALEX preset use?",
        a: "11.5 by 20.6 inches, the measured interior of the IKEA ALEX drawer. The planner fills those dimensions in when you open it with the preset, and you can edit them if your drawer measures differently.",
      },
      {
        q: "How many Gridfinity cells fit in an ALEX drawer?",
        a: "The planner works that out from the 11.5 by 20.6 inch interior and the 42 mm grid, then shows the baseplates, spacers, and leftover space in the preview before you print anything.",
      },
      {
        q: "Will the baseplates fit my printer?",
        a: "Pick your printer or enter a custom build volume and the baseplates are split into pieces that fit the usable bed, with optional connectors at the seams.",
      },
    ],
    ctas: [{ href: "/?preset=ikea-alex", label: "Open the planner with the IKEA ALEX preset" }],
  },
  {
    slug: "husky-tool-chest-gridfinity",
    label: "Husky tool chest",
    title: "Gridfinity for Husky 52-in Tool Chest Drawers | Gridfinity Layout",
    description:
      "Plan Gridfinity layouts for Husky 52-inch tool chest drawers: presets for the 47.6 by 15.8, 13.9 by 15.7, and 31.6 by 15.8 inch drawers, split to fit your printer.",
    h1: "Gridfinity for Husky tool chest drawers",
    intro: [
      "Gridfinity Layout includes presets for the drawers of the Husky 52-inch 18-drawer mobile tool storage chest, so a tool chest drawer can be planned without measuring first: full-length, right-hand, and left-hand large drawers each have their own preset.",
      "The preset sizes come from the Home Depot Canada listing for the Husky 52-inch chest. Measure your own drawers before printing if you want to confirm the fit.",
    ],
    howItWorks: [
      "Open the planner with the preset for the drawer you are organizing and its dimensions are filled in.",
      "Pick your printer; the long full-length drawer especially needs baseplates split across several bed-sized pieces.",
      "Place bins for sockets, bits, drivers, and small parts, with specialty holders where they help.",
      "Download the zip of STL, 3MF, and STEP files and work through the print plan.",
    ],
    features: [
      "Presets for the full-length (47.6 × 15.8 in), right-hand (13.9 × 15.7 in), and left-hand large (31.6 × 15.8 in) drawers",
      "Baseplates split to fit your printer, with optional connectors at the seams",
      "Specialty holders for batteries, 1/4 inch bits, cards, and pens inside bins",
      "Drawer obstacles for keep-out zones, and labels for every bin",
      "Saved layouts so matching drawers reuse one plan",
    ],
    limitations: [
      "The presets cover the three drawer sizes of the Husky 52-inch 18-drawer chest from the Home Depot Canada listing. Other Husky chests need their drawers measured and entered manually.",
      "Each drawer is planned separately; there is no whole-chest view.",
    ],
    faqs: [
      {
        q: "Which Husky drawers have presets?",
        a: "The Husky 52-inch 18-drawer chest: the full-length drawer at 47.6 by 15.8 inches, the right-hand drawer at 13.9 by 15.7 inches, and the left-hand large drawer at 31.6 by 15.8 inches, from the Home Depot Canada listing.",
      },
      {
        q: "The full-length drawer is huge. How does printing work?",
        a: "Baseplates are split into pieces that fit your printer's bed, spacers or spacerless fitting handle the leftover space, and the print plan groups every part by plate with rough time and filament estimates.",
      },
      {
        q: "Can bins hold bits and batteries in place?",
        a: "Yes. The per-bin Holder option prints pocket grids for AA, AAA, 18650, and 21700 batteries and 1/4 inch bits, plus card slots, inside the bin.",
      },
    ],
    ctas: [
      { href: "/?preset=husky-52-full-length", label: "Full-length drawer preset (47.6 × 15.8 in)" },
      { href: "/?preset=husky-52-right-hand", label: "Right-hand drawer preset (13.9 × 15.7 in)" },
      { href: "/?preset=husky-52-left-large", label: "Left-hand large drawer preset (31.6 × 15.8 in)" },
    ],
  },
  {
    slug: "gridfinity-labels",
    label: "Labels",
    title: "Gridfinity Bin Labels — printable label cards in three styles | Gridfinity Layout",
    description:
      "Print labels for your Gridfinity bins from the contents you enter: Paper card, Cullenect 36.4 by 11 mm, and Bin-width slot 25 mm styles, one label per placed bin.",
    h1: "Gridfinity bin labels",
    intro: [
      "Gridfinity Layout prints a label sheet for your drawer: name each bin's contents while you place it, and the Bin labels section turns those names into printable label cards, one per placed bin.",
      "Three label styles cover the common ways labels attach to Gridfinity bins, so the sheet matches the bins you already print.",
    ],
    howItWorks: [
      "Place bins in your drawer layout and enter each bin's contents, such as M3 screws or AA batteries.",
      "Pick a label style: Paper card, Cullenect 36.4 × 11 mm, or Bin-width slot 25 mm.",
      "Print the label sheet; the print view shows only the labels, sized for the style you picked.",
      "Cut the labels out and slot or stick them onto the matching bins.",
    ],
    features: [
      "One label per placed bin, generated from the contents you enter",
      "Paper card style for plain printed cards",
      "Cullenect 36.4 × 11 mm style sized for that label slot",
      "Bin-width slot 25 mm style that spans the bin front",
      "Labels update as you rename bins or change the layout",
    ],
    limitations: [
      "Labels are printed paper cards. The raised label tabs option is different: it prints a tab above the bin's stacking lip as part of the bin itself, and the two can be used together or separately.",
      "Label text comes from the bin contents you type; there is no icon library or barcode support.",
    ],
    faqs: [
      {
        q: "What label styles are supported?",
        a: "Three: Paper card, Cullenect 36.4 by 11 mm, and Bin-width slot 25 mm. Pick the style that matches your bins and the sheet is sized for it.",
      },
      {
        q: "Where does the label text come from?",
        a: "From the contents you enter for each bin in the layout. Rename a bin and its label updates; spacers and baseplates get no labels.",
      },
      {
        q: "What is the difference between labels and label tabs?",
        a: "Labels are printed paper cards you cut out and attach. Label tabs are a bin option that prints a raised tab above the stacking lip as part of the bin. They are separate features and can be combined.",
      },
    ],
    ctas: [{ href: "/", label: "Lay out bins and print their labels" }],
  },
  {
    slug: "gridfinity-foam-inserts",
    label: "Foam inserts",
    title: "Gridfinity Foam Insert Sheet — true-scale DXF and SVG cutting files | Gridfinity Layout",
    description:
      "Add a foam insert sheet to your Gridfinity drawer download: true-millimetre DXF and SVG with a pocket per bin, per-pocket depths from 5 to 150 mm, and cutting instructions.",
    h1: "Gridfinity foam inserts",
    intro: [
      "The foam insert sheet turns your drawer layout into a cutting file for foam: a true-millimetre outline of the drawer with one pocket per placed bin, labeled with the bin's contents, ready to cut on a laser, CNC, or by hand.",
      "Each pocket can have its own depth, so shallow and deep items sit at different heights in the same sheet.",
    ],
    howItWorks: [
      "Lay out your drawer and place the bins whose footprints become foam pockets.",
      "Turn on the Foam insert sheet switch and set the foam thickness, from 10 to 50 mm.",
      "Optionally set a pocket depth per bin, from 5 to 150 mm in 5 mm steps, in the piece details.",
      "Download the zip: it gains foam/foam-insert.dxf and foam/foam-insert.svg at true millimetre scale, with cutting instructions in the README.",
    ],
    features: [
      "True-millimetre DXF and SVG: drawer outline including corner cutouts, one pocket per placed bin",
      "Pocket outlines inset 2 mm inside each bin footprint, labeled with bin contents",
      "Drawer obstacles appear as keep-outs in the sheet",
      "Per-pocket depths from 5 to 150 mm, exported as DXF POCKET depth layers and SVG depth groups",
      "Hints for partial cuts, through-sheet pockets, and gluing foam layers for deep pockets",
    ],
    limitations: [
      "Pockets follow the placed bins in the layout; there is no freehand pocket editor for arbitrary tool shapes.",
      "Foam settings are local to this device and travel in saved layouts and layout JSON, not in share links.",
    ],
    faqs: [
      {
        q: "What files does the foam sheet add?",
        a: "foam/foam-insert.dxf and foam/foam-insert.svg in the download zip, drawn at true millimetre scale, plus a foam section in the README with cutting instructions.",
      },
      {
        q: "Can pockets have different depths?",
        a: "Yes. Each bin can carry a pocket depth from 5 to 150 mm in 5 mm steps. The DXF puts each depth on its own POCKET layer and the SVG groups pockets by depth, with hints for partial cuts, through-sheet pockets, and gluing layers.",
      },
      {
        q: "How thick can the foam be?",
        a: "The foam thickness stepper runs from 10 to 50 mm. Pockets deeper than one sheet are flagged so you know to glue layers together.",
      },
    ],
    ctas: [{ href: "/", label: "Lay out a drawer and add the foam sheet" }],
  },
  {
    slug: "laser-cut-gridfinity-bins",
    label: "Laser-cut bins",
    title: "Laser-Cut Gridfinity Bins — finger-jointed flat panels in DXF and SVG | Gridfinity Layout",
    description:
      "Generate laser-cut Gridfinity bins from your drawer layout: finger-jointed floor and wall panels per bin size at true millimetre scale, for 2 to 6 mm material, in DXF and SVG.",
    h1: "Laser-cut Gridfinity bins",
    intro: [
      "If you have a laser cutter, the bins in your drawer layout can be cut from flat sheet instead of printed. Turn on Laser-cut bins and the download gains finger-jointed panels — a floor plus four walls for each distinct bin size — at true millimetre scale.",
      "Set the material thickness, from 2 to 6 mm, and the finger joints are sized for that sheet.",
    ],
    howItWorks: [
      "Lay out your drawer and place the bins you want to cut.",
      "Turn on the Laser-cut bins switch and set your material thickness, from 2 to 6 mm.",
      "Download the zip: it gains laser/laser-cut-bins.dxf and laser/laser-cut-bins.svg with the panels for every distinct bin size.",
      "Cut the panels, glue the finger joints, and the assembled bins match the bin outer dimensions in the layout.",
    ],
    features: [
      "Finger-jointed floor plus four walls per distinct bin size, at true millimetre scale",
      "Material thickness from 2 to 6 mm drives the joint sizing",
      "DXF and SVG cutting files in the same download as the printed parts",
      "A README laser section explains assembly",
      "Panel sizes follow the bins in your layout, so quantities match the print plan",
    ],
    limitations: [
      "Laser-cut bins are plain bins: no stacking lip and no baseplate foot, so they sit in the drawer rather than locking onto baseplates.",
      "Bin options like dividers, scoop fronts, and holders apply to the printed bins, not to the laser-cut panels.",
    ],
    faqs: [
      {
        q: "What material thickness is supported?",
        a: "From 2 to 6 mm. Set the thickness in the planner and the finger joints on the floor and wall panels are sized for that sheet.",
      },
      {
        q: "Do laser-cut bins stack or lock onto baseplates?",
        a: "No. They are plain bins with no stacking lip and no baseplate foot. They are sized to the Gridfinity footprint in your layout but sit in the drawer as plain boxes.",
      },
      {
        q: "What files do I get?",
        a: "laser/laser-cut-bins.dxf and laser/laser-cut-bins.svg in the download zip, at true millimetre scale, with a floor and four walls for each distinct bin size in the layout.",
      },
    ],
    ctas: [{ href: "/", label: "Lay out bins to laser-cut" }],
  },
];

export const TRUST_PAGES = [
  {
    slug: "privacy",
    label: "Privacy",
    title: "Privacy | Gridfinity Layout",
    description:
      "How Gridfinity Layout handles your data: cookieless PostHog analytics with no person profiles, layouts stored on your device, and share links that encode the layout in the URL.",
    h1: "Privacy",
    intro: [
      "Last updated 2026-12-26.",
      "Gridfinity Layout is a free planner with no account and no sign-up. Your layouts are planned in your browser. This page describes the analytics the site collects, what stays on your device, and how share links work.",
    ],
    sections: [
      {
        heading: "Analytics",
        paragraphs: [
          "The site uses PostHog for product analytics, configured to collect as little as possible. PostHog runs in cookieless mode at all times, with in-memory persistence and person profiles disabled, so it sets no cookies, stores no analytics identifier on your device, and never builds a profile of you. Visitors are counted with a hash that rotates daily. Because no cookies are set, there is no cookie banner.",
          "Autocapture, heatmaps, session recording, surveys, feature flags, and external script loading are all turned off. Only the named events listed below are sent.",
          "If your browser sends a Do Not Track or Global Privacy Control signal, analytics never loads at all. Analytics also never loads in automated browsers.",
        ],
      },
      {
        heading: "Where analytics events go",
        paragraphs: [
          "In production, analytics events are sent through a reverse proxy at stats.gridfinitylayout.com. If that host cannot be reached, the site retries once against us.i.posthog.com directly, with the same privacy settings.",
          "If you want to block analytics entirely, you can block these addresses in your browser or network filter. Not every address is contacted on every visit; the fallback and asset hosts are only used when needed.",
        ],
        list: [
          "stats.gridfinitylayout.com — the production analytics proxy",
          "us.i.posthog.com — the direct PostHog host used as a fallback",
          "us-assets.i.posthog.com — PostHog's asset host",
        ],
      },
      {
        heading: "What is counted",
        paragraphs: [
          "Analytics events describe how the planner is used, in aggregate. The categories are:",
        ],
        list: [
          "Page views and page leaves, with standard browser, screen-size, and referrer information",
          "A layout being created or edited, recorded only as the kind of change (for example drawer size, printer, or bins)",
          "Bins added, as counts",
          "The 3D preview being opened",
          "A layout being saved, loaded, or shared, as a summary: drawer width and depth in millimetres, units, printer, drawer count, and bin count, and, when a layout is loaded, how it was opened (saved, share link, example, or import)",
          "A share link being copied or opened",
          "An example layout or drawer preset being selected, by its id",
          "An export format being selected, and download errors as a coarse kind only (timeout, aborted, or failed)",
          "The app being installed, and online or offline state changes",
          "Files downloaded, as the layout summary plus part counts, the formats in the bundle, and which print options were on",
          "Labels printed, as a count and the label style",
          "Ordering printed parts, as counts only: a quote being started (part and part-type counts), a quote being received (shipping-option count), and checkout being clicked — never the address or amounts",
        ],
      },
      {
        heading: "What is never sent",
        paragraphs: ["The following never leave your browser as analytics:"],
        list: [
          "Bin contents or the labels you type for bins",
          "Layout names",
          "The share-link payload: the share parameter is stripped from every URL before an event is sent",
          "File names or file sizes",
          "Any text you type",
          "Error messages",
        ],
      },
      {
        heading: "What stays on your device",
        paragraphs: [
          "Your settings and saved layouts are stored in your browser's local storage, on this device only. They are not uploaded anywhere. Clearing your browser's site data for this site deletes them.",
        ],
      },
      {
        heading: "Share links",
        paragraphs: [
          "A share link encodes the layout itself in the URL, including bin labels. Anyone who has the link can open it and see that layout, so treat a share link like the layout it contains. The layout is in the link, not stored on a server.",
        ],
      },
      {
        heading: "MCP server for agents",
        paragraphs: [
          "Gridfinity Layout offers an MCP endpoint at gridfinitylayout.com/mcp so AI assistants can plan a drawer and hand back a share link. Whatever an assistant sends there — drawer dimensions, printer choice, and any placed bins with their labels — is processed to compute the answer and is not stored. The endpoint keeps a short-lived in-memory count of recent requests per client address to enforce its rate limit; that count is never written to disk or sent to analytics. Using the planner in your browser does not contact this endpoint.",
          "MCP tool calls are counted in the same PostHog analytics, with person profiles disabled. A counted call records the tool name, the names of the input fields sent (never their values), whether it succeeded, how long it took, and the assistant software name, version, user-agent, and session identifier the client reports. Drawer dimensions, bin labels, results, and share links are never sent. The one exception is the send_feedback tool: feedback an assistant chooses to send — a missing capability, an issue, or praise, with its summary and details — is stored as feedback for the developers, and assistants are told to leave out personal or sensitive details.",
        ],
      },
      {
        heading: "Ordering printed parts from Slant 3D",
        paragraphs: [
          "The print plan offers an optional \"Order this printed\" flow for people without a printer. If you use it, the model files for your plan and the shipping address you enter are sent through this site's quote endpoint to Slant 3D, a third-party print farm, only to price the parts, rate shipping, and create a checkout link. This site does not store your address, and analytics never includes it or the quoted amounts. The quote endpoint keeps a short-lived in-memory count of recent requests per client address to enforce its rate limit; that count is never written to disk or sent to analytics. You pay Slant 3D directly at their checkout, and Slant 3D handles printing, shipping, order emails, and support for the order. If you never open that flow, nothing is sent to Slant 3D.",
        ],
      },
      {
        heading: "Questions",
        paragraphs: [
          "If anything on this page is unclear, or you think the site is collecting something it should not, please get in touch.",
        ],
        links: [{ href: "/contact/", label: "Contact" }],
      },
    ],
    ctas: [{ href: "/", label: "Open the planner" }],
  },
  {
    slug: "about",
    label: "About",
    title: "About | Gridfinity Layout",
    description:
      "Gridfinity Layout is a free, open-source Gridfinity drawer planner by Nick Tindle: plan baseplates, bins, spacers, and labels for a drawer and download print-ready files.",
    h1: "About Gridfinity Layout",
    intro: [
      "Gridfinity Layout plans a whole Gridfinity drawer at once. Enter the drawer's inside dimensions and your printer, place bins on the 42 mm grid, and download baseplates, spacers, bins, and labels split to fit your print bed.",
      "It is free to use and needs no account. Your layouts are planned in your browser and saved on your device.",
    ],
    sections: [
      {
        heading: "What it does",
        list: [
          "Baseplates split to fit your printer, with spacers, half-size cells, or spacerless fitting for the leftover space",
          "Bins with dividers, scoop fronts, label tabs, lids, magnet and screw holes, vase mode, specialty holders, and stacked bins",
          "Drawer obstacles and corner cutouts for drawers that are not plain rectangles",
          "Printable bin labels in three styles, plus foam insert and laser-cut bin cutting files",
          "STL, 3MF, and STEP files, a true-scale SVG and DXF plan, and a print plan with rough time, filament, and cost estimates",
          "Saved layouts on your device, shareable layout links, and layout JSON import and export",
        ],
      },
      {
        heading: "Open source",
        paragraphs: [
          "Gridfinity Layout is open source under the MIT license. The code is on GitHub, and bug reports and feature requests are welcome there.",
        ],
        links: [
          {
            href: "https://github.com/ntindle/gridfinity-space-optimizer",
            label: "Gridfinity Layout on GitHub",
          },
        ],
      },
      {
        heading: "Who makes it",
        paragraphs: [
          "Gridfinity Layout is made by Nick Tindle. If the planner saved you time, you can support its development through GitHub Sponsors.",
        ],
        links: [
          { href: "https://ntindle.com", label: "Nick Tindle — ntindle.com" },
          { href: "https://github.com/sponsors/ntindle", label: "GitHub Sponsors" },
        ],
      },
    ],
    ctas: [{ href: "/", label: "Plan your drawer" }],
  },
  {
    slug: "contact",
    label: "Contact",
    title: "Contact | Gridfinity Layout",
    description:
      "How to contact Gridfinity Layout: bug reports and feature requests go to GitHub issues; there is no contact email address.",
    h1: "Contact",
    intro: [
      "There is no contact email address for Gridfinity Layout. The best way to reach the project is through GitHub.",
    ],
    sections: [
      {
        heading: "Bug reports and feature requests",
        paragraphs: [
          "Please open an issue on GitHub. For a bug, it helps to include your drawer dimensions, your printer, and what you expected to happen. Issues are public, so please do not include anything private in them.",
        ],
        links: [
          {
            href: "https://github.com/ntindle/gridfinity-space-optimizer/issues",
            label: "Open an issue on GitHub",
          },
          {
            href: "https://github.com/ntindle/gridfinity-space-optimizer",
            label: "Gridfinity Layout repository",
          },
        ],
      },
      {
        heading: "The author",
        paragraphs: [
          "Gridfinity Layout is made by Nick Tindle. You can find him at ntindle.com, and support the project through GitHub Sponsors.",
        ],
        links: [
          { href: "https://ntindle.com", label: "Nick Tindle — ntindle.com" },
          { href: "https://github.com/sponsors/ntindle", label: "GitHub Sponsors" },
        ],
      },
    ],
    ctas: [{ href: "/", label: "Open the planner" }],
  },
];

const escapeHtml = (text) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export const pageUrl = (page) => `${SITE_ORIGIN}/${page.slug}/`;

const faqJsonLd = (page) =>
  JSON.stringify(
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: page.faqs.map((faq) => ({
        "@type": "Question",
        name: faq.q,
        acceptedAnswer: { "@type": "Answer", text: faq.a },
      })),
    },
    null,
    2,
  );

const listItems = (items) =>
  items.map((item) => `        <li>${escapeHtml(item)}</li>`).join("\n");

const paragraphs = (items) =>
  items.map((item) => `      <p>${escapeHtml(item)}</p>`).join("\n");

const STYLE = `
    :root { color-scheme: light dark; }
    body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; line-height: 1.6; background: #fafaf9; color: #1c1917; }
    header, main, footer { max-width: 44rem; margin: 0 auto; padding: 0 1.25rem; }
    header { padding-top: 1.5rem; }
    header a { color: inherit; font-weight: 700; text-decoration: none; }
    h1 { line-height: 1.2; margin: 1.5rem 0 1rem; }
    h2 { margin: 2rem 0 0.5rem; }
    a { color: #1d4ed8; }
    .cta { display: inline-block; margin: 0.5rem 0.5rem 0.5rem 0; padding: 0.65rem 1.1rem; border-radius: 0.5rem; background: #1c1917; color: #fafaf9; font-weight: 600; text-decoration: none; }
    nav ul { display: flex; flex-wrap: wrap; gap: 0.5rem 1.25rem; list-style: none; padding: 0; }
    footer { margin-top: 3rem; padding-bottom: 2rem; font-size: 0.875rem; color: #57534e; }
    @media (prefers-color-scheme: dark) {
      body { background: #0c0a09; color: #e7e5e4; }
      a { color: #93c5fd; }
      .cta { background: #e7e5e4; color: #0c0a09; }
      footer { color: #a8a29e; }
    }
`;

const pageHead = (page, jsonLdScript) => {
  const url = pageUrl(page);
  const title = escapeHtml(page.title);
  const description = escapeHtml(page.description);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light dark" />
  <title>${title}</title>
  <meta name="description" content="${description}" />
  <link rel="canonical" href="${url}" />
  <meta name="robots" content="index, follow" />
  <link rel="icon" type="image/svg+xml" href="/gridfinity-favicon.svg" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Gridfinity Layout" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${description}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${SITE_ORIGIN}/og-image.png" />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="Gridfinity Layout — a drawer grid of colorful bins beside the product name" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${title}" />
  <meta name="twitter:description" content="${description}" />
  <meta name="twitter:image" content="${SITE_ORIGIN}/og-image.png" />
  <meta name="twitter:image:alt" content="Gridfinity Layout — a drawer grid of colorful bins beside the product name" />
${jsonLdScript}  <style>${STYLE}  </style>
</head>
<body>
  <header>
    <a href="/">Gridfinity Layout</a>
  </header>
  <main>
    <h1>${escapeHtml(page.h1)}</h1>
${paragraphs(page.intro)}
    <p>
${page.ctas.map((cta) => `      <a class="cta" href="${escapeHtml(cta.href)}">${escapeHtml(cta.label)}</a>`).join("\n")}
    </p>
`;
};

const pageFooter = () => `  </main>
  <footer>
    <nav aria-label="About this site">
      <ul>
${TRUST_PAGES.map((page) => `        <li><a href="/${page.slug}/">${escapeHtml(page.label)}</a></li>`).join("\n")}
      </ul>
    </nav>
    <p>Gridfinity Layout is open source under MIT. Made by <a href="https://ntindle.com" rel="author noreferrer">Nick Tindle</a>.</p>
  </footer>
</body>
</html>
`;

export const renderContentPage = (page) => {
  const others = PAGES.filter((other) => other.slug !== page.slug);
  const faqScript = `  <script type="application/ld+json">
${faqJsonLd(page)}
  </script>
`;
  return `${pageHead(page, faqScript)}    <section>
      <h2>How it works</h2>
      <ol>
${listItems(page.howItWorks)}
      </ol>
    </section>
    <section>
      <h2>What you get</h2>
      <ul>
${listItems(page.features)}
      </ul>
    </section>
    <section>
      <h2>Limitations</h2>
${paragraphs(page.limitations)}
    </section>
    <section>
      <h2>Frequently asked questions</h2>
${page.faqs.map((faq) => `      <h3>${escapeHtml(faq.q)}</h3>\n      <p>${escapeHtml(faq.a)}</p>`).join("\n")}
    </section>
    <nav aria-label="More Gridfinity guides">
      <h2>More guides</h2>
      <ul>
        <li><a href="/">Gridfinity Layout planner</a></li>
${others.map((other) => `        <li><a href="/${other.slug}/">${escapeHtml(other.label)}</a></li>`).join("\n")}
      </ul>
    </nav>
${pageFooter()}`;
};

const sectionLinks = (links) =>
  links
    .map((link) => {
      const rel = link.href.startsWith("https://") ? ' rel="noreferrer"' : "";
      return `        <li><a href="${escapeHtml(link.href)}"${rel}>${escapeHtml(link.label)}</a></li>`;
    })
    .join("\n");

const renderTrustSection = (section) => `    <section>
      <h2>${escapeHtml(section.heading)}</h2>
${section.paragraphs ? `${paragraphs(section.paragraphs)}\n` : ""}${section.list ? `      <ul>\n${listItems(section.list)}\n      </ul>\n` : ""}${section.links ? `      <ul>\n${sectionLinks(section.links)}\n      </ul>\n` : ""}    </section>`;

export const renderTrustPage = (page) =>
  `${pageHead(page, "")}${page.sections.map(renderTrustSection).join("\n")}
${pageFooter()}`;

export const contentPagesPlugin = () => ({
  name: "content-pages",
  apply: "build",
  generateBundle() {
    for (const page of PAGES) {
      this.emitFile({
        type: "asset",
        fileName: `${page.slug}/index.html`,
        source: renderContentPage(page),
      });
    }
    for (const page of TRUST_PAGES) {
      this.emitFile({
        type: "asset",
        fileName: `${page.slug}/index.html`,
        source: renderTrustPage(page),
      });
    }
  },
});
