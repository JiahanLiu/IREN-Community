# IREN Community | Financials

A React-based financial analysis tool for IREN stock valuation. This application allows users to model and analyze various revenue streams including Colocation, Hyperscaler IaaS, and IREN Cloud operations.

## Features

- **Share Price Calculation**: Calculate share price based on Market Cap and Fully Diluted Shares
- **Multiple Site Types**:
  - Colocation sites with customizable load, PUE, and revenue parameters
  - Hyperscaler IaaS sites with contract modeling and GPU depreciation
  - IREN Cloud sites with GPU deployment and datacenter cost analysis
- **GPU Pricing**: Configurable pricing for various GPU types (GB300, B200, B300, MI350X)
- **Contract Gap Analysis**: Model improvements in contract negotiations relative to Nebius benchmarks
- **Pre-configured Sites**: Includes default configurations for Prince George, Mackenzie, Canal Flats, Horizon 1-10, and Sweetwater sites

## Local Development

### Prerequisites

- Node.js (v16 or higher)
- npm

### Installation

```bash
npm install
```

### Run Development Server

```bash
npm run dev
```

The app will be available at `http://localhost:5173`

### Build for Production

```bash
npm run build
```

## GitHub Pages Deployment

Every push to `main` deploys the site. The `.github/workflows/deploy.yml` workflow runs the tests, builds the app, and publishes `dist/` to the `gh-pages` branch. GitHub Pages serves that branch at `https://[your-username].github.io/IREN-Community/`.

### Release a new version

```bash
npm run deploy
```

This bumps the patch version in `package.json`, commits and tags it (for example `v3.0.1`), and pushes to `main`, which triggers the deploy. The working tree must be clean. For a minor or major release, run `npm version minor` or `npm version major`, then `git push --follow-tags origin main`.

### First-time Setup

1. Go to your repository settings → Pages
2. Set the source to "Deploy from a branch", branch `gh-pages`, folder `/ (root)`
3. Push to `main`

## Tech Stack

- **React 18**: UI framework
- **Vite**: Build tool and dev server
- **CSS3**: Custom styling with modern CSS features

## Project Structure

```
iren-community/
├── src/
│   ├── constants/               # Numbers you edit
│   │   ├── operational.js       # % of year operational per site per year
│   │   ├── gpus.js              # GPU_TYPES (price, rate, density)
│   │   ├── sites.js             # Site definitions and phases
│   │   └── scenarios.js         # P/E, dilution, BTC, tax/SG&A
│   ├── model/                   # Pure financial math
│   ├── components/
│   │   ├── sites/               # One form per site type
│   │   └── shared/              # Accordion, NumberField, etc.
│   ├── utils/
│   ├── test/
│   ├── App.jsx                  # Top-level state
│   └── main.jsx
├── index.html
├── package.json
└── vite.config.js
```

## License

This project is private and proprietary.
