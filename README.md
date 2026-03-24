# AllThingsSki

AllThingsSki is a lightweight ski finder built with static HTML, CSS, and vanilla JavaScript. It serves a curated in-repo catalog, supports recommendation-style filtering, and includes a tiny local Node server so the static pages and `/api/products` routes can run together during development.

## Quick start

1. Use Node.js 18 or newer.
2. Run `npm run dev`.
3. Open `http://localhost:4173`.

The app still works directly from `index.html`, but the local server is the easiest way to exercise both the browser UI and the API-style routes together.

## Project structure

- `index.html`: Ski finder homepage with search, filters, quiz, saved list, and compare panel.
- `product.html`: Product detail page.
- `script.js`: Homepage behavior and query/localStorage sync.
- `product.js`: Detail-page rendering and related product logic.
- `data/products.js`: Curated catalog snapshot stored in the repo.
- `data/catalog-engine.js`: Search, filtering, and recommendation scoring rules.
- `api/products/*.js`: Serverless-style route handlers retained for deployment compatibility.
- `server.js`: Local Node server for static files plus `/api/products` endpoints.

## Notes

- Catalog data is intentionally curated and local to the repo, so pricing and available lengths may point users back to the original manufacturer pages.
- Product images prefer remote manufacturer assets, but the UI now falls back to bundled local artwork for reliability.
- Generated Chrome profiles, screenshots, and scrape artifacts are ignored so they do not keep polluting future diffs.
