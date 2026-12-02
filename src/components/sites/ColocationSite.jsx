import React from 'react';
import SiteOutputs from '../shared/SiteOutputs';
import SiteAccordionHeader from '../shared/SiteAccordionHeader';
import LoadInputSection from '../shared/LoadInputSection';
import CalcSteps from '../shared/CalcSteps';
import NumberField from '../shared/NumberField';
import { formatPercent } from '../../utils/formatters';

function ColocationSite({
  site,
  result,
  modelDcCapexUncoveredPercent,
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

                  <NumberField
                    label="Revenue per MW-yr (IT Load) ($M)"
                    value={site.data.revenuePerMW}
                    onChange={(value) => update('revenuePerMW', value)}
                    step="0.01"
                  />
                  <NumberField
                    label="DC Building Cost per MW ($M)"
                    value={site.data.dcCostPerMW}
                    onChange={(value) => update('dcCostPerMW', value)}
                  />
                  <NumberField
                    label="DC Useful Lifetime (years)"
                    value={site.data.dcLifetime}
                    onChange={(value) => update('dcLifetime', value)}
                    fallback={1}
                  />
                  <NumberField
                    label="Prepayment % of Revenue"
                    value={site.data.prepaymentRevenuePercent ?? 0}
                    onChange={(value) => update('prepaymentRevenuePercent', value)}
                  />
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

export default ColocationSite;
