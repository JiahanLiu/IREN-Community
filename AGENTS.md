# AGENTS.md

Guidance for coding agents working in this repository.

## Overview

This is a client-side-only React 18 + Vite 5 app that models IREN share price from per-site revenue and profit. There is no backend.

Three site types (`Colocation`, `Hyperscaler IaaS`, `IREN Cloud`) roll up into net profit. The roll-up then applies tax and SG&A, then a P/E ratio, to get market cap and share price for each scenario (CY2025 to CY2030).

## Commands

```bash
npm install
npm run dev          # http://localhost:5173
npm run build
npx vitest run       # single non-watch test run
```

`npm test` starts Vitest in watch mode. Do not use it in agent sessions.

Do not run `npm run deploy` unless asked. It bumps the version in `package.json` and pushes to `gh-pages`. Normal deploys already happen in `.github/workflows/deploy.yml` on every push to `main`.

## Architecture

- `src/App.jsx`: all top-level state (share params, scenarios, custom scenarios, sites), JSON config download and upload, and the aggregation into share price.
- `src/constants/defaults.js`: GPU prices and hourly rates, `DEFAULT_SCENARIO`, `DEFAULT_SCENARIO_PARAMS` (P/E and dilution), BTC revenue, time constants.
- `src/constants/sites.js`: `BASE_SITES` (each with `id`, `name`, `type`, `enabled`, `data`), `SCENARIO_SITE_OVERRIDES` keyed by scenario year then site `id`, and `buildScenarioSites()`.
- `src/utils/calculations.js`: pure profit functions for each site type, `applyOperationalPercent`, and the `calculateSiteNetProfit` dispatcher that switches on `site.type`.
- `src/utils/formatters.js`: display formatting.
- `src/components/`: one component per site type plus `GPUPrices` and `ScenarioMetricChart`. Shared UI pieces live in `src/components/shared/`.
- `src/test/`: Vitest + Testing Library (jsdom, globals enabled; setup in `src/test/setup.js`).

The project-structure section in `README.md` is out of date. Trust the actual tree over it.

```mermaid
flowchart LR
  defaults[defaults.js]
  sites[sites.js]
  build[buildScenarioSites]
  app[App.jsx state]
  calc[calculateSiteNetProfit]
  price[share price]

  defaults --> build
  sites --> build
  build --> app
  app --> calc
  calc --> price
```

## Common tasks

- **Add or modify a site:** edit `BASE_SITES` and add per-year entries to `SCENARIO_SITE_OVERRIDES`. Sites are disabled unless a scenario override enables them. Update `src/test/sites.test.js`.
- **Change a default assumption:** edit `defaults.js` and update `src/test/defaults.test.js`.
- **Change financial math:** keep the functions in `calculations.js` pure. Each result returns `steps` strings shown in the UI (`CalcSteps`), so update the step text along with the math. Add or adjust cases in `src/test/calculations.test.js`.
- **Add a GPU type:** update `DEFAULT_GPU_PRICES` and `DEFAULT_GPU_HOURLY_RATES`, the `gpus` and `defaultGpus` maps on sites, `GPUPrices.jsx`, and `GPUCountsSection.jsx`.

## Conventions and gotchas

- Units: money is in $M unless a comment says otherwise. Load is in MW. Shares are in millions. Percentages are stored as whole numbers (for example `85`, not `0.85`).
- Plain JavaScript and JSX; no TypeScript, linter, or formatter is configured. Match the existing style: functional components, hooks, and named exports for utils and constants.
- The JSON config upload in `App.jsx` accepts legacy keys (for example `veraRubinNVL144`). Keep that backward compatibility when renaming fields.
- `vite.config.js` sets `base: '/IREN-Community/'` for GitHub Pages. Do not change it casually.
- In tests, use `toBeCloseTo` for floating-point results and keep tests deterministic.

## Before finishing a change

Run `npx vitest run` and `npm run build`, and confirm both pass.
