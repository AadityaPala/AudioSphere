# AudioSphere

A modern music library and discovery experience built around a YouTube-powered player. AudioSphere combines a personal track library with artist and track discovery, music recommendations, and enriched metadata such as album artwork, genre, release year, and lyrics.

<p align="center">
  <a href="https://audiosphere0211.vercel.app">Live application</a>
  ·
  <a href="https://github.com/AadityaPala/AudioSphere">Source code</a>
</p>

## Highlights

- **Personal music library** — add and remove YouTube tracks and manage a saved collection.
- **Integrated player** — play tracks in the application, switch between the Home and Now Playing views, and control the visibility of the video player without unmounting playback.
- **Music discovery** — search Audius and YouTube, browse Audius creators and their tracks, and resolve playable YouTube videos.
- **Community charts** — rank tracks saved across AudioSphere user libraries instead of relying on a third-party global chart.
- **Track enrichment** — retrieve album artwork and release metadata from iTunes, and lyrics from LRCLIB. Lyrics lookup tries an exact match first and validates search fallbacks.
- **Music recommendations** — surface tracks using library and listening-genre context through the connected recommendation service.
- **Responsive workspace** — resizable library, player, and information panels on larger screens, with an adapted layout for smaller screens.
- **Operational visibility** — the FastAPI service exposes health and Prometheus metrics endpoints.

## Architecture

AudioSphere is split into a React client, a Python metadata/discovery service, and compatible authentication/library APIs configured separately.

```text
                     ┌───────────────────────────┐
                     │       React + Vite        │
                     │     TypeScript client     │
                     └─────────────┬─────────────┘
                                   │
                 ┌─────────────────┼──────────────────┐
                 │                 │                  │
          Authentication       Music library      Metadata &
          / CAS API            API                discovery API
          VITE_CAS_URL         VITE_BACKEND_URL   VITE_PYTHON_URL
                                                     │
                                              ┌──────┴──────┐
                                              │  FastAPI    │
                                              │  service    │
                                              └──────┬──────┘
                                                     │
                               ┌─────────────────────┼──────────────────┐
                               │                     │                  │
                             Audius                YouTube          iTunes + LRCLIB
                         artist/track search     video search       metadata/lyrics
                               │                     │
                               └──────────┬──────────┘
                                          │
                                   FastAPI discovery
                                          │
                     Java library API ───┴─── Neon PostgreSQL
                      user playlists       AudioSphere chart
```

> **Service boundary:** the frontend expects authentication/CAS and music-library APIs at `VITE_CAS_URL` and `VITE_BACKEND_URL`. Those services are not implemented in this repository; provide compatible service deployments to use the complete application. This repository contains the React frontend and the FastAPI service.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4 |
| Backend | Python 3.11+, FastAPI, Uvicorn, HTTPX |
| Discovery and metadata | Audius API, YouTube Data API, iTunes Search API, LRCLIB |
| Observability and caching | Prometheus FastAPI Instrumentator, in-memory TTL cache |

## Repository layout

```text
AudioSphere/
├── backend/
│   ├── main.py                 # FastAPI application and metadata endpoints
│   ├── routers/
│   │   └── discovery.py        # Music discovery routes
│   ├── schemas/                # Request and response models
│   ├── services/               # Discovery and recommendation logic
│   ├── utils/                  # Shared music utilities
│   ├── Dockerfile
│   ├── pyproject.toml
│   └── uv.lock
└── frontend/
    ├── src/
    │   ├── components/         # Player, library, discovery and UI components
    │   ├── hooks/               # Player and onboarding state
    │   ├── services/            # API clients
    │   └── App.tsx
    └── package.json
```

## Getting started

### Prerequisites

- Node.js and npm
- Python 3.11 or later
- API credentials for the external services used by the features you want to run
- Compatible authentication/CAS and music-library API deployments

### 1. Configure the Python service

From the repository root:

```bash
cd backend
python -m venv .venv

# macOS / Linux
source .venv/bin/activate

# Windows PowerShell
# .venv\Scripts\Activate.ps1

python -m pip install --upgrade pip
python -m pip install -e . python-dotenv
```

Create `backend/.env`:

```dotenv
AUDIUS_API_KEY=your_audius_api_key
YOUTUBE_API_KEY=your_youtube_data_api_key
YOUTUBE_REGION_CODE=IN
```

Start the API:

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The service will be available at `http://localhost:8000`. Interactive API documentation is available at `http://localhost:8000/docs`.

### 2. Configure the frontend

Open a second terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env.local`:

```dotenv
VITE_GOOGLE_CLIENT_ID=your_google_oauth_client_id
VITE_CAS_URL=https://your-auth-service.example.com
VITE_BACKEND_URL=https://your-music-library-api.example.com
VITE_PYTHON_URL=http://localhost:8000
```

- `VITE_GOOGLE_CLIENT_ID` — Google Identity Services client ID used by the sign-in flow.
- `VITE_CAS_URL` — base URL of the compatible authentication/CAS API.
- `VITE_BACKEND_URL` — base URL of the compatible music-library API.
- `VITE_PYTHON_URL` — base URL of this repository's FastAPI service.

Run the frontend:

```bash
npm run dev
```

Vite prints the local development URL in the terminal (normally `http://localhost:5173`).

### 3. Build the frontend

From `frontend/`:

```bash
npm run build
npm run preview
```

## FastAPI endpoints

The Python service currently exposes the following main routes:

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Service health check |
| `GET` | `/metadata/enrich` | Retrieve artwork, genre, release year, and lyrics for a track |
| `GET` | `/discovery/home` | Home discovery data |
| `GET` | `/discovery/artists` | Popular artists |
| `GET` | `/discovery/tracks` | Legacy compatibility route; returns no third-party chart |
| `GET` | `/discovery/artists/{artist_id}` | Artist details |
| `GET` | `/discovery/artists/{artist_id}/tracks` | An artist's top tracks |
| `GET` | `/discovery/search` | Search artists and tracks |
| `GET` | `/discovery/resolve` | Resolve a track to a playable YouTube video |
| `POST` | `/recommendations` | Generate recommendations from seed-track data |

Prometheus metrics are exposed at `/metrics`.

The Java library API also exposes `GET /links/trending?limit=12`. It ranks tracks by the number of distinct users who currently have them saved. This is an all-time **Most Added on AudioSphere** chart; removed playlist entries and play events are not retained by the current library schema.

## Configuration notes

- Keep API keys and OAuth credentials out of source control. Only the public Google client ID belongs in the Vite configuration; never put private API keys in `VITE_*` variables.
- The external authentication and library services must allow the frontend origin through their CORS configuration.
- The FastAPI application's CORS allowlist includes the local Vite development origin and the deployed AudioSphere frontend origin configured in the source. Update it when using a different frontend host.
- Some discovery and enrichment results depend on upstream providers and their availability, quotas, and response data.

## License

No license file is currently included in this repository. Contact the repository owner before redistributing or reusing the project.
