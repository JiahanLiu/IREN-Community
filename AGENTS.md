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

Do not run `npm run deploy` unless asked. It bumps the patch version, commits and tags it, and pushes to `main`. Every push to `main` deploys: `.github/workflows/deploy.yml` runs the tests, builds, and publishes `dist/` to the `gh-pages` branch, which GitHub Pages serves.

## Architecture

- `src/constants/operational.js`: `SITE_OPERATIONAL_PERCENT` — one row per site, % per year (`null` = off, `0` = on but not earning).
- `src/constants/gpus.js`: `GPU_TYPES` — one entry per GPU (name, price, hourlyRate, gpusPerMW). Derived maps (`DEFAULT_GPU_PRICES`, etc.) come from this object.
- `src/constants/sites.js`: `SITES` (static fields + `phases`), `SITE_TYPE_DEFAULTS`, `NEW_SITE_DATA`.
- `src/constants/scenarios.js`: years, per-year P/E + SG&A, BTC and Mirantis revenue, base shares, tax defaults.
- `src/constants/dilution.js`: starting cash, uncovered DC/GPU capex %, 70/30 DC timing, DC ABF start year and 70% advance rate, outstanding shares, Nvidia warrants, prepaid forwards, convertible notes.
- `src/model/siteData.js`: `buildScenarioSites`, `getEffectiveGpus`, `getEffectiveRevenue`.
- `src/model/siteProfit.js`: per-type profit and operational %. Prepayment is `% of Revenue` or `% of GPU Cost` (`prepaymentMode`). Excess prepayment after GPUs does not reduce site DC debt; it can pay the company capex need in the dilution schedule. The uncovered DC/GPU capex % is paid from cash or dilution, so it is removed from Hyperscaler IaaS and IREN Cloud site debt and earns no interest. A site's `dcCapexUncoveredPercent` or `gpuCapexUncoveredPercent` (`null` = use the model value) overrides that % for the site's debt and capex dilution. `dcCapexPaidPercent` is already paid or funded from restricted cash and is taken from the year-before 30% DC share first.
- `src/model/dilution.js`: convertible shares, cash/capex dilution schedule, `calculateYearlyValuations`. Each year funds 70% of that year's new DC and 30% of next year's (net of already paid). GPU capex is funded in the same year. CY2026's funding gap uses December (1/12 of that year's DC and GPU, plus the full unpaid year-before share of CY2027 DC); the breakdown rows show the full year, including already-paid DC, and CY2026 GPU Financing and Dilution show actual disclosed GPU facilities, ATM, and convertible raises (`ACTUAL_CAPEX_FUNDING`, display only). From CY2027, DC ABF is capped at 70% of unencumbered DC (sites online last year, or this year at 50%+ operational). Extra prepayment after GPUs is used before cash. After cash, up to `CAPEX_PROFIT_PERCENT` (50%) of that year's positive net profit pays capex; the rest of the need is issued as shares, and the remaining profit adds to cash for the next year. Capex and negative-cash shares use that year's actual ATM average if one exists; otherwise they use the average of last year's price (actual ATM if it exists, else last year's modeled price) and this year's final share price, each floored at $1.
- `src/model/valuation.js`: `calculateValuation` rolls sites up to share price.
- `src/App.jsx`: top-level state and handlers. UI pieces live in `src/components/` (`sites/` for site type forms, `shared/` for inputs).
- `src/utils/formatters.js`: display formatting. `src/utils/configFile.js`: JSON download and upload.
- `src/test/`: Vitest + Testing Library (jsdom, globals enabled; setup in `src/test/setup.js`).

```mermaid
flowchart LR
  gpusFile[gpus.js]
  operationalFile[operational.js]
  sitesFile[sites.js]
  scenariosFile[scenarios.js]
  dilutionFile[dilution.js]
  build[buildScenarioSites]
  appState[App state]
  profit[siteProfit]
  dilutionModel[dilution schedule]
  valuation[calculateValuation]
  ui[ValuationSummary and Chart]

  sitesFile --> build
  operationalFile --> build
  gpusFile --> build
  build --> appState
  appState --> profit
  gpusFile --> profit
  profit --> valuation
  scenariosFile --> valuation
  valuation --> dilutionModel
  dilutionFile --> dilutionModel
  dilutionModel --> ui
```

## Common tasks

- **Add or modify a site:** add a row to `SITES` in `sites.js` (static fields + `phases`) and a matching row in `SITE_OPERATIONAL_PERCENT`. Sites are off in years set to `null`.
- **Change operational %:** edit `SITE_OPERATIONAL_PERCENT` in `operational.js`.
- **Change a default assumption:** edit `gpus.js`, `scenarios.js`, `sites.js`, or `dilution.js`. Update `src/test/valuation.test.js` golden values if the default valuation changes (see the `GOLDEN` note below).
- **Change dilution math:** keep functions in `model/dilution.js` pure. Share-count steps are shown in `ShareParams`, so update that text along with the math. Add or adjust cases in `src/test/dilution.test.js`.
- **Change financial math:** keep functions in `model/` pure. Profit results return `steps` strings shown in the UI (`CalcSteps`), so update the step text along with the math. Add or adjust cases in `src/test/siteProfit.test.js`.
- **Add a GPU type:** add one entry to `GPU_TYPES` in `gpus.js`. Name keys as type plus pricing year, for example `b3002027`. Order keys by pricing year, newest first.

## Conventions and gotchas

- Units: money is in $M unless a comment says otherwise. Load is in MW. Shares are in millions. Percentages are stored as whole numbers (for example `85`, not `0.85`).
- Plain JavaScript and JSX; no TypeScript, linter, or formatter is configured. Match the existing style: functional components, hooks, and named exports for utils and constants.
- JSON config download and upload do not need backward compatibility. When a field or GPU type is renamed, rename its config key to match the new name (for example `Vera Rubin - 2027 Pricing` is `veraRubin2027`). Do not keep legacy keys or fallbacks.
- `vite.config.js` sets `base: '/IREN-Community/'` for GitHub Pages. Do not change it casually.
- In tests, use `toBeCloseTo` for floating-point results and keep tests deterministic.
- `GOLDEN` in `src/test/valuation.test.js` pins default share price, market cap, revenue, earnings, and MW per year. `src/test/App.test.jsx` pins the default CY2027 share price shown in the UI (for example `$78.03`).
- When these golden tests fail because defaults in `src/constants/` changed, auto-fix them without asking: recompute the values with the default inputs, then update `GOLDEN` and the `App.test.jsx` share price strings. Only update the fields and years that actually changed. In the final message, list each fixed test by name and the fields that moved (old to new for share price). If a golden value moves when no default or math change explains it, treat it as a bug and report it instead of updating.
- Store user inputs; compute GPU counts, revenue, and valuation. Turning autoscale or auto-calculate off snapshots the current computed value into state.

## Before finishing a change

Run `npx vitest run` and `npm run build`, and confirm both pass.
