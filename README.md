# Spacedronia Website

Pure **HTML, CSS, JavaScript, and JSON** frontend with a modular **Cloudflare Worker** backend scaffold.

## Project Structure

```text
Spacedronia_website/
├── dev-server.js                        # Local static server (npm run dev)
├── package.json
├── frontend/                            # Drag this folder to Cloudflare Pages
│   ├── index.html, updates.html, blog.html, log.html, wiki.html, gallery.html
│   ├── data/                            # Content JSON files
│   │   ├── site.json                    # Title, version, Steam links, header logo
│   │   ├── blog.json                    # Blog / devlog posts (published anytime)
│   │   ├── updates.json                 # Upcoming updates / milestones
│   │   ├── wiki.json                    # Wiki articles
│   │   └── gallery.json                 # Images & looping GIF/video clips
│   ├── assets/
│   │   ├── images/                      # Screenshots, logo_text, favicon_io/
│   │   └── videos/                      # Looping clips (flying.gif / flying.mp4)
│   └── src/
│       ├── css/                         # Modular CSS (tokens, reset, layout, header, footer, components, prose, pages/)
│       └── js/                          # Modular ES scripts (core/, effects/, ui/, pages/)
└── backend/                             # Empty modular Cloudflare Worker scaffold
    └── src/
        ├── index.js                     # Router entry point
        ├── http.js                      # CORS & JSON helpers
        └── routes/health.js             # GET /api/health
```

## Run Locally

```bat
npm run dev
```

Open **http://localhost:3000**.
