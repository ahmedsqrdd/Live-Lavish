# Live Lavish

Premium self-drive vehicle hire, Sydney. A static site — plain HTML, CSS and
JavaScript with no build step, no framework and no server.

## Running it

Open `index.html` in a browser and it works. For anything involving saved
booking requests, run it over HTTP instead:

```
npm install
npm start          # http://127.0.0.1:4173
```

`localStorage` is origin-opaque under `file://`, so booking requests fall back
to in-memory storage there and are lost when the tab closes. Over HTTP they
persist properly. Everything else behaves identically either way.

## Tests

```
npm test           # Playwright, 196 specs
npm run test:ui    # interactive runner
npm run test:report
```

Requires `npx playwright install chromium` once. The suite covers page loads
and console errors, the duplicated nav/menu/footer staying in sync, fleet
filtering, `?id=` vehicle routing, calendar and pricing maths, form validation,
the full booking journey through to confirmation, and the design system's rules
(no rounded corners, no shadows, no gradients, accent used only for
interaction).

## Deployment

Published with GitHub Pages from `main`, root folder:

**https://ahmedsqrdd.github.io/Live-Lavish/**

No build step — Pages serves the repository as-is. Pushing to `main` redeploys
within a minute or two.

`.nojekyll` disables Jekyll processing, which the site doesn't need.

To check the deployed site rather than localhost:

```
LIVE_CHECK=1 npx playwright test tests/live.spec.js
```

It is skipped by default so `npm test` stays offline and fast.

### The subpath trap

Pages serves a project site under **`/Live-Lavish/`, not at the domain root**.
Every `href`, `src` and `url()` in this project is relative, so that works — but
a single root-absolute path like `/css/styles.css` would load perfectly in local
development and 404 in production.

`scripts/serve-subpath.js` mounts the working tree under that prefix and
`tests/subpath.spec.js` runs the whole booking journey against it, so `npm test`
catches that class of break before it ships. Both servers start automatically.

**Keep paths relative.** If you ever need a root-absolute one, the subpath specs
will tell you immediately.

---

## The one file you'll actually edit: `js/data.js`

Every page reads the fleet from `js/data.js`. There is no vehicle information
hand-written into any HTML file. Adding a car, changing a rate, blocking out a
date or updating the phone number is a single edit there, and all eight pages
follow.

It deliberately isn't a `.json` file: `fetch()` of a local `.json` is blocked by
CORS under `file://`, and this site is meant to open by double-clicking.

### Adding a vehicle

Append an object to `vehicles`. The fields that matter:

| Field | Notes |
|---|---|
| `id` | URL slug — becomes `vehicle.html?id=<id>`. Lower case, hyphens. Must be unique. |
| `name`, `brand`, `category` | `brand` and `category` must match an `id` in the `brands` / `categories` lists at the top of the file. |
| `rateDaily`, `deposit`, `minDays` | Numbers, AUD. Drive the calendar, the quote and the booking rules. |
| `seats`, `transmission`, `includedKm` | Shown in the listing strip. |
| `status` | `available`, `limited` or `unavailable`. A vehicle marked `unavailable` is dropped from every dated search, its calendar is fully closed, and its buttons route to the waitlist instead of a booking. |
| `featured` | `true` puts it on the home page. Three are shown. |
| `blurb`, `about`, `aboutNote` | Listing copy and detail-page copy. |
| `specs` | Array of `{ k, v }`. Eight entries fills the grid neatly. |
| `blackout` | Dates the car is not available — see below. |
| `images` | `card` for listings, `gallery` for the detail page. |

Nothing else needs touching. Filter chips, the booking form's vehicle list, the
contact form's dropdown and the "similar vehicles" panel are all generated.

### Blackout dates — needs an annual review

`blackout` holds absolute ISO dates (`"2026-09-13"`). They are real data rather
than a rule, which means **they go stale**: a date that has passed still sits in
the file doing nothing.

Review them once a year. If every blackout date in the file has passed, the
availability tests will fail with a message telling you exactly that — that
failure is the reminder, not a bug.

Ranges are half-open: a hire from the 10th to the 14th occupies the nights of
the 10th–13th. A blackout on the 14th does not block it, because the 14th is a
handover, not a hired night.

### Contact details

`LL_DATA.site` holds the phone, email, address and hours. Every footer on the
site and the whole contact page read from it.

**The current values are placeholders** — well-formed so the layout is honest,
but not real:

```js
phone: "+61 2 8000 0000",
email: "hello@livelavish.com.au",
```

Replace them (and `phoneHref` / `emailHref`) before showing the site to anyone.

---

## What the booking flow actually does

1. The home search bar passes its dates and category to `fleet.html` as query
   parameters.
2. `fleet.html` filters against real per-vehicle availability and mirrors the
   filter state back into the URL, so a filtered view is shareable and
   back-button safe.
3. `vehicle.html?id=…` renders any car, with a calendar built from that
   vehicle's own blackout dates.
4. Continuing to booking carries the selection in the URL, with a saved draft as
   a fallback for anyone who arrives via the nav instead.
5. Submitting validates, saves a booking record in the browser, and redirects to
   `confirmation.html?ref=LL-YYMMDD-XXXX`.

**Requests are saved in the visitor's browser and nowhere else.** No email is
sent, no payment is taken and no server is involved. Wiring it to a real inbox
means replacing the `onValid` handler in `js/page-booking.js` — everything up to
that point already produces a complete, validated booking record.

The vehicle page and the booking page both price through `LL.pricing.quote`, so
the two can never disagree about a total.

---

## File layout

```
index.html  fleet.html  vehicle.html  booking.html
confirmation.html  contact.html  corporate.html  about.html

css/styles.css       the only stylesheet
fonts/               Inter, self-hosted — no third-party requests

js/data.js           THE SOURCE OF TRUTH — fleet, extras, contact details
js/util.js           selectors, currency, local-time date helpers
js/fleet.js          fleet access + availability
js/pricing.js        quote() — the only place a total is calculated
js/store.js          localStorage with an in-memory fallback
js/render.js         <template> renderer
js/validate.js       accessible form validation
js/calendar.js       date-range picker over real availability
js/ui.js             shared chrome: nav, menu, FAQ, reveals
js/page-*.js         one per page

tests/               Playwright specs
```

The nav, mobile menu and footer are duplicated in all eight pages rather than
injected by JavaScript — that keeps them present without JS and for crawlers.
`tests/chrome.spec.js` asserts the markup stays byte-identical across pages, so
the duplication can't silently drift.

---

## Design

The site follows the Ferrari design system, applied in spirit. The rules, all
enforced by `tests/design.spec.js`:

- Black voids (`#000`), `#181818` for the footer, white canvas for reading.
- `#da291c` signals interaction only — hover, focus, active. Never a background
  fill, never decoration. On dark surfaces it appears as a border rather than
  text, because red on `#181818` is about 3:1 and fails contrast for copy.
- Zero border-radius everywhere. The one exception is the `.tag` status pill.
- No shadows and no elevation. Depth comes from the tonal stack and negative
  space only.
- No gradient backgrounds.
- Uppercase with 0.083–0.091em tracking on nav, labels, buttons and micro-copy —
  applied with `text-transform`, never typed into the HTML, so screen readers,
  Ctrl+F and copy-paste keep sentence case.
- Photography runs edge to edge with no frame, inset or rounding.

Heroes are black voids with type and no photograph.

---

## Photography drop-in guide

The site references these exact paths. Until a file exists, a labelled
placeholder shows the path and the crop it expects — nothing breaks, and the
page still reads as finished. Drop a file in with a matching name and it appears
immediately. Register new files in the vehicle's `images` block in `js/data.js`.

**Naming rule:** `images/<folder>/<brand-model>-<nn>.jpg` — lower case, hyphens,
no spaces.

### images/fleet/ — 2400 × 1029 (21:9)

The listing rows, which now run full-bleed to both viewport edges, so the crop
matters more than it used to. Vehicle centred, three-quarter front, uncluttered
background, consistent camera height across all six so the set reads as one.

| File | Vehicle |
|---|---|
| `mercedes-c-class-01.jpg` | Mercedes-Benz C-Class |
| `bmw-5-series-01.jpg` | BMW 5 Series |
| `range-rover-sport-01.jpg` | Range Rover Sport |
| `porsche-macan-01.jpg` | Porsche Macan |
| `audi-q8-01.jpg` | Audi Q8 |
| `mercedes-gle-01.jpg` | Mercedes-Benz GLE |

### images/vehicle/ — 2400 × 1029 (21:9)

The detail-page gallery. Four shots of the same car in the same light. Only the
Range Rover Sport has a full set; every other vehicle falls back to its single
fleet shot and shows no thumbnail strip until more are added.

| File | Shot |
|---|---|
| `range-rover-sport-01.jpg` | Exterior, three-quarter front |
| `range-rover-sport-02.jpg` | Exterior, rear three-quarter |
| `range-rover-sport-03.jpg` | Interior, front cabin |
| `range-rover-sport-04.jpg` | Detail — boot space, wheel or badge |

### images/corporate/ — 1800 × 1350 (4:3)

| File | Shot |
|---|---|
| `corporate-01.jpg` | Vehicle at an office forecourt or hotel entrance |

### Preparing files

- Export at the dimensions above, quality 80, sRGB.
- Keep each under roughly 400 KB.
- Landscape only — portrait crops badly in the 21:9 rows.
- Consistency across the set matters more than any single shot.

There is no `images/hero/`. Heroes are deliberately type-only black panels; the
design system puts the photography in the fleet and vehicle sections instead.

---

## Known limits

- **Bookings are device-local.** A request made on a phone can't be looked up on
  a laptop. The confirmation page says so plainly when a reference can't be
  found.
- **Social previews of vehicle links are generic.** Google renders JavaScript
  and indexes `vehicle.html?id=…` fine, but Slack, LinkedIn and similar scrapers
  do not, so a shared vehicle link previews with the fallback title and no
  image. Fixing that needs a build step that pre-renders one HTML file per
  vehicle, or a server.
- **Blackout dates need the annual review** described above.
