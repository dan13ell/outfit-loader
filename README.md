# Outfit Loader

Neoficiální fanouškovská stránka: zadáš jméno hráče z Robloxu a uvidíš všechny jeho uložené outfity, ceny předmětů, barvy těla a kód pro Roblox Studio. Úvodní stránka Explore funguje jako sociální síť s outfity skutečných hráčů, lajky a řazením.

Běží na **https://outfitloader.dan13el.workers.dev**

## Adresy

| Adresa | Co ukáže |
| --- | --- |
| `/explore` | Explore: feed outfitů, lajky, nejdražší předměty |
| `/saved` | Uložené outfity (jen v tomto prohlížeči) |
| `/settings` | Nastavení |
| `/u/jméno` | Všechny outfity hráče (funguje i `/@jméno`) |

## Jak je to poskládané

```
public/              web, jak ho Cloudflare posílá prohlížeči
  index.html         kostra stránky (hlavička, levá lišta, feed, panely)
  css/               vzhled, rozdělený podle částí stránky
    base.css         barvy, písmo, základní prvky
    topbar.css       horní lišta a vyhledávání
    page.css, profile.css, grid.css, panel.css, overlays.css
    motion.css       animace
    palette.css, feed.css, social.css, shell.css   novější vrstvy vzhledu
    home.css         úvodní stránka: velké hledání a feed
  js/                kód, načítá se v tomto pořadí
    core.js          pomocné funkce, ikony, oznámení
    api.js           čtení dat z Robloxu (tempo, pauzy, záložní proxy, cache)
    items.js         typy předmětů, kostičková postavička
    emoji.js         animované emoji (Google Noto přes Lottie)
    motion.js        přechody a animace
    state.js         stav aplikace, motiv, nabídky
    search.js        hledání hráčů
    views.js         profil hráče a jeho načítání
    grid.js          mřížka outfitů a karty o hráči
    extras.js        ceny outfitů, zobrazení, skupiny
    likes.js         lajky
    explore.js       úvodní hledání a feed Explore (hotové příspěvky z /api/feed, po 20)
    panel.js         uložené outfity, boční panel s detailem
    viewer.js        prohlížeč obrázků, stahování, koláž
    controls.js      tlačítka, nastavení, zkratky
    fx.js            ozdobné animace (vypnou se v Settings)
    main.js          spuštění a adresy
src/worker.js        Cloudflare Worker: na /r/<služba>/<cesta> čte veřejná data Robloxu a chvíli je pamatuje,
                     /api/... předává Hubu
src/hub.js           Durable Object s vlastní SQLite databází: feed Explore (každé 2 minuty sám přidá
                     nové hráče), hledání stylů (meme, emo…), lajky (jeden na návštěvníka) a „Most liked“
wrangler.jsonc       nastavení pro Cloudflare
```

Všechny ostatní adresy (`/explore`, `/u/…`) dostanou `index.html` a stránka sama pozná, co ukázat.

## Nasazení

Každý push do větve `main` se sám nasadí, když je repozitář propojený s Workerem v Cloudflare:
Workers & Pages → `outfitloader` → Settings → Build → Connect → vybrat `dan13ell/outfit-loader`, větev `main`.
Build command nech prázdný, deploy command `npx wrangler deploy`.

Ručně: `npm install` a pak `npx wrangler deploy`.

## Vyzkoušení u sebe

```
npm install
npx wrangler dev
```

Pak otevři http://localhost:8787.

## Zdroje

- Data: veřejné API Robloxu. Mimo vlastní Worker přes RoProxy, záloha AllOrigins.
- Animované emoji: [Noto Emoji Animation](https://googlefonts.github.io/noto-emoji-animation/) od Googlu, licence CC BY 4.0.
- Lajky a feed: vlastní Durable Object na Cloudflare (placený Workers plán). Stránka otevřená z disku používá náhradní počítadlo [Abacus](https://abacus.jasoncameron.dev).

Stránka nemá nic společného se společností Roblox Corporation.
