const cloneSites = (sitesToClone) => sitesToClone.map((site) => ({
  ...site,
  data: JSON.parse(JSON.stringify(site.data)),
}));

export const serializeConfig = ({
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
}) => JSON.stringify({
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
  sites: cloneSites(sites),
}, null, 2);

export const parseConfig = (text) => JSON.parse(text);

export const downloadConfig = (config) => {
  const blob = new Blob([serializeConfig(config)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'iren-financials-config.json';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const readUploadedConfig = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = (event) => {
    try {
      resolve(parseConfig(event.target.result));
    } catch (error) {
      reject(error);
    }
  };
  reader.onerror = () => reject(reader.error);
  reader.readAsText(file);
});
