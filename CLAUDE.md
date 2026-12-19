# Outfit Loader – notes for working on this repo

- Static site in `public/`, served by Cloudflare Workers static assets with SPA fallback (`wrangler.jsonc`). `src/worker.js` handles `/r/<service>/<path>` (Roblox proxy with a short cache) and forwards `/api/*` to the `Hub` Durable Object (`src/hub.js`, SQLite): Explore feed (`/api/feed?sort=foryou|top|new&seed&offset`, `&q=<style>` matches the `tags` column (names of worn items) with the `STYLES` word lists), likes (`/api/like` POST, `/api/likes`), `/api/trending`, `/api/stats`. The Hub refills the feed itself every 2 minutes with an alarm (style groups are in `GROUPS`). Posts are never deleted; every Hub query must read only the rows it returns (indexes on rnd, created, pic; `styles` table for style search; running totals in kv `npost`/`nitems`). Never COUNT(*), ORDER BY RANDOM() or full scans per request. Everything else is `env.ASSETS`.
- The owner is on the Workers Paid plan ($5). Pushing to `main` deploys automatically (Workers Builds).
- No build step. `public/js/*.js` are classic scripts that share one global scope and load in the order listed at the bottom of `public/index.html`. A file may call functions from later files only at runtime, never at load time; startup code belongs in `main.js`.
- CSS files are layered: later files override earlier ones (order in `index.html`). Put new rules in the file for that part of the page.
- All UI text is in English. The owner talks in Czech.
- Roblox data goes through `rb(sub, path, opts)` in `api.js`. Use `{low:true}` for background work and `{low:true, bg:true}` for Explore discovery (cancelled when leaving Explore). Do not call `fetch` on Roblox directly.
- Prices come from `economy/v2/assets/{id}/details` (`getCat`), not the catalog API (heavily rate-limited through proxies).
- Outfit IDs can be 16 digits; JSON is parsed with `J()`, which keeps them as strings.
- Animated emoji: `emo(code)` / `mascot(state)` in `emoji.js` (Google Noto, CC BY 4.0, drawn with Lottie). Do not use Telegram's emoji or stickers: they are Telegram's artwork.
- Addresses: `/explore`, `/saved`, `/settings`, `/u/<name>`; `go()` / `handleRoute()` in `views.js`. Opened from disk, the same routes use `#/…`.
- localStorage keys use the prefix `ol.` (settings, favourites, likes, `ol.cid` = anonymous visitor id for likes) and `olc:` (request cache).
- Explore and likes have a fallback for the page opened from disk (no `/api`): `FAPI` / `LAPI` false → the browser finds players itself and Abacus counts likes.
- `js/fx.js` + `css/fx.css`: decorative effects only (logo swing, top loading bar, like hearts, save fly-in, picture tilt, title letters, heading decode, shuffle flip, typing "drip" rains players). It wraps `rb`, `toggleLike` and `toggleFav`; everything checks `reduced` / `html.calm`.
- Catalog (`js/catalog.js`, `css/catalog.css`, routes `/catalog` and `/catalog/<assetId>`, `S.mode = 'catalog'`): Hub tables `items` (aid, name, type, n, img) and `wear` (aid, id, rnd); `/api/items?t=<types>`, `/api/item?id=`, `/api/feed?item=<aid>`, `/api/item-pic` (POST, fills missing pictures, rbxcdn links only). The style chips were removed from the page; the Hub still answers `&q=<style>`.
- Do not put `scroll-padding-top` on `html`: with the sticky top bar it made every keystroke in the top search scroll the page.
- Outfit price everywhere (card tag, Most expensive, details, Wearing now) comes from `priceAssets()` in panel.js: body parts, heads, shoes and animations from one bundle count once at the bundle price (`groupAssets`, catalog `/v1/assets/{id}/bundles`).
