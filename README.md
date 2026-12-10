# Spacedronia Website (v0.0.2)

Pure **HTML, CSS, JavaScript, and JSON** frontend hosted on **Cloudflare Pages**, paired with a zero-cost **Cloudflare Worker + D1 (SQLite)** backend for the upcoming Blueprints system.

---

## Project Structure

```text
Spacedronia_website/
├── dev-server.js                        # Local static server + local Blueprints API (npm run dev)
├── package.json
├── wrangler.jsonc                       # Cloudflare Pages / Workers static assets config
├── frontend/                            # Static site root
│   ├── _headers                         # Security & cache headers
│   ├── index.html                       # Front page (Updates, Blueprints, Gallery, Socials)
│   ├── updates.html                     # Updates / devlog hub
│   ├── blueprints.html                  # Blueprints page (currently "Coming soon.", full UI preserved)
│   ├── blog.html                        # Blog archive & post reader
│   ├── log.html                         # Alias for blog archive & reader
│   ├── wiki.html                        # Wiki index & article reader
│   ├── gallery.html                     # Full gallery & lightbox viewer
│   ├── data/                            # Content JSON files
│   │   ├── site.json                    # Title, version, logo, Steam config, socials, blueprints flags
│   │   ├── blog.json                    # Updates / devlog posts (#001, #002, ...)
│   │   ├── updates.json                 # Optional roadmap milestones
│   │   ├── blueprints.json              # Static fallback list for blueprints
│   │   ├── wiki.json                    # Wiki articles
│   │   └── gallery.json                 # Images & looping GIF/video clips
│   ├── assets/
│   │   ├── images/                      # Screenshots, logo_text, favicon_io/
│   │   ├── videos/                      # Looping clips (flying.mp4)
│   │   └── press/                       # Press assets folder
│   └── src/
│       ├── css/                         # Modular CSS
│       │   ├── main.css                 # Shared entry point
│       │   ├── tokens.css               # Colors, fonts (Aldrich / Chakra Petch), spacing
│       │   ├── reset.css                # Base reset & starfield canvas background
│       │   ├── layout.css               # Containers & responsive grids
│       │   ├── header.css               # Spacedronia menu buttons & mobile 3-line menu (<= 860px)
│       │   ├── footer.css               # Minimal footer & version tag
│       │   ├── panels.css               # Modular panels & blueprint grid cards
│       │   ├── buttons.css              # Buttons & status pills
│       │   ├── hover-rules.css          # Keeps cards flat on hover (no rise-up animation)
│       │   ├── prose.css                # Rich article formatting for posts & wiki
│       │   └── pages/                   # Page-specific CSS (home, updates, blueprints, blog, wiki, gallery)
│       └── js/                          # Modular ES scripts
│           ├── core/                    # layout, header, footer, data, html, cards, blocks, blueprint-validator
│           ├── effects/starfield.js     # Animated relocating stars (fade in, shine once, fade out, move)
│           ├── ui/lightbox.js           # Full-screen image & looping video viewer
│           └── pages/                   # Page controllers (home, updates, blueprints, blog/, wiki/, gallery)
└── backend/                             # Cloudflare Worker + D1 API (locked by default)
    ├── wrangler.toml                    # Worker config (ALLOW_SUBMISSIONS = "false", free-tier caps)
    ├── schema.sql                       # D1 SQLite schema (blueprints, votes, upload rate limits)
    ├── package.json
    └── src/
        ├── index.js                     # API router (/api/health, /api/blueprints/*)
        ├── http.js                      # CORS & JSON response helpers
        ├── routes/
        │   ├── health.js                # GET /api/health
        │   └── blueprints.js            # List, upload, download, thumbnail, upvote/downvote
        └── services/
            └── blueprintValidator.js    # Strict Spacedronia JSON & image magic-byte verifier
```

---

## Features (v0.0.2)

* **Spacedronia-styled Navigation:** In-game menu-style header buttons that automatically collapse into a 3-line toggle menu on screens `<= 860px`.
* **Front Page (`/`):** Single unified container holding:
  * **Updates:** Clickable card linking to `/updates` with individual full-card clickable posts (`#002 - Steam Wishlist Page` with an `UPCOMING` badge, and `#001 - What is Spacedronia`).
  * **Blueprints:** Card with `UPCOMING` badge linking to `/blueprints`.
  * **Gallery:** Side-by-side preview (`2px` gap, no captions) populated directly from `frontend/data/gallery.json`.
  * **Socials:** Full-width bar for YouTube, X, TikTok, and Reddit (`@spacedronia`) configured in `frontend/data/site.json`.
* **Hover & Background Polish:** Cards stay stationary on hover while inner content (thumbnails, titles, icons) animates subtly. Deep-space starfield stars fade in, shine once, fade out, and relocate.
* **Blueprints System (Built & Ready, Currently Locked):**
  * `/blueprints` currently displays **Coming soon.** (the full upload, verification, voting, search/sort, download, and in-game `data/saved_drones/` guide UI is commented out in `frontend/src/js/pages/blueprints.js` and `frontend/blueprints.html`).
  * Both client and server enforce strict Spacedronia schema validation (`version`, `subGrids.main_grid`, valid `parts[]`, max 512 KB, no binary/script payloads) and PNG/JPEG/WebP magic-byte verification.
  * **Zero hidden costs:** Uses Cloudflare Workers Free + D1 Free only (no R2), with `ALLOW_SUBMISSIONS = "false"` returning `403 Forbidden` until explicitly enabled, plus `MAX_BLUEPRINTS = "500"` and `MAX_UPLOADS_PER_HOUR = "5"` caps.

---

## Run Locally

```bat
npm run dev
```

Open **http://localhost:3000**.

Available routes: `/`, `/updates`, `/blueprints`, `/blog`, `/log`, `/wiki`, `/gallery`.

To test Blueprints uploads & voting locally (saves to `.local-blueprints/`, which is gitignored):

```powershell
# PowerShell
$env:ALLOW_SUBMISSIONS="true"; npm run dev
```

```bat
:: Command Prompt (CMD)
set ALLOW_SUBMISSIONS=true && npm run dev
```

---

## Updating Content

* **Add a blog/update post:** Add a new entry to the `"posts"` array in `frontend/data/blog.json`. Optional `"status"` (e.g., `"Upcoming"`) and `"statusHint"` fields display a badge in the top-right corner of the post card.
* **Add gallery media:** Drop images into `frontend/assets/images/` (or looping clips into `frontend/assets/videos/`) and list them in `frontend/data/gallery.json`. Both `/gallery` and the front-page Gallery card update automatically.
* **Update socials, Steam widget, or version:** Edit `frontend/data/site.json`.

---

## Unlocking & Deploying the Blueprints Backend (Later)

1. Uncomment the full UI in `frontend/src/js/pages/blueprints.js` and `#lightbox` in `frontend/blueprints.html`.
2. Create the free-tier D1 database and apply the schema:
   ```bat
   cd backend
   npx wrangler d1 create spacedronia-db
   ```
   Paste the `database_id` into `backend/wrangler.toml`, uncomment `[[d1_databases]]` and the `spacedronia.com/api/*` route, then run:
   ```bat
   npx wrangler d1 execute spacedronia-db --remote --file=./schema.sql
   ```
3. Set `ALLOW_SUBMISSIONS = "true"` in `backend/wrangler.toml` and `"uploadsEnabled": true` / `"votingEnabled": true` in `frontend/data/site.json`, then deploy:
   ```bat
   npm run deploy:backend
   ```
