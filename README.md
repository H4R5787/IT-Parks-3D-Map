# Campus3D Atlas

**Interactive 3D map of 100 Indian IT parks, exploded corporate building models, and a real-world IT career switch simulator.**

Campus3D Atlas combines geospatial 3D mapping, architectural interior inspection, and an interactive software engineering career simulation in a single fast web application — built to run directly on GitHub Pages with zero backend required.

---

## Overview

Exploring where India's largest technology companies sit, how their campuses are laid out, how metro and rail lines connect them, and what it feels like to switch jobs across IT hubs is usually scattered across maps, directories, and spreadsheets. **Campus3D Atlas** brings everything into one unified workspace:

- **100 Verified IT Parks** spanning **21 states & union territories** and **40 cities** (including Bengaluru, Hyderabad, Pune, Mumbai, Navi Mumbai, Chennai, Gurugram, Noida, Kolkata, Kochi, Thiruvananthapuram, Gandhinagar, and emerging Tier-2 hubs).
- **Real-World 3D Footprints & Transit** powered by OpenStreetMap building geometry on Esri World Imagery, featuring **31 transit-connected IT parks**, **93 operational corridors** (**47 metro** + **46 suburban/rail**), and **40 named station markers**.
- **30 Exploded 3D Building Models** allowing interactive floor-by-floor interior inspection for flagship campuses including TCS, Wipro, Infosys, HCLTech, Tech Mahindra, Accenture, IBM, and more.
- **Career Switch Simulation** modeling the full Indian software engineer switching lifecycle — resume scoring, ATS screening, 5-round interviews, FY25–26 New Tax Regime salary & monthly in-hand breakdown, offer negotiation, retention counters, notice period tracking, and an **animated 3D office-to-office journey map** where your engineer steps out of the old building's doorway, commutes or flies to the new city, and walks straight into the new company's entrance.

---

## Core Features

### 1. IT Parks 3D Map
- Browse and filter **100 IT parks** by search query (park, building, or company), state/UT, and city.
- Switch between **Satellite**, **Street**, and **Light** basemaps and toggle **Day**, **Golden**, or **Night** lighting moods.
- Inspect building footprints with **Glass**, **Interior**, and **X-Ray** visibility modes, animated ambient traffic, and 3D/Top/Street/All-Parks camera presets.
- View verified tenant directories, building specs, operational metro/rail stations, and one-click links to Google Maps & Street View.

### 2. Exploded 3D Building Studio
- Inspect **30 flagship corporate buildings** (plus real OSM buildings selected directly from any IT park map) in an interactive Three.js 3D studio.
- Separate floors vertically, rotate 360°, and explore labeled architectural layers and campus reference details.

### 3. IT Career Switch Simulation
- Start as an engineer at **TCS (ITPL Whitefield, Bengaluru)** and progress through sprints, DSA/LeetCode practice, system design prep, and annual appraisals.
- Apply across **25 curated roles** located at real Indian IT parks with realistic city living costs, notice-period effects, and CTC hike ranges.
- Complete multi-round interviews, negotiate fixed/variable/ESOP offers, handle retention counter-offers, serve notice, and track your career history (persisted automatically in `localStorage`).
- Watch the **3D Switch Journey Map** animate every move in 3 acts:
  1. **Exit Old Office** — emerges through the glowing exit doorway of the exact origin building and walks out along the campus footpath.
  2. **Travel / Relocate** — drives across the city or flies along a curved arc across India between real park coordinates.
  3. **Enter New Office** — walks up the destination walkway and steps right inside the glowing entrance door of the new company's tower.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | React 19 + TypeScript |
| Build Tool | Vite 8 (`base: './'` for GitHub Pages) |
| Styling | Tailwind CSS v4 (`Plus Jakarta Sans` + `JetBrains Mono`) |
| 3D Geospatial Map | MapLibre GL JS + Esri World Imagery + OpenStreetMap |
| 3D Building Studio | Three.js |
| Icons | Lucide React |
| Testing | Node built-in test runner (`node:test`) via `tsx` |
| Deployment | GitHub Actions → GitHub Pages |

---

## Project Structure

```text
.
├── .github/workflows/deploy.yml   # Automated GitHub Pages CI/CD pipeline
├── public/
│   ├── .nojekyll                  # Prevents Jekyll from stripping assets
│   └── maplibre-gl-worker.mjs     # Self-hosted MapLibre Web Worker
├── src/
│   ├── components/
│   │   ├── RealMap3DPark.tsx      # 3D satellite map, footprints, transit & HUD
│   │   ├── RealParkInspector.tsx  # Buildings, companies & sources side panel
│   │   ├── OsmBuilding3DStudio.tsx# Exploded 3D view for OSM buildings
│   │   ├── CampusExplodedWorkspace.tsx # Flagship 30-campus 3D studio
│   │   ├── CareerSwitchGame.tsx   # Career simulation dashboard & job board
│   │   └── career/                # Resume, interviews, offers & SwitchJourneyMap
│   ├── data/
│   │   ├── osmParks/              # 100 IT park GeoJSON datasets + railways.json
│   │   ├── campuses.ts            # 30 flagship exploded campus definitions
│   │   └── careerData.ts          # 25 job roles & Indian city living costs
│   ├── utils/
│   │   ├── careerGame.ts          # Tax, CTC, ATS, rounds & notice period logic
│   │   └── switchJourney.ts       # Doorway placement, bezier arcs & animation math
│   ├── App.tsx                    # Top-level 3-zone shell & view routing
│   └── index.css                  # Tailwind v4 theme, map HUD & animations
├── index.html
└── vite.config.ts
```

---

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local Vite development server on port 3000 |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run build` | Build the production static bundle into `dist/` |
| `npm run preview` | Preview the built `dist/` bundle locally |

### Run Unit Tests

```bash
npx tsx --test src/utils/careerGame.test.ts src/utils/switchJourney.test.ts
```

---

## Hosting on GitHub Pages

This repository is pre-configured for zero-config GitHub Pages deployment (`base: './'`, `public/.nojekyll`, and relative MapLibre worker loading):

1. Push this repository to GitHub on the `main` branch.
2. Open your repository on GitHub and go to **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.
4. The workflow at `.github/workflows/deploy.yml` builds and publishes `dist/` automatically to:
   ```text
   https://<your-username>.github.io/<repo-name>/
   ```

You can also run it manually anytime from **Actions → Deploy to GitHub Pages → Run workflow**.

---

## Data & Attribution

- **Satellite & Basemap Tiles**: Esri World Imagery / OpenStreetMap contributors
- **Building Footprints & Transit Corridors**: Derived from OpenStreetMap extracts and verified campus directories
- **Tax & Salary Calculations**: Modeled on India's New Tax Regime (FY25–26) for simulation purposes
