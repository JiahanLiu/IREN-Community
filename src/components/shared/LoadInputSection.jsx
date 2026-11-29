import React from 'react';
import { toMW } from '../../model/units';

function LoadInputSection({
  loadInputMode,
  sizeValue,
  sizeUnit,
  pue,
  itLoad,
  itLoadUnit,
  onModeChange,
  onSizeValueChange,
  onSizeValueBlur,
  onSizeUnitChange,
  onPueChange,
  onPueBlur,
  onItLoadChange,
  onItLoadBlur,
  onItLoadUnitChange,
}) {
  const totalLoadMW = toMW(sizeValue, sizeUnit);
  const derivedItLoadMW = totalLoadMW / (Number(pue) || 1);
  const derivedItLoadDisplay = derivedItLoadMW >= 1000
    ? `${(derivedItLoadMW / 1000).toFixed(2)} GW`
    : `${derivedItLoadMW.toFixed(1)} MW`;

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
              <span className="derived-it-load">
                IT Load: <strong>{derivedItLoadDisplay}</strong>
              </span>
            </div>
          </div>
        </>
      ) : (
        <div className="input-row">
          <label>IT Load</label>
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
        </div>
      )}
    </>
  );
}

export default LoadInputSection;
