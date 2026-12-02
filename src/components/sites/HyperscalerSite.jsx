import React from 'react';
import SiteOutputs from '../shared/SiteOutputs';
import SiteAccordionHeader from '../shared/SiteAccordionHeader';
import LoadInputSection from '../shared/LoadInputSection';
import CalcSteps from '../shared/CalcSteps';
import GPUCountsSection from '../shared/GPUCountsSection';
import NumberField from '../shared/NumberField';
import YesNoField from '../shared/YesNoField';
import { getEffectiveGpus, getEffectiveRevenue } from '../../model/siteData';
import { getUsedItLoadMW } from '../../model/units';
import { formatPercent } from '../../utils/formatters';

function HyperscalerSite({
  site,
  result,
  gpuPrices,
  gpuHourlyRates,
  modelDcCapexUncoveredPercent,
  modelGpuCapexUncoveredPercent,
  updateSite,
  updateSiteName,
  toggleSite,
  toggleAccordion,
  deleteSite,
}) {
  const update = (field, value) => {
    updateSite(site.id, { [field]: value });
  };

  const handleNumberChange = (field, value) => {
    update(field, value === '' ? '' : parseFloat(value));
  };

  const handleNumberBlur = (field, value, fallback = 0) => {
    const parsed = parseFloat(value);
    update(field, value === '' || Number.isNaN(parsed) ? fallback : parsed);
  };

  const displayedGpus = getEffectiveGpus(site.data);
  const displayedRevenue = getEffectiveRevenue(site, gpuHourlyRates);

  return (
    <div className="accordion">
      <SiteAccordionHeader
        site={site}
        result={result}
        updateSiteName={updateSiteName}
        toggleSite={toggleSite}
        toggleAccordion={toggleAccordion}
        deleteSite={deleteSite}
      />

      {site.accordionOpen && (
        <div className="accordion-content">
          {!site.enabled ? (
            <div className="disabled-message">
              Site Disabled. Please Enable to Input Parameters.
            </div>
          ) : (
            <>
              <div className="site-content-layout">
                <SiteOutputs result={result} />
                <div className="site-inputs">
                  <LoadInputSection
                    loadInputMode={site.data.loadInputMode}
                    sizeValue={site.data.sizeValue}
                    sizeUnit={site.data.sizeUnit}
                    pue={site.data.pue}
                    itLoad={site.data.itLoad}
                    itLoadUnit={site.data.itLoadUnit}
                    unusedItLoadMW={site.data.unusedItLoadMW ?? 0}
                    onModeChange={(mode) => update('loadInputMode', mode)}
                    onSizeValueChange={(value) => handleNumberChange('sizeValue', value)}
                    onSizeValueBlur={(value) => handleNumberBlur('sizeValue', value)}
                    onSizeUnitChange={(value) => update('sizeUnit', value)}
                    onPueChange={(value) => handleNumberChange('pue', value)}
                    onPueBlur={(value) => handleNumberBlur('pue', value, 1)}
                    onItLoadChange={(value) => handleNumberChange('itLoad', value)}
                    onItLoadBlur={(value) => handleNumberBlur('itLoad', value)}
                    onItLoadUnitChange={(value) => update('itLoadUnit', value)}
                    onUnusedItLoadChange={(value) => handleNumberChange('unusedItLoadMW', value)}
                    onUnusedItLoadBlur={(value) => handleNumberBlur('unusedItLoadMW', value)}
                  />

                  <YesNoField
                    label="Autoscale GPU Counts based on DC IT Load?"
                    value={site.data.autoscaleGPUs === true}
                    onChange={(enabled) => {
                      if (enabled) {
                        updateSite(site.id, {
                          autoscaleGPUs: true,
                          defaultDCITLoad: getUsedItLoadMW(site.data),
                        });
                      } else {
                        updateSite(site.id, {
                          autoscaleGPUs: false,
                          gpus: displayedGpus,
                        });
                      }
                    }}
                  />

                  <GPUCountsSection
                    gpuPrices={gpuPrices}
                    gpuValues={displayedGpus}
                    autoscaleGPUs={site.data.autoscaleGPUs}
                    onGpuChange={(gpuType, value) => update('gpus', { ...site.data.gpus, [gpuType]: value })}
                  />

                  <NumberField
                    label="Contract Years"
                    value={site.data.contractYears}
                    onChange={(value) => update('contractYears', value)}
                    fallback={1}
                  />
                  <NumberField
                    label="GPU Residual Value Percentage (%)"
                    value={site.data.residualValue ?? 0}
                    onChange={(value) => update('residualValue', value)}
                  />

                  <YesNoField
                    label="Auto Calculate Base Contract Revenue from GPU Counts"
                    value={site.data.autoCalculateRevenue === true}
                    onChange={(enabled) => {
                      if (enabled) {
                        update('autoCalculateRevenue', true);
                      } else {
                        updateSite(site.id, {
                          autoCalculateRevenue: false,
                          toplineRevenue: displayedRevenue,
                        });
                      }
                    }}
                  />

                  <NumberField
                    label="Base Contract Revenue ($M)"
                    value={displayedRevenue}
                    onChange={(value) => update('toplineRevenue', value)}
                    disabled={site.data.autoCalculateRevenue}
                  />
                  <NumberField
                    label="Project EBITDA Margin (%)"
                    value={site.data.ebitdaMargin}
                    onChange={(value) => update('ebitdaMargin', value)}
                  />

                  <div className="input-row">
                    <label>Hardware Cost Input Mode</label>
                    <select
                      value={site.data.hardwareMode}
                      onChange={(e) => update('hardwareMode', e.target.value)}
                    >
                      <option value="total">Total All-in Hardware Cost</option>
                      <option value="gpus">Calculate from GPU Count</option>
                    </select>
                  </div>

                  {site.data.hardwareMode === 'total' && (
                    <NumberField
                      label="Total Hardware Cost ($M)"
                      value={site.data.totalHardwareCost}
                      onChange={(value) => update('totalHardwareCost', value)}
                    />
                  )}

                  <NumberField
                    label="DC Cost per MW ($M)"
                    value={site.data.dcCostPerMW}
                    onChange={(value) => update('dcCostPerMW', value)}
                  />
                  <NumberField
                    label="DC Lifetime (years)"
                    value={site.data.dcLifetime}
                    onChange={(value) => update('dcLifetime', value)}
                    fallback={1}
                  />
                  <div className="input-row">
                    <label>Prepayment Basis</label>
                    <div className="radio-group">
                      <label>
                        <input
                          type="radio"
                          checked={(site.data.prepaymentMode || 'revenue') === 'revenue'}
                          onChange={() => update('prepaymentMode', 'revenue')}
                        />
                        % of Revenue
                      </label>
                      <label>
                        <input
                          type="radio"
                          checked={site.data.prepaymentMode === 'gpu'}
                          onChange={() => update('prepaymentMode', 'gpu')}
                        />
                        % of GPU Cost
                      </label>
                    </div>
                  </div>
                  {(site.data.prepaymentMode || 'revenue') === 'revenue' ? (
                    <NumberField
                      label="Prepayment % of Revenue"
                      value={site.data.prepaymentRevenuePercent ?? 0}
                      onChange={(value) => update('prepaymentRevenuePercent', value)}
                    />
                  ) : (
                    <NumberField
                      label="Prepayment % of GPU Cost"
                      value={site.data.prepaymentGpuPercent ?? 0}
                      onChange={(value) => update('prepaymentGpuPercent', value)}
                    />
                  )}
                  <NumberField
                    label="DC Capex Already Paid %"
                    value={site.data.dcCapexPaidPercent ?? 0}
                    onChange={(value) => update('dcCapexPaidPercent', value)}
                    min="0"
                    max="100"
                    step="0.1"
                  />
                  <NumberField
                    label="DC Capex Not Covered % - Site Override"
                    value={site.data.dcCapexUncoveredPercent ?? ''}
                    onChange={(value) => update('dcCapexUncoveredPercent', value === '' ? null : value)}
                    fallback={null}
                    placeholder={`Blank uses Global Model Parameters (${formatPercent(modelDcCapexUncoveredPercent)})`}
                    min="0"
                    max="100"
                  />
                  <NumberField
                    label="GPU Capex Not Covered % - Site Override"
                    value={site.data.gpuCapexUncoveredPercent ?? ''}
                    onChange={(value) => update('gpuCapexUncoveredPercent', value === '' ? null : value)}
                    fallback={null}
                    placeholder={`Blank uses Global Model Parameters (${formatPercent(modelGpuCapexUncoveredPercent)})`}
                    min="0"
                    max="100"
                  />
                  <NumberField
                    label="Interest Rate (%)"
                    value={site.data.interestRate}
                    onChange={(value) => update('interestRate', value)}
                    step="0.1"
                  />
                  <NumberField
                    label="Loan Term (years)"
                    value={site.data.debtYears}
                    onChange={(value) => update('debtYears', value)}
                    fallback={1}
                  />
                  <NumberField
                    label="Percentage of Year Operational (%)"
                    value={site.data.operationalPercent ?? 100}
                    onChange={(value) => update('operationalPercent', value)}
                    fallback={100}
                    min="0"
                    max="100"
                    step="0.1"
                  />
                </div>
              </div>
              <CalcSteps steps={result.steps} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default HyperscalerSite;
