# VAYRO

> An interactive 3D storefront for a concept brand of travel cases, built with Symfony, Three.js and GSAP.

## Project Name

**VAYRO**, a fictional maker of travel cases with three lines: Meridian (ribbed aluminium), Nocturne (panelled polycarbonate) and Heritage (leather over a birch frame).

## Overview

VAYRO presents a small collection of suitcases as real-time 3D models instead of photographs. Visitors scroll through a sunset airfield where a case separates into bands, watch another come apart into its layers, open one to inspect the interior, change finishes, and trace flight routes on a globe inside a departure hall.

Everything visible in 3D is generated in the browser from code: the suitcases, the aircraft, the hangar, the terminal, the skies and the Earth. The project ships no 3D model files, photographs or videos. Symfony renders the pages, serves the catalogue and processes orders and messages.

Orders are validated and recorded, but no payment is ever taken.

## Project Objectives

- Show that a product page can be explored rather than only read.
- Keep the shop usable at all times: text, prices, bag and forms work even if WebGL is unavailable.
- Use one data source for the pages, the API, the order totals and the 3D models.
- Run smoothly on integrated graphics by sharing one renderer and lowering resolution when frames are late.
- Keep the code in small, reusable modules without a JavaScript build step.

## Features

| Area | What it does |
| --- | --- |
| Hero | Scroll-driven scene with a ribbed case that splits into six bands and closes again, in front of an airliner and a lit hangar |
| Collections | Three product lines, each on its own 3D set; the cases can be dragged to rotate |
| Engineering view | Pinned section in which a case separates into shells, linings and frame rails |
| Interior view | A case that opens on scroll, with four live 3D close-ups, leader lines and click-to-zoom |
| Case carousel | Six products with live finish swatches, arrow buttons and touch scrolling |
| Journeys | Departure hall with a draggable globe, real coastlines and seven routes from Tunis with calculated distances |
| Product pages | 3D viewer with drag and arrow-key rotation, and a control for the handle; single cases can also be opened and taken apart |
| Bag | Stored in the browser, with quantities, totals and an order form |
| Contact | Message form with server-side validation |
| JSON API | Catalogue, order and message endpoints |

## Technologies Used

| Layer | Technology |
| --- | --- |
| Back end | PHP 8.2 or newer, Symfony 7.4 |
| Templates | Twig |
| 3D | Three.js 0.188 (WebGL 2), custom GLSL shaders |
| Animation | GSAP 3.15 with ScrollTrigger |
| Smooth scrolling | Lenis 1.3 |
| Assets | Symfony AssetMapper with an import map (no Node.js required) |
| Styling | Plain CSS with custom properties |
| Fonts | Marcellus and Figtree, self-hosted |
| Tests | PHPUnit 11 |
| Geographic data | Natural Earth 1:110m land outlines (public domain) |

## UI/UX Design

- **Palette.** Deep navy, white and a champagne gold taken from the lead product.
- **Typography.** Marcellus for headings and Figtree for text and controls.
- **Rhythm.** Full-screen dark scenes alternate with calm white sections that hold the products.
- **Motion.** Animation follows the scroll position, so the visitor controls the pace. The `prefers-reduced-motion` setting turns off smooth scrolling, intro animations and idle movement.
- **Accessibility.** Semantic landmarks, a skip link, visible focus styles, labelled controls, keyboard rotation in the product viewer, and form errors linked to their fields.

## Project Architecture

```text
data/catalog.json
      │
      ▼
App\Catalog\Catalog ──► PageController ──► Twig pages ──► embedded catalogue JSON
      │                                                          │
      ├──► ApiController (/api/catalog)                          ▼
      │                                              assets/app.js ──► Stage
      └──► OrderDesk ──► JsonLog (var/storage)                          │
                                                                        ▼
                                                        one View per [data-view] element
```

**One canvas, many scenes.** `Stage` owns a single WebGL renderer. Every element with a `data-view` attribute gets a `View` with its own scene and camera, drawn into that element's rectangle with a scissor test. Views outside the viewport are skipped.

**Parametric suitcase.** `Suitcase` builds a case from the catalogue's dimensions, style and finish. It exposes `setOpen`, `setSlices`, `setExplode`, `setHandle` and `setFinish`, which the views connect to scrolling and controls.

### Routes

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/` | Home page |
| `GET` | `/cases/{slug}` | Product page |
| `GET` | `/api/catalog` | Catalogue and destinations |
| `POST` | `/api/orders` | Validates, prices and records an order |
| `POST` | `/api/messages` | Validates and records a contact message |

### API example

```bash
curl -X POST http://127.0.0.1:5231/api/orders \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Visitor","email":"visitor@example.com","items":[{"slug":"meridian-cabin","finish":"champagne","quantity":1}]}'
```

A valid order returns `201` with its reference, total, currency and lines. Invalid input returns `422` with an `errors` object keyed by field. Amounts are in euro cents.

## Installation

### Requirements

- PHP 8.2 or newer with the `ctype`, `iconv` and `mbstring` extensions
- Composer 2
- A browser with WebGL 2

### Steps

Run these commands from the project root:

```bash
composer install
php bin/console importmap:install
```

`importmap:install` downloads the JavaScript packages listed in `importmap.php` into `assets/vendor/`.

## Getting Started

Start the development server:

```bash
php -S 127.0.0.1:5231 -t public config/dev-router.php
```

Then open <http://127.0.0.1:5231>.

In development, AssetMapper prepares every asset on its first request, so the first page load is noticeably slower than the following ones.

Run the tests, which cover the catalogue, order validation and pricing, the pages and the API:

```bash
php vendor/bin/phpunit
```

Prepare the assets for production:

```bash
php bin/console asset-map:compile --env=prod
```

This writes versioned files to `public/assets/`. Delete that folder before returning to development, otherwise the compiled files are served instead of your changes.

## Project Structure

```text
vayro/
├── assets/
│   ├── app.js                 Entry point: loading order and render loop
│   ├── fonts/  images/        Self-hosted fonts and the favicon
│   ├── styles/app.css
│   └── js/
│       ├── core/              Renderer, view base class, quality, drag control
│       ├── data/land.js       Coastlines for the globe
│       ├── models/            Suitcase, shell geometry, airliner, globe
│       ├── scene/             Materials, textures, lighting, sky, floors
│       ├── ui/                Bag, forms, carousel, header, scrolling
│       └── views/             One class per 3D section
├── config/                    Symfony configuration and dev-router.php
├── data/catalog.json          Products, finishes, lines and destinations
├── public/index.php
├── src/
│   ├── Catalog/               Catalogue access and distances
│   ├── Controller/            Pages and JSON API
│   ├── EventSubscriber/       Security headers
│   ├── Order/                 Order validation and pricing
│   ├── Storage/               JSON Lines storage
│   └── Twig/                  Template helpers
├── templates/
├── tests/
└── importmap.php              JavaScript packages
```

## Configuration

| Setting | Location | Notes |
| --- | --- | --- |
| `APP_ENV` | `.env` | `dev` by default; use `prod` when deploying |
| `APP_SECRET` | `.env.dev`, or `.env.local` | Set your own value outside development |
| `DEFAULT_URI` | `.env` | Base address for URLs generated in the console |
| Products, prices, finishes and cities | `data/catalog.json` | Prices are in euro cents, sizes in centimetres |
| Rendering quality | `assets/js/core/quality.js` | Pixel ratio, shadow, reflection and mesh detail limits |

A new product added to `data/catalog.json` receives its page, card, API entry and 3D model without further code. Its `slug` may contain only lowercase letters and hyphens, its `line` and `finishes` must already exist in the file, its `style` must be `ribbed`, `panel` or `leather`, and its `set` and `pose` should reuse values from the existing products.

Orders and messages are appended to `var/storage/<environment>/` as JSON Lines files. No database is required.

## Screenshots & Preview

No screenshots are included in the repository yet. To see the project, follow [Getting Started](#getting-started) and open the local address.

## Video Presentation

No video presentation is available yet.

## Performance & Optimization

- One WebGL context serves every scene, and scenes outside the viewport are not drawn.
- Scenes on screen are built first; the others follow in idle time, nearest to the viewport first.
- Resolution drops automatically when frames are consistently late.
- Sky and Earth shaders are baked into textures once, and noise is read from a small shared texture, which keeps shader compilation short.
- Shaders compile asynchronously, so scrolling stays responsive while later scenes load.
- Static parts are merged per material, and geometry is cached and shared between scenes.
- Phones and low-memory devices receive smaller shadow maps, reflections and lighter meshes.

## Responsive Design

| Screen width | Layout |
| --- | --- |
| Above 960 px | Text beside the 3D model, three cards per row |
| Up to 960 px | Two cards per view in the carousel; the product page stacks |
| Up to 704 px | Single-column sections, full-screen menu |

On tall screens the text moves above the model, and the cameras adapt their framing to the shape of each section. Horizontal drags rotate the models while vertical swipes continue to scroll the page.

## Security

- Order totals are calculated on the server; prices sent by the browser are ignored.
- Products, finishes, quantities, names, email addresses and messages are validated on the server.
- The write endpoints accept only `application/json` and limit the body to 16 KB.
- Twig escapes output by default, and the embedded catalogue JSON is encoded for safe use inside HTML.
- Responses include `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy` headers.
- Customer records are stored in `var/`, outside the public directory and excluded from Git.

Rate limiting is not included and should be added before a public deployment.

## Future Improvements

- Online payment and order confirmation emails
- A database and an administration area for orders and messages
- Rate limiting on the write endpoints
- Additional languages
- Automated browser tests for the 3D interactions

## Author

Dhia Eddine Saied - Full Stack Developer and UI/UX Designer

* GitHub: [@dhiasaied](https://github.com/dhiasaied)
* LinkedIn: [saied-dhia](https://www.linkedin.com/in/saied-dhia)
* TikTok: [@devdhia](https://www.tiktok.com/@devdhia)

## License

© Dhia Eddine Saied — All Rights Reserved.
