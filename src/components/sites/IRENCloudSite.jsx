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

function IRENCloudSite({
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

  const getDCCostPerMW = () => {
    if (site.data.dcType === 'retrofit') return 0;
    if (site.data.newDcType === 't3-liquid') return 15;
    if (site.data.newDcType === 't2-liquid') return 8;
    if (site.data.newDcType === 't2-air') return 2;
    return site.data.dcCostPerMW || 0;
  };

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
                    extraInputs={
                      <NumberField
                        label="Paid Off (%)"
                        value={site.data.gpuPaidOffPercent ?? 0}
                        onChange={(value) => update('gpuPaidOffPercent', value)}
                        min="0"
                        max="100"
                        step="1"
                      />
                    }
                  />

                  <YesNoField
                    label="Auto Calculate Base Revenue from GPU Counts?"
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
                    label="Base Revenue ($M)"
                    value={displayedRevenue}
                    onChange={(value) => update('toplineRevenue', value)}
                    disabled={site.data.autoCalculateRevenue}
                  />
                  <NumberField
                    label="Project EBITDA Margin (%)"
                    value={site.data.ebitdaMargin}
                    onChange={(value) => update('ebitdaMargin', value)}
                  />
                  <NumberField
                    label="GPU Deployment Period (years)"
                    value={site.data.gpuUsefulLife}
                    onChange={(value) => update('gpuUsefulLife', value)}
                    fallback={1}
                  />
                  <NumberField
                    label="GPU Residual Value Percentage (%)"
                    value={site.data.residualValue ?? 0}
                    onChange={(value) => update('residualValue', value)}
                  />

                  <div className="input-row">
                    <label>Data Center Type</label>
                    <select
                      value={site.data.dcType}
                      onChange={(e) => {
                        const dcType = e.target.value;
                        if (dcType === 'new') {
                          const newDcType = site.data.newDcType || 't3-liquid';
                          let dcCostPerMW = 15;
                          if (site.data.dcCostPerMW && site.data.dcCostPerMW > 0) {
                            dcCostPerMW = site.data.dcCostPerMW;
                          } else if (newDcType === 't2-liquid') {
                            dcCostPerMW = 8;
                          } else if (newDcType === 't2-air') {
                            dcCostPerMW = 2;
                          }
                          updateSite(site.id, { dcType: 'new', newDcType, dcCostPerMW });
                        } else {
                          update('dcType', dcType);
                        }
                      }}
                    >
                      <option value="retrofit">Retrofit DC</option>
                      <option value="new">New DC</option>
                    </select>
                  </div>

                  {site.data.dcType === 'retrofit' ? (
                    <>
                      <NumberField
                        label="Retrofit Capex per MW ($M)"
                        value={site.data.retrofitCapexPerMW ?? 0}
                        onChange={(value) => update('retrofitCapexPerMW', value)}
                      />
                      <NumberField
                        label="DC Useful Lifetime (years)"
                        value={site.data.dcLifetime ?? 20}
                        onChange={(value) => update('dcLifetime', value)}
                        fallback={1}
                      />
                    </>
                  ) : (
                    <>
                      <div className="input-row">
                        <label>New DC Type</label>
                        <select
                          value={site.data.newDcType || 't3-liquid'}
                          onChange={(e) => {
                            const type = e.target.value;
                            const updates = { newDcType: type };
                            if (type === 't3-liquid') updates.dcCostPerMW = 15;
                            else if (type === 't2-liquid') updates.dcCostPerMW = 8;
                            else if (type === 't2-air') updates.dcCostPerMW = 2;
                            updateSite(site.id, updates);
                          }}
                        >
                          <option value="t3-liquid">T3 Liquid Cooled</option>
                          <option value="t2-liquid">T2 Liquid Cooled</option>
                          <option value="t2-air">T2 Air Cooled</option>
                          <option value="custom">Custom DC</option>
                        </select>
                      </div>
                      <NumberField
                        label="Cost per MW IT Load ($M/MW)"
                        value={site.data.dcCostPerMW ?? getDCCostPerMW()}
                        onChange={(value) => update('dcCostPerMW', value)}
                      />
                      <NumberField
                        label="DC Useful Lifetime (years)"
                        value={site.data.dcLifetime ?? 20}
                        onChange={(value) => update('dcLifetime', value)}
                        fallback={1}
                      />
                    </>
                  )}

                  <div className="input-row">
                    <label>Prepayment Basis</label>
                    <div className="radio-group">
                      <label>
                        <input
                          type="radio"
                          checked={site.data.prepaymentMode === 'revenue'}
                          onChange={() => update('prepaymentMode', 'revenue')}
                        />
                        % of Revenue
                      </label>
                      <label>
                        <input
                          type="radio"
                          checked={(site.data.prepaymentMode || 'gpu') === 'gpu'}
                          onChange={() => update('prepaymentMode', 'gpu')}
                        />
                        % of GPU Cost
                      </label>
                    </div>
                  </div>
                  {(site.data.prepaymentMode || 'gpu') === 'gpu' ? (
                    <NumberField
                      label="Prepayment % of GPU Cost"
                      value={site.data.prepaymentGpuPercent ?? 0}
                      onChange={(value) => update('prepaymentGpuPercent', value)}
                    />
                  ) : (
                    <NumberField
                      label="Prepayment % of Revenue"
                      value={site.data.prepaymentRevenuePercent ?? 0}
                      onChange={(value) => update('prepaymentRevenuePercent', value)}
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
                    value={site.data.interestRate ?? 7}
                    onChange={(value) => update('interestRate', value)}
                    step="0.1"
                  />
                  <NumberField
                    label="Loan Term (years)"
                    value={site.data.debtYears ?? 5}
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

export default IRENCloudSite;
