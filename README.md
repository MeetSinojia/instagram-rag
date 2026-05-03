# Instagram RAG — Frontend

A minimal, dark-mode React interface for the Instagram RAG backend built with
FastAPI · Apify · ChromaDB · SQLite · OpenAI.

## Quick Start

```bash
npm install
npm run dev        # starts on http://localhost:3000
```

Vite proxies all `/api/*` requests to `http://localhost:8000` in dev mode,
so make sure your FastAPI server is running.

## Project Structure

```
src/
├── api.js                    # All fetch calls to FastAPI
├── icons.jsx                 # Shared SVG icon components
├── index.css                 # Global CSS variables & resets
├── main.jsx                  # React root
├── App.jsx                   # Shell + tab routing
├── App.module.css
└── views/
    ├── ScrapeView.jsx        # Scrape tab — input + 4-step progress
    ├── ScrapeView.module.css
    ├── AskView.jsx           # Ask tab — chat interface
    ├── AskView.module.css
    ├── LibraryView.jsx       # Library tab — indexed profile cards
    └── LibraryView.module.css
```

## Expected API Endpoints

| Method | Path | Body / Response |
|--------|------|-----------------|
| `POST` | `/scrape` | `{ username }` → `{ post_count, chunk_count }` |
| `POST` | `/query`  | `{ question }` → `{ answer, sources? }` |
| `GET`  | `/profiles` | `{ profiles: [...] }` |
| `DELETE` | `/profiles/:username` | — |

If `GET /profiles` is not implemented, the Library tab falls back to the
in-session list of profiles scraped during the current browser session.

## Environment

Create `.env.local` for custom API base URL (e.g. deployed backend):

```env
VITE_API_BASE=https://your-api.example.com
```

## Tech

- React 18 + Vite 5
- CSS Modules (zero runtime CSS-in-JS)
- DM Sans + DM Mono (Google Fonts)
- No other runtime dependencies
