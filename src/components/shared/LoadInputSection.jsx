import React from 'react';
import { toMW } from '../../model/units';

function LoadInputSection({
  loadInputMode,
  sizeValue,
  sizeUnit,
  pue,
  itLoad,
  itLoadUnit,
  unusedItLoadMW,
  onModeChange,
  onSizeValueChange,
  onSizeValueBlur,
  onSizeUnitChange,
  onPueChange,
  onPueBlur,
  onItLoadChange,
  onItLoadBlur,
  onItLoadUnitChange,
  onUnusedItLoadChange,
  onUnusedItLoadBlur,
}) {
  const totalLoadMW = toMW(sizeValue, sizeUnit);
  const derivedItLoadMW = totalLoadMW / (Number(pue) || 1);
  const directItLoadMW = toMW(itLoad, itLoadUnit);
  const totalItLoadMW = loadInputMode === 'direct' ? directItLoadMW : derivedItLoadMW;
  const derivedItLoadDisplay = derivedItLoadMW >= 1000
    ? `${(derivedItLoadMW / 1000).toFixed(2)} GW`
    : `${derivedItLoadMW.toFixed(1)} MW`;

  const clampUnused = (value) => {
    const parsed = parseFloat(value);
    if (value === '' || Number.isNaN(parsed)) return 0;
    return Math.min(Math.max(parsed, 0), totalItLoadMW);
  };

  const unusedField = (
    <>
      <span className="unused-it-load-label">Unused MW IT</span>
      <input
        type="number"
        step="0.01"
        aria-label="Unused MW IT"
        className="unused-it-load-input"
        value={unusedItLoadMW ?? 0}
        onChange={(e) => onUnusedItLoadChange(e.target.value)}
        onBlur={(e) => onUnusedItLoadBlur(String(clampUnused(e.target.value)))}
      />
    </>
  );

  return (
    <>
      <div className="input-row">
        <label>Load Input Mode</label>
        <div className="radio-group">
          <label>
            <input
              type="radio"
              checked={loadInputMode === 'total'}
              onChange={() => onModeChange('total')}
            />
            Total Load + PUE
          </label>
          <label>
            <input
              type="radio"
              checked={loadInputMode === 'direct'}
              onChange={() => onModeChange('direct')}
            />
            DC IT Load
          </label>
        </div>
      </div>

      {loadInputMode === 'total' ? (
        <>
          <div className="input-row">
            <label>Site Size/Total Load</label>
            <div className="input-with-unit">
              <input
                type="number"
                value={sizeValue}
                onChange={(e) => onSizeValueChange(e.target.value)}
                onBlur={(e) => onSizeValueBlur(e.target.value)}
              />
              <select
                value={sizeUnit}
                onChange={(e) => onSizeUnitChange(e.target.value)}
              >
                <option value="MW">MW</option>
                <option value="GW">GW</option>
              </select>
            </div>
          </div>

          <div className="input-row">
            <label>PUE</label>
            <div className="pue-with-it-load">
              <input
                type="number"
                step="0.1"
                value={pue}
                onChange={(e) => onPueChange(e.target.value)}
                onBlur={(e) => onPueBlur(e.target.value)}
              />
              {unusedField}
              <span className="derived-it-load">
                IT Load: <strong>{derivedItLoadDisplay}</strong>
              </span>
            </div>
          </div>
        </>
      ) : (
        <div className="input-row">
          <label>IT Load</label>
          <div className="pue-with-it-load">
            <div className="input-with-unit">
              <input
                type="number"
                value={itLoad ?? 0}
                onChange={(e) => onItLoadChange(e.target.value)}
                onBlur={(e) => onItLoadBlur(e.target.value)}
              />
              <select
                value={itLoadUnit || 'MW'}
                onChange={(e) => onItLoadUnitChange(e.target.value)}
              >
                <option value="MW">MW</option>
                <option value="GW">GW</option>
              </select>
            </div>
            {unusedField}
          </div>
        </div>
      )}
    </>
  );
}

export default LoadInputSection;
