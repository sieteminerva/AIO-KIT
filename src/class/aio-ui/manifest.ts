/**
 * Teaching tiers.
 *
 * `category` says what a component *is* (layout / navigation / content / chrome);
 * `tier` says what it *costs* to use. The page groups by tier so the difficulty ramp is
 * visible, while the card keeps the category as classification.
 */
export const DEMO_TIERS = ["basic", "intermediate", "advanced"] as const;

export type DemoTier = (typeof DEMO_TIERS)[number];

export const TIER_LABELS: Record<DemoTier, string> = {
  basic: "Basic",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

/** One line per tier: the thing you must learn before the component works. */
export const TIER_COST: Record<DemoTier, string> = {
  basic: "payload only — one builder, one element, no config",
  intermediate: "needs config or a control handle (open/close, active state)",
  advanced: "state, events, or a sub-module that lives inside the component",
};

/**
 * One Display variant.
 *
 * A variant changes the **payload** only: `build(name, payload)` has no third argument, and
 * the config a component sees comes from the registration. A row whose variants differ by
 * config needs its own registration, which is a different thing — not a variant.
 */
export interface iDemoVariant {
  /** Shown above the preview, e.g. `2 slide per view`. */
  label: string;
  payload: unknown;
  /**
   * Config merged over the row's `config` for this variant only.
   *
   * A toast is keyed by `config.id` and destroys the previous node with the same id, so
   * three message variants share no state only because each carries its own id.
   */
  config?: Record<string, unknown>;
}

/**
 * The demo table.
 *
 * One entry per component: where it loads from, what it needs, and how it is mounted.
 * Everything else in this example is derived from here — the registry, the loader map,
 * and the page itself. Adding a component means adding a row, not editing three files.
 *
 * `kind` exists because not every builder returns an element: `modal` returns control
 * handles (`open`/`close`/`element`) instead, which is a real API difference, not a bug.
 */
export interface iDemoEntry {
  /** Registry name, also the section id on the page. */
  name: string;
  /** Module specifier, resolved by the host loader map. */
  path: string;
  /** Stylesheet specifier; omitted when the component ships no CSS. */
  stylesheet?: string;
  category: "layout" | "navigation" | "content" | "chrome";
  /** How much wiring the component asks for; the page groups sections by this. */
  tier: DemoTier;
  kind: "element" | "modal";
  /**
   * The Display frame must act as the containing block: the component positions itself out
   * of flow (`fab`) or renders nothing until it is opened (`modal`), so a frame sized by its
   * content would be an empty strip. A display hint only — the builder receives nothing extra.
   */
  stage?: boolean;
  /** Payload handed to `build(name, payload)`. */
  payload: any;
  /** Config merged into the builder (selectors, callbacks, per-build options). */
  config?: Record<string, any>;
  /**
   * Closed-set choices per config key, written by hand for each component. A key listed here
   * renders the toolkit control as a `select` of its allowed values (e.g. a component's
   * `appearance` may be `normal | compact`, which the shared global table cannot know).
   */
  choices?: Record<string, string[]>;
  /**
   * Extra Display variants. Declared, never derived: a row only adds one when it really has
   * a different configuration, so the Display panel cannot show a variant that does not exist.
   */
  variants?: iDemoVariant[];
  /** Set when the payload shape is a best guess rather than a verified contract. */
  note?: string;
}

const image = (label: string) => {
  const size = ["300x300", "600x480", "360x720", "1024x640", "800x600"];
  const C = ["4f3274", "607d31", "25b298", "8764b5", "1e3a5f", "d6ac23"];

  function shuffle(array: string[]) {
    let pool: string[] = [];
    let lastItem: string | null = null;

    // If the color stock runs out, refill and shuffle with the Fisher-Yates algorithm
    if (pool.length === 0) {
      pool = [...array];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }

      // Prevent the first color of a new shuffle from matching the previous last color
      if (pool[pool.length - 1] === lastItem) {
        [pool[0], pool[pool.length - 1]] = [pool[pool.length - 1], pool[0]];
      }
    }

    lastItem = pool.pop()!;
    return lastItem;

  }

  return `https://placehold.co/${shuffle(size)}/${shuffle(C)}/fff?text=${encodeURIComponent(label)}`;
};

/** Accordion FAQ items, shared by the row and its two appearance variants. */
const accordionItems = [
  { title: "Is there a minimum group size?", description: "No. We are happy to help small or large groups." },
  { title: "Can the trip be rescheduled?", description: "Yes, if the operation is cancelled because of weather." },
];

/** Carousel slides, shared by the row and its two motion variants. */
const carouselSlides = [
  { title: "Exploring Beauty", description: "A quiet private journey.", image: image("Slide 1") },
  { title: "White Sand Beach", description: "A spectacular sunset view.", image: image("Slide 2") },
  { title: "Fun Activities", description: "Snorkeling for all ages.", image: image("Slide 3") },
  { title: "Pramuka Island", description: "Turtle hatchery and mangroves.", image: image("Slide 4") },
];

export const DEMO: iDemoEntry[] = [
  {
    // First row is the output of `node scripts/new-component.mjs badge` — kept in the
    // table so the scaffold stays proven against the real registry, not just typechecked.
    name: "badge",
    path: "@aio-ui/badge",
    stylesheet: "@aio-ui/badge/Badge.css",
    category: "content",
    tier: "basic",
    kind: "element",
    payload: [
      { label: "Template", description: "Generated by scripts/new-component.mjs" },
      { label: "Convention", description: "ELEMENT_KEYS, selectors, prepare, template, initialize" },
    ],
    config: { emphasis: true },
    note: "scaffolded: node scripts/new-component.mjs badge",
  },
  {
    // An article heading block: one record, with the metadata line looped from an object.
    // `size` also picks the heading level — `huge` renders `<h1>`.
    name: "header",
    path: "@aio-ui/header",
    stylesheet: "@aio-ui/header/Header.css",
    category: "content",
    tier: "intermediate",
    kind: "element",
    payload: {
      title: "Keeping cotton T-shirts from stretching",
      subtitle: "A short guide to keeping your favorite tee's shape and color.",
      icon: "user",
      metadata: {
        author: { textContent: "By: Rina", className: "author" },
        date: { textContent: "January 12, 2026", className: "date" },
      },
    },
    config: { useDivider: false, size: "medium", alignment: "left", iconPosition: "left" },
    choices: {
      size: ["huge", "medium", "normal", "small"],
      alignment: ["left", "center", "right", "justify"],
      iconPosition: ["top", "left", "right", "bottom"],
    },
  },
  {
    name: "accordion",
    path: "@aio-ui/accordion",
    stylesheet: "@aio-ui/accordion/Accordion.css",
    category: "content",
    tier: "basic",
    kind: "element",
    // Shape from `.archives/travel-trip/content.ts:308` — items are `title` + `description`,
    // and the payload is the item list directly (no `{ content }` envelope).
    payload: accordionItems,
    config: { appearance: "compact", autoClose: true, expanded: true },
    choices: { appearance: ["compact", "default"] },
    // Two instances, declared here on purpose: `appearance` is a per-instance decision, so
    // the stage shows both looks instead of a control that could only make them equal.
    variants: [
      { label: "compact — one open", payload: accordionItems, config: { appearance: "compact" } },
      { label: "default — stacked cards", payload: accordionItems, config: { appearance: "default" } },
    ],
    note: "two instances declare their own appearance; autoClose/expanded stay shared knobs",
  },
  {
    name: "carousel",
    path: "@aio-ui/carousel",
    stylesheet: "@aio-ui/carousel/Carousel.css",
    category: "content",
    tier: "advanced",
    kind: "element",
    // Shape from `content.ts:37` — slides are `title` + `description` + `image`, and the
    // payload is the slide array directly (no `{ content }` envelope).
    payload: carouselSlides,
    config: { slidesPerView: 1, animation: "slide-left", showControl: true, showNavigation: true, vertical: false },
    choices: { animation: ["fade", "slide-left", "slide-right", "slide-up", "slide-down"] },
    // Motion is the visible difference here: a one-slide fade beside a two-slide track.
    variants: [
      { label: "fade · 1 per view", payload: carouselSlides, config: { animation: "fade", slidesPerView: 1 } },
      { label: "slide-left · 2 per view", payload: carouselSlides, config: { animation: "slide-left", slidesPerView: 2 } },
    ],
    note: "two instances: animation + slidesPerView are per-variant; controls stay shared",
  },
  {
    name: "code-block",
    path: "@aio-ui/code-block",
    stylesheet: "@aio-ui/code-block/CodeBlock.css",
    category: "content",
    tier: "basic",
    kind: "element",
    // Two blocks in one payload: the `{ blocks }` shape is what a docs page uses.
    payload: {
      blocks: [
        {
          code: ['const app = new AioApp({ container: "#app", source: { pages } });', "await app.render();"].join("\n"),
          label: "ts · mount",
          language: "ts",
        },
        { code: "npm run verify", label: "shell · gate" },
      ],
    },
    // Display/behaviour knobs: `appearance` is the panel shape; `copy`/`editable` are the
    // built-in action shorthands. Editing stays off in the demo — copy is the point.
    config: { appearance: "normal", copy: true, editable: false },
    choices: { appearance: ["normal", "compact"] },
  },
  {
    name: "tab",
    path: "@aio-ui/tab",
    stylesheet: "@aio-ui/tab/Tab.css",
    category: "layout",
    tier: "advanced",
    kind: "element",
    payload: {
      menu: ["Panel A", "Panel B"],
      body: [{ panel: "Contents of panel A" }, { panel: "Contents of panel B" }],
      footer: `AIO Technology © ${new Date().getFullYear()}`
    },
    // The docs shell already shows the default look on every page, so the demo shows the
    // other one: folder tabs on a ruled edge.
    config: { menuPosition: "top", appearance: "folder", useFooter: true },
    choices: {
      menuPosition: ["top", "left", "bottom", "right"],
      appearance: ["folder", "underline", "segmented", "default"],
    },
    note: "config: { appearance: \"folder\" } draws folder tabs along the rule; menuPosition picks the edge",
  },
  {
    name: "section",
    path: "@aio-ui/section",
    stylesheet: "@aio-ui/section/Section.css",
    category: "layout",
    tier: "basic",
    kind: "element",
    // Shape from `.archives/travel-trip/content.ts:296` — one row. The payload is the column
    // list directly (the registry hands `node.content`); each column has its own block list.
    // Root id/className are host-level, so they live in config, never in the payload.
    payload: [
      {
        className: "column half",
        blocks: [
          {
            eyebrow: "Private trip",
            title: "Two columns, one row.",
            description:
              "Text column on the left, media on the right. Below 768px the grid collapses to one column and the image takes the full width.",
            actions: [{ label: "View gallery", href: "#gallery" }, { label: "Ask first" }],
          },
        ],
      },
      {
        className: "column half",
        blocks: [{ imageUrl: image("Section media"), alt: "Media column illustration" }],
      },
    ],
    config: { id: "demo-section", className: "demo" },
    note: "2 columns; image spans the full row under 768px",
  },
  {
    name: "footer",
    path: "@aio-ui/footer",
    stylesheet: "@aio-ui/footer/Footer.css",
    category: "layout",
    tier: "basic",
    kind: "element",
    // Each appearance shows only the blocks its reference design shows (see `choices`):
    // simple = socials + nav + copyright, default = company + tagline + socials + bottom nav,
    // formal = logo + nav groups + contacts, details = everything.
    payload: {
      id: "contact-section",
      company: "SeribuTrip Travel Agency",
      copyright: "© {year} {company}. All rights reserved.",
      logo: "favicon.svg",
      title: "SeribuTrip Travel Agency",
      description: "An official local operator that prioritizes comfort and punctuality.",
      contacts: [
        { icon: "inbox", label: "halo@seributrip.id", href: "halo@seributrip.id" },
        { icon: "phone", label: "+628123456789", href: "+628123456789" },
        { icon: "home", label: "Pier 16, Marina Ancol, Jakarta" },
      ],
      contactsTitle: "Contact",
      navigations: {
        Menu: [
          { label: "Home", href: "#product" },
          { label: "Tour packages", href: "#product" },
          { label: "Gallery", href: "#gallery" },
          { label: "About", href: "#article" },
        ],
      },
      socials: [
        { icon: "instagram logo", label: "Instagram", href: "https://instagram.com/seributrip" },
        { icon: "github logo", label: "GitHub", href: "https://github.com/sieteminerva" },
        { icon: "google logo", label: "Google", href: "https://google.com" },
        { icon: "phone", label: "WhatsApp", value: "+628123456789" },
      ],
    },
    note: "appearance picks both the layout and the content subset each reference shows",
    config: { useInfo: true, useCopyright: true, appearance: "default" },
    choices: { appearance: ["default", "simple", "formal", "details"] },
  },
  {
    name: "menu",
    path: "@aio-ui/menu",
    stylesheet: "@aio-ui/menu/Menu.css",
    category: "navigation",
    tier: "intermediate",
    kind: "element",
    // Flat list: the first entry is the brand, an entry with `className: "button"` becomes an
    // action, the rest are navigation links. The hamburger is rendered by the builder.
    payload: {
      navigations: [
        { href: "#kitchen", label: "@aio demo" },
        { href: "#kitchen/menu", label: "Kitchen", title: "Kitchen" },
        { href: "#product", label: "Product", title: "Product" },
        { href: "#form", label: "Order", className: "button" },
      ],
    },
    config: { position: "top" },
    choices: {
      position: ["top", "top sticky", "left", "left sticky", "right", "right sticky", "bottom", "bottom sticky"],
    },
    note: "default onNavigate swallows every click; the navigations id is forced to primary-navigations, so this preview duplicates the shell's id",
  },
  {
    name: "fab-menu",
    path: "@aio-ui/fab-menu",
    stylesheet: "@aio-ui/fab-menu/FabMenu.css",
    category: "navigation",
    tier: "intermediate",
    kind: "element",
    // `FabMenu.css` is `position: fixed`; in the frame it is contained, so it needs a stage.
    stage: true,
    // `FabMenu.prepare` reads `content.actions` and `content.title` — no wrapper.
    payload: {
      title: "Actions",
      actions: [{ label: "One" }, { label: "Two" }, { label: "Three" }],
    },
    // Display/behaviour knobs (`container` is wiring and is skipped by the toolkit).
    config: { position: "bottom-left", closeOnSelected: true, duration: 10000, closeIcon: "✕", displayIcon: "⚙️" },
    choices: {
      position: ["top-left", "top-right", "bottom-left", "bottom-right", "middle"]
    },
  },
  {
    name: "mode-switcher",
    path: "@aio-ui/mode-switcher",
    stylesheet: "@aio-ui/mode-switcher/ModeSwitcher.css",
    category: "chrome",
    tier: "intermediate",
    kind: "element",
    payload: {},
  },
  {
    name: "pricing-card",
    path: "@aio-ui/pricing-card",
    stylesheet: "@aio-ui/pricing-card/PricingCard.css",
    category: "content",
    tier: "basic",
    kind: "element",
    // Shape from `content.ts:531` — an **array** of cards: `header`, `body[]`, `price`.
    // Three plans, not two: the featured middle card is scaled up, and with only two cards
    // the row had no middle for it to be the middle of.
    payload: [
      {
        header: "Standard",
        body: [
          { title: "Traditional Wooden Boat" },
          { title: "Snorkeling Session" },
          { title: "Drone Footage", className: "disabled" },
          { title: "From Rp 450,000 / pax", className: "price-tag" },
        ],
        price: 450000,
        action: { label: "Choose" },
      },
      {
        header: "Medium",
        className: "is-featured",
        body: [
          { title: "Fast Speedboat (Ancol)" },
          { title: "Snorkeling & Island Tour" },
          { title: "Drone Footage" },
          { title: "From Rp 750,000 / pax", className: "price-tag" },
        ],
        price: 750000,
        action: { label: "Choose" },
      },
      {
        header: "Premium",
        body: [
          { title: "Private Speedboat" },
          { title: "Island Tour + Lunch" },
          { title: "Drone Footage & Photos" },
          { title: "From Rp 1,250,000 / pax", className: "price-tag" },
        ],
        price: 1250000,
        action: { label: "Choose" },
      },
    ],
  },
  {
    name: "modal",
    path: "@aio-ui/modal",
    stylesheet: "@aio-ui/modal/Modal.css",
    category: "chrome",
    tier: "intermediate",
    kind: "modal",
    stage: true,
    // `destroyOnClose: true` makes a modal single-use; a mounted demo wants reuse.
    payload: "Modal content from the demo payload.",
    config: {
      id: "demo-modal",
      title: "Modal demo",
      destroyOnClose: false,
      onReady: (controls: any) => {
        (globalThis as any).__demoModal = controls;
      },
    },
    note: "config: { id, title, destroyOnClose: false = reuse, onReady(controls) }",
  },
  {
    name: "markdown",
    path: "@aio-ui/markdown",
    stylesheet: "@aio-ui/markdown/Markdown.css",
    category: "content",
    tier: "basic",
    kind: "element",
    // The whole point of this builder: a string in, a document out, no `innerHTML` anywhere.
    payload: {
      source: [
        "# Release notes",
        "",
        "One paragraph with **bold**, *italic*, `code` and a [link](#kitchen/markdown).",
        "",
        "- an unordered list",
        "- a second line",
        "",
        "```ts",
        'const doc = build("markdown", { source });',
        "```",
        "",
        "> A quote still reads as a quote.",
      ].join("\n"),
    },
    variants: [
      {
        label: "release notes",
        payload: {
          source: [
            "# Release notes",
            "",
            "One paragraph with **bold**, *italic*, `code` and a [link](#kitchen/markdown).",
            "",
            "- an unordered list",
            "- a second line",
            "",
            "```ts",
            'const doc = build("markdown", { source });',
            "```",
            "",
            "> A quote still reads as a quote.",
          ].join("\n"),
        },
      },
      {
        label: "GFM table",
        payload: {
          source: ["| Column | Value |", "| --- | --- |", "| payload | string |", "| result | `article.markdown` |"].join("\n"),
        },
      },
      {
        // A fence whose language names a diagram is delegated to `@aio-ui/diagram`.
        label: "diagram fence",
        payload: {
          source: ["```mermaid", "graph LR", "A[Markdown] --> B[Diagram]", "```"].join("\n"),
        },
      },
    ],
    note: "a bare string is accepted as the source; anything else renders nothing",
  },
  {
    name: "diagram",
    path: "@aio-ui/diagram",
    stylesheet: "@aio-ui/diagram/Diagram.css",
    category: "content",
    tier: "basic",
    kind: "element",
    // The same source a Markdown fence would carry: the builder auto-detects the language.
    payload: {
      source: [
        "flowchart TD",
        "A[Source] --> B{Parse}",
        "B -->|ok| C(Render)",
        "B -->|invalid| D(Empty figure)",
      ].join("\n"),
      caption: "A flowchart rendered from its source.",
    },
    // The source is shown read-only so a reader can see the code; the variant below unlocks
    // editing (`readonly: false`) and Save re-parses and re-renders the drawing.
    config: { editable: true },
    variants: [
      {
        label: "flowchart",
        payload: {
          source: ["flowchart TD", "A[Source] --> B{Parse}", "B -->|ok| C(Render)"].join("\n"),
        },
      },
      {
        label: "file structure",
        payload: {
          source: ["packages/", "  components/", "    diagram/ # this package", "    markdown/", "  core/"].join("\n"),
        },
        config: { editable: true, readonly: false },
      },
      {
        label: "sequence",
        payload: {
          source: ["sequenceDiagram", "participant U as User", "participant A as API", "U->>A: GET /docs", "A-->>U: 200 OK"].join(
            "\n",
          ),
        },
      },
      {
        label: "gantt",
        payload: {
          source: ["gantt", "title Release plan", "Parser : 0, 35", "Renderer : 30, 70", "Wiring : 70, 100"].join("\n"),
        },
      },
    ],
    note: "a bare string is accepted as the source; `type` overrides auto-detection",
  },
  {
    name: "message",
    path: "@aio-ui/message",
    stylesheet: "@aio-ui/message/Message.css",
    category: "chrome",
    tier: "basic",
    kind: "element",
    payload: { header: "Success", message: "Order sent.", type: "success" },
    // `element` is a DOM id: the toast prepends into that node, so the frame can hold it.
    // `persist: true` also renders the close button and skips the auto-close timer.
    config: { element: "panel-display", persist: true, duration: 0 },
    variants: [
      { label: "success", payload: { header: "Success", message: "Order sent.", type: "success" }, config: { id: "demo-message-success" } },
      { label: "error", payload: { header: "Failed", message: "Connection lost.", type: "error" }, config: { id: "demo-message-error" } },
      { label: "warning", payload: { header: "Warning", message: "Quota almost used up.", type: "warning" }, config: { id: "demo-message-warning" } },
    ],
    note: "config: { element: <dom id>, persist: true } — without `element` the toast mounts on document.body",
  },
  {
    name: "table",
    path: "@aio-ui/table",
    stylesheet: "@aio-ui/table/Table.css",
    category: "content",
    tier: "advanced",
    kind: "element",
    // `header` is the column list, `body` a row array per record — a cell may be a plain
    // value or `{ text, options }` (an object without `text` prints as `[object Object]`).
    payload: {
      header: ["Product", "Qty", "Price"],
      body: [
        ["Coffee", 2, 45000],
        ["Tea", { text: 1, options: { class: "muted" } }, 20000],
        ["Bread", 3, 15000],
      ],
      footer: null,
    },
    config: {
      sortable: true,
      pageSize: 5,
      selectable: false,
      editable: true,
      autoNumbering: false,
      renderAsCard: false,
      disableSubRow: false,
      textAlign: "left",
    },
    choices: {
      size: ["small", "large", "compact", "very compact"],
      type: ["basic", "collapsing", "striped", "inverted", "fixed", "padded", "celled"],
      textAlign: ["left", "center", "right"],
    },
    note: "config: { sortable, pageSize }; `editable` is on by default, so every row carries edit/remove actions",
  },
  {
    name: "grid",
    path: "@aio-ui/grid",
    stylesheet: "@aio-ui/grid/Grid.css",
    category: "layout",
    tier: "advanced",
    kind: "element",
    // The array lives under `items` — the same word `iNormalizedColumn` uses for a column's
    // block list.
    payload: {
      id: "demo-grid",
      className: "section grid gallery",
      items: [
        { image: image("Branding 1"), category: "Branding", title: "Identity", description: "Logotype and color guidelines." },
        { image: image("Web 1"), category: "Web", title: "Landing page", description: "One page, one goal." },
        { image: image("Branding 2"), category: "Branding", title: "Packaging", description: "Print and digital." },
        { image: image("Web 2"), category: "Web", title: "Dashboard", description: "Tables, filters, export." },
        { image: image("Motion 1"), category: "Motion", title: "Intro", description: "Six seconds, no audio." },
        { image: image("Motion 2"), category: "Motion", title: "Loop", description: "Animated background." },
      ],
    },
    config: { column: 2, maxDisplayed: 4 },
    note: "config: { column: 2, maxDisplayed: 4 } — the filter list is derived from `category`, never declared",
  },
];
