import React, { useMemo, useState } from 'react';
import './App.css';
import GPUPrices from './components/GPUPrices';
import ColocationSite from './components/sites/ColocationSite';
import HyperscalerSite from './components/sites/HyperscalerSite';
import IRENCloudSite from './components/sites/IRENCloudSite';
import ScenarioMetricChart from './components/ScenarioMetricChart';
import ScenarioSelector from './components/ScenarioSelector';
import ShareParams from './components/ShareParams';
import ValuationSummary from './components/ValuationSummary';
import packageJson from '../package.json';
import {
  DEFAULT_GPU_HOURLY_RATES,
  DEFAULT_GPU_PRICES,
  DEFAULT_GPUS_PER_MW_IT,
} from './constants/gpus';
import {
  DEFAULT_DC_CAPEX_UNCOVERED_PERCENT,
  DEFAULT_GPU_CAPEX_UNCOVERED_PERCENT,
  DEFAULT_STARTING_CASH,
} from './constants/dilution';
import { NEW_SITE_DATA } from './constants/sites';
import {
  DEFAULT_SCENARIO,
  DEFAULT_SCENARIO_PARAMS,
  DEFAULT_VALUATION_INPUTS,
  SCENARIO_YEARS,
  getBtcRevenue,
  getMirantisRevenue,
} from './constants/scenarios';
import { calculateDefaultYearlyValuations, calculateYearlyValuations } from './model/dilution';
import { buildScenarioSites } from './model/siteData';
import { hasCapexOverride } from './model/siteProfit';
import { calculateValuation } from './model/valuation';
import { downloadConfig, readUploadedConfig } from './utils/configFile';
import { formatScenarioName } from './utils/formatters';

const cloneSites = (sitesToClone) => sitesToClone.map((site) => ({
  ...site,
  data: JSON.parse(JSON.stringify(site.data)),
}));

const DEFAULT_YEARLY = calculateDefaultYearlyValuations();
const DEFAULT_SCENARIO_SHARES = DEFAULT_YEARLY.byYear[DEFAULT_SCENARIO].fullyDilutedShares;

function App() {
  const [gpuPrices, setGpuPrices] = useState(DEFAULT_GPU_PRICES);
  const [gpuHourlyRates, setGpuHourlyRates] = useState(DEFAULT_GPU_HOURLY_RATES);
  const [gpuDensities, setGpuDensities] = useState(DEFAULT_GPUS_PER_MW_IT);

  const [useDirectSharesInput, setUseDirectSharesInput] = useState(false);
  const [directShares, setDirectShares] = useState(DEFAULT_SCENARIO_SHARES);
  const [startingCash, setStartingCash] = useState(DEFAULT_STARTING_CASH);
  const [dcCapexUncoveredPercent, setDcCapexUncoveredPercent] = useState(DEFAULT_DC_CAPEX_UNCOVERED_PERCENT);
  const [gpuCapexUncoveredPercent, setGpuCapexUncoveredPercent] = useState(DEFAULT_GPU_CAPEX_UNCOVERED_PERCENT);
  const [peRatio, setPeRatio] = useState(DEFAULT_SCENARIO_PARAMS[DEFAULT_SCENARIO].peRatio);
  const [corporateTaxRate, setCorporateTaxRate] = useState(DEFAULT_VALUATION_INPUTS.corporateTaxRate);
  const [taxLossShieldPercent, setTaxLossShieldPercent] = useState(DEFAULT_SCENARIO_PARAMS[DEFAULT_SCENARIO].taxLossShieldPercent);
  const [sgaExpense, setSgaExpense] = useState(DEFAULT_SCENARIO_PARAMS[DEFAULT_SCENARIO].sgaExpense);
  const [shareParamsOpen, setShareParamsOpen] = useState(true);
  const [gpuPricesOpen, setGpuPricesOpen] = useState(false);
  const [scenariosOpen, setScenariosOpen] = useState(true);
  const [selectedScenario, setSelectedScenario] = useState(DEFAULT_SCENARIO);
  const [customScenarios, setCustomScenarios] = useState([]);
  const [scenarioParameters, setScenarioParameters] = useState({ ...DEFAULT_SCENARIO_PARAMS });
  const [sites, setSites] = useState(() => buildScenarioSites(DEFAULT_SCENARIO));

  const updateSite = (id, newData) => {
    setSites(sites.map((site) =>
      site.id === id ? { ...site, data: { ...site.data, ...newData } } : site
    ));
  };

  const updateSiteName = (id, newName) => {
    setSites(sites.map((site) =>
      site.id === id ? { ...site, name: newName } : site
    ));
  };

  const toggleSite = (id) => {
    setSites(sites.map((site) =>
      site.id === id ? { ...site, enabled: !site.enabled } : site
    ));
  };

  const toggleSiteAccordion = (id) => {
    setSites(sites.map((site) =>
      site.id === id ? { ...site, accordionOpen: !site.accordionOpen } : site
    ));
  };

  const expandAll = () => {
    setShareParamsOpen(true);
    setGpuPricesOpen(true);
    setScenariosOpen(true);
    setSites(sites.map((site) => ({ ...site, accordionOpen: true })));
  };

  const collapseAll = () => {
    setShareParamsOpen(false);
    setGpuPricesOpen(false);
    setScenariosOpen(false);
    setSites(sites.map((site) => ({ ...site, accordionOpen: false })));
  };

  const applyUploadedConfig = (data) => {
    if (data.gpuPrices) setGpuPrices({ ...gpuPrices, ...data.gpuPrices });
    if (data.gpuHourlyRates) setGpuHourlyRates({ ...gpuHourlyRates, ...data.gpuHourlyRates });
    if (data.gpuDensities) setGpuDensities({ ...gpuDensities, ...data.gpuDensities });
    if (data.useDirectSharesInput !== undefined) setUseDirectSharesInput(data.useDirectSharesInput);
    if (data.directShares !== undefined) setDirectShares(data.directShares);
    if (data.startingCash !== undefined) setStartingCash(data.startingCash);
    if (data.dcCapexUncoveredPercent !== undefined) setDcCapexUncoveredPercent(data.dcCapexUncoveredPercent);
    if (data.gpuCapexUncoveredPercent !== undefined) setGpuCapexUncoveredPercent(data.gpuCapexUncoveredPercent);
    if (data.peRatio !== undefined) setPeRatio(data.peRatio);
    if (data.corporateTaxRate !== undefined) setCorporateTaxRate(data.corporateTaxRate);
    if (data.taxLossShieldPercent !== undefined) setTaxLossShieldPercent(data.taxLossShieldPercent);
    if (data.sgaExpense !== undefined) setSgaExpense(data.sgaExpense);
    if (data.selectedScenario !== undefined) setSelectedScenario(data.selectedScenario);
    if (data.customScenarios && Array.isArray(data.customScenarios)) {
      setCustomScenarios(data.customScenarios);
    }
    if (data.sites && Array.isArray(data.sites)) {
      setSites(cloneSites(data.sites).map((site) => ({
        ...site,
        accordionOpen: site.accordionOpen ?? true,
      })));
    }
  };

  const handleUpload = async (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;

    try {
      applyUploadedConfig(await readUploadedConfig(file));
      alert('Configuration loaded successfully!');
    } catch (error) {
      alert('Error loading configuration file. Please check the file format.');
      console.error('Upload error:', error);
    }
  };

  const updatePeRatio = (value) => {
    setPeRatio(value);
    setScenarioParameters((prev) => ({
      ...prev,
      [selectedScenario]: { ...prev[selectedScenario], peRatio: value },
    }));
  };

  const updateSgaExpense = (value) => {
    setSgaExpense(value);
    setScenarioParameters((prev) => ({
      ...prev,
      [selectedScenario]: { ...prev[selectedScenario], sgaExpense: value },
    }));
  };

  const updateTaxLossShieldPercent = (value) => {
    setTaxLossShieldPercent(value);
    setScenarioParameters((prev) => ({
      ...prev,
      [selectedScenario]: { ...prev[selectedScenario], taxLossShieldPercent: value },
    }));
  };

  const yearlyArgs = {
    gpuPrices,
    gpuHourlyRates,
    corporateTaxRate,
    startingCash,
    dcCapexUncoveredPercent,
    gpuCapexUncoveredPercent,
    getParams: (year) => scenarioParameters[year] || DEFAULT_SCENARIO_PARAMS[year],
  };

  const defaultYearly = useMemo(() => calculateYearlyValuations({
    ...yearlyArgs,
    getSites: (year) => buildScenarioSites(year),
  }), [
    gpuPrices,
    gpuHourlyRates,
    corporateTaxRate,
    startingCash,
    dcCapexUncoveredPercent,
    gpuCapexUncoveredPercent,
    scenarioParameters,
  ]);

  const yearly = useMemo(() => {
    if (!SCENARIO_YEARS.includes(selectedScenario)) return defaultYearly;
    return calculateYearlyValuations({
      ...yearlyArgs,
      getSites: (year) => (year === selectedScenario ? sites : buildScenarioSites(year)),
    });
  }, [
    defaultYearly,
    gpuHourlyRates,
    gpuPrices,
    corporateTaxRate,
    selectedScenario,
    sites,
    startingCash,
    dcCapexUncoveredPercent,
    gpuCapexUncoveredPercent,
    scenarioParameters,
  ]);

  const loadScenario = (scenarioName) => {
    setSelectedScenario(scenarioName);
    const params = scenarioParameters[scenarioName] || { peRatio: 30, sgaExpense, taxLossShieldPercent };
    setPeRatio(params.peRatio);
    setSgaExpense(params.sgaExpense);
    setTaxLossShieldPercent(params.taxLossShieldPercent);
    setSites(buildScenarioSites(scenarioName));
    const row = defaultYearly.byYear[scenarioName];
    if (row) setDirectShares(row.fullyDilutedShares);
  };

  const saveCustomScenario = (name) => {
    if (!name) return;
    const scenarioId = `custom-${Date.now()}`;
    const shares = useDirectSharesInput
      ? (directShares || 0)
      : (yearly.byYear[selectedScenario]?.fullyDilutedShares || 0);
    setScenarioParameters((prev) => ({
      ...prev,
      [scenarioId]: { peRatio, sgaExpense, taxLossShieldPercent, shares },
    }));
    setCustomScenarios([...customScenarios, {
      id: scenarioId,
      name,
      peRatio,
      shares,
      sgaExpense,
      taxLossShieldPercent,
      enabledSites: sites.filter((site) => site.enabled).map((site) => site.id),
      sites: cloneSites(sites),
    }]);
  };

  const deleteCustomScenario = (scenarioId) => {
    setCustomScenarios(customScenarios.filter((s) => s.id !== scenarioId));
    setScenarioParameters((prev) => {
      const { [scenarioId]: removed, ...rest } = prev;
      return rest;
    });
    if (selectedScenario === scenarioId) {
      loadScenario(DEFAULT_SCENARIO);
    }
  };

  const loadCustomScenario = (scenario) => {
    setSelectedScenario(scenario.id);
    const params = scenarioParameters[scenario.id] || {
      peRatio: scenario.peRatio,
      shares: scenario.shares,
      sgaExpense: scenario.sgaExpense,
      taxLossShieldPercent: scenario.taxLossShieldPercent,
    };
    setPeRatio(params.peRatio);
    setSgaExpense(params.sgaExpense);
    setTaxLossShieldPercent(params.taxLossShieldPercent);
    setDirectShares(params.shares || 0);

    if (scenario.sites && Array.isArray(scenario.sites)) {
      setSites(cloneSites(scenario.sites).map((site) => ({
        ...site,
        accordionOpen: site.accordionOpen ?? true,
      })));
    } else {
      setSites(sites.map((site) => ({
        ...site,
        enabled: scenario.enabledSites.includes(site.id),
      })));
    }
  };

  const deleteSite = (id) => {
    setSites(sites.filter((site) => site.id !== id));
  };

  const addSite = (type) => {
    setSites([...sites, {
      id: `site-${Date.now()}`,
      name: `New ${type} Site`,
      type,
      enabled: true,
      accordionOpen: true,
      data: JSON.parse(JSON.stringify(NEW_SITE_DATA[type])),
    }]);
  };

  const selectedRow = yearly.byYear[selectedScenario];
  const customShares = scenarioParameters[selectedScenario]?.shares;
  const computedShares = selectedRow?.fullyDilutedShares ?? customShares ?? 0;
  const fullyDilutedShares = useDirectSharesInput
    ? (directShares || 0)
    : computedShares;

  const valuation = selectedRow && !useDirectSharesInput && SCENARIO_YEARS.includes(selectedScenario)
    ? selectedRow.valuation
    : calculateValuation({
      sites,
      gpuPrices,
      gpuHourlyRates,
      btcRevenue: getBtcRevenue(selectedScenario),
      mirantisRevenue: getMirantisRevenue(selectedScenario),
      sgaExpense,
      corporateTaxRate,
      taxLossShieldPercent,
      peRatio,
      shares: fullyDilutedShares,
      dcCapexUncoveredPercent,
      gpuCapexUncoveredPercent,
    });

  const selectedScenarioName = customScenarios.find((scenario) => scenario.id === selectedScenario)?.name
    ?? formatScenarioName(selectedScenario);

  const capexOverrides = (field) =>
    sites
      .filter((site) => hasCapexOverride(site.data[field]))
      .map((site) => ({ id: site.id, name: site.name, percent: site.data[field] }));
  const dcCapexOverrides = capexOverrides('dcCapexUncoveredPercent');
  const gpuCapexOverrides = capexOverrides('gpuCapexUncoveredPercent');

  const siteComponents = {
    Colocation: ColocationSite,
    'Hyperscaler IaaS': HyperscalerSite,
    'IREN Cloud': IRENCloudSite,
  };

  return (
    <div className="app">
      <header className="header">
        <h1>IREN Community | Financials</h1>
      </header>

      <div className="container">
        <ScenarioSelector
          isOpen={scenariosOpen}
          setIsOpen={setScenariosOpen}
          selectedScenario={selectedScenario}
          customScenarios={customScenarios}
          onSelectScenario={loadScenario}
          onSelectCustomScenario={loadCustomScenario}
          onDeleteCustomScenario={deleteCustomScenario}
          onSaveCustomScenario={saveCustomScenario}
        />

        <ValuationSummary
          title={`${selectedScenarioName} Valuation Summary`}
          valuation={valuation}
        />

        <ScenarioMetricChart
          yearlyValuations={defaultYearly}
          useDirectSharesInput={useDirectSharesInput}
          directShares={directShares}
        />

        <div className="accordion-controls">
          <div className="control-btn-left">
            <button onClick={expandAll} className="control-btn">Expand All</button>
            <button onClick={collapseAll} className="control-btn">Collapse All</button>
          </div>
          <div className="control-btn-right">
            <button
              onClick={() => downloadConfig({
                gpuPrices,
                gpuHourlyRates,
                gpuDensities,
                useDirectSharesInput,
                directShares,
                startingCash,
                dcCapexUncoveredPercent,
                gpuCapexUncoveredPercent,
                peRatio,
                corporateTaxRate,
                taxLossShieldPercent,
                sgaExpense,
                selectedScenario,
                customScenarios,
                sites,
              })}
              className="control-btn"
            >
              Download Inputs
            </button>
            <button onClick={() => document.getElementById('file-upload').click()} className="control-btn">Upload Inputs</button>
            <input
              id="file-upload"
              type="file"
              accept=".json"
              onChange={handleUpload}
              className="hidden-file-input"
            />
          </div>
        </div>

        <ShareParams
          isOpen={shareParamsOpen}
          setIsOpen={setShareParamsOpen}
          peRatio={peRatio}
          onPeRatioChange={updatePeRatio}
          corporateTaxRate={corporateTaxRate}
          onCorporateTaxRateChange={setCorporateTaxRate}
          taxLossShieldPercent={taxLossShieldPercent}
          onTaxLossShieldPercentChange={updateTaxLossShieldPercent}
          sgaExpense={sgaExpense}
          onSgaExpenseChange={updateSgaExpense}
          useDirectSharesInput={useDirectSharesInput}
          onUseDirectSharesInputChange={setUseDirectSharesInput}
          startingCash={startingCash}
          onStartingCashChange={setStartingCash}
          dcCapexUncoveredPercent={dcCapexUncoveredPercent}
          onDcCapexUncoveredPercentChange={setDcCapexUncoveredPercent}
          gpuCapexUncoveredPercent={gpuCapexUncoveredPercent}
          onGpuCapexUncoveredPercentChange={setGpuCapexUncoveredPercent}
          dcCapexOverrides={dcCapexOverrides}
          gpuCapexOverrides={gpuCapexOverrides}
          directShares={directShares}
          onDirectSharesChange={setDirectShares}
          fullyDilutedShares={fullyDilutedShares}
          selectedScenario={selectedScenario}
          dilutionRow={selectedRow}
          convertibles={yearly.convertibles}
          principalSettlements={yearly.principalSettlements}
          pass1ByYear={yearly.pass1ByYear}
        />

        <GPUPrices
          prices={gpuPrices}
          setPrices={setGpuPrices}
          hourlyRates={gpuHourlyRates}
          setHourlyRates={setGpuHourlyRates}
          densities={gpuDensities}
          setDensities={setGpuDensities}
          isOpen={gpuPricesOpen}
          setIsOpen={setGpuPricesOpen}
        />

        <div className="sites-section">
          <div className="sites-header">
            <h3>Sites</h3>
            <div className="add-site-buttons">
              <button onClick={() => addSite('Colocation')}>+ Colocation</button>
              <button onClick={() => addSite('Hyperscaler IaaS')}>+ Hyperscaler IaaS</button>
              <button onClick={() => addSite('IREN Cloud')}>+ IREN Cloud</button>
            </div>
          </div>

          {sites.map((site) => {
            const SiteComponent = siteComponents[site.type];
            const result = valuation.siteResults.find((entry) => entry.site.id === site.id);
            if (!SiteComponent || !result) return null;

            return (
              <div key={site.id} className={`site-wrapper ${!site.enabled ? 'disabled' : ''}`}>
                <SiteComponent
                  site={site}
                  result={result}
                  gpuPrices={gpuPrices}
                  gpuHourlyRates={gpuHourlyRates}
                  modelDcCapexUncoveredPercent={dcCapexUncoveredPercent}
                  modelGpuCapexUncoveredPercent={gpuCapexUncoveredPercent}
                  updateSite={updateSite}
                  updateSiteName={updateSiteName}
                  toggleSite={toggleSite}
                  toggleAccordion={toggleSiteAccordion}
                  deleteSite={deleteSite}
                />
              </div>
            );
          })}
        </div>

        <div className="version-footer">
          <div className="disclaimer">Not Financial Advice</div>
          Version {packageJson.version}
        </div>
      </div>
    </div>
  );
}

export default App;
