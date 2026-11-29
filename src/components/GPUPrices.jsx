import React, { useState } from 'react';
import { GPU_DISPLAY_NAMES, GPU_KEYS } from '../constants/gpus';
import { calculateRevenuePerMW } from '../model/siteProfit';
import Accordion from './shared/Accordion';

const GPU_GRID_COLUMNS = '250px 1fr 1fr 1fr 1fr 60px';

function GPUPrices({ prices, setPrices, hourlyRates, setHourlyRates, densities, setDensities, isOpen, setIsOpen }) {
  const [newGpuName, setNewGpuName] = useState('');
  const [newGpuPrice, setNewGpuPrice] = useState('');
  const [newGpuHourlyRate, setNewGpuHourlyRate] = useState('');
  const [newGpuDensity, setNewGpuDensity] = useState('');

  const updatePrice = (key, value) => {
    setPrices({ ...prices, [key]: value === '' ? '' : parseFloat(value) });
  };

  const handleBlur = (key, value) => {
    setPrices({ ...prices, [key]: value === '' ? 0 : parseFloat(value) || 0 });
  };

  const updateHourlyRate = (key, value) => {
    setHourlyRates({ ...hourlyRates, [key]: value === '' ? '' : parseFloat(value) });
  };

  const handleHourlyRateBlur = (key, value) => {
    setHourlyRates({ ...hourlyRates, [key]: value === '' ? 0 : parseFloat(value) || 0 });
  };

  const updateDensity = (key, value) => {
    setDensities({ ...densities, [key]: value === '' ? '' : parseFloat(value) });
  };

  const handleDensityBlur = (key, value) => {
    setDensities({ ...densities, [key]: value === '' ? 0 : parseFloat(value) || 0 });
  };

  const addNewGpuType = () => {
    if (!newGpuName.trim()) {
      alert('Please enter a GPU name');
      return;
    }

    const key = newGpuName.toLowerCase().replace(/\s+/g, '');

    if (Object.prototype.hasOwnProperty.call(prices, key)) {
      alert('This GPU type already exists');
      return;
    }

    setPrices({ ...prices, [key]: parseFloat(newGpuPrice) || 0 });
    setHourlyRates({ ...hourlyRates, [key]: parseFloat(newGpuHourlyRate) || 0 });
    setDensities({ ...densities, [key]: parseFloat(newGpuDensity) || 0 });

    setNewGpuName('');
    setNewGpuPrice('');
    setNewGpuHourlyRate('');
    setNewGpuDensity('');
  };

  const removeGpuType = (key) => {
    if (GPU_KEYS.includes(key)) {
      alert('Cannot delete default GPU types');
      return;
    }

    if (window.confirm(`Remove ${key} from GPU types?`)) {
      const newPrices = { ...prices };
      const newRates = { ...hourlyRates };
      const newDensities = { ...densities };
      delete newPrices[key];
      delete newRates[key];
      delete newDensities[key];
      setPrices(newPrices);
      setHourlyRates(newRates);
      setDensities(newDensities);
    }
  };

  return (
    <Accordion title="GPU Prices" isOpen={isOpen} onToggle={() => setIsOpen(!isOpen)}>
      <div style={{ display: 'grid', gridTemplateColumns: GPU_GRID_COLUMNS, gap: '1rem', alignItems: 'center', marginBottom: '1rem' }}>
        <div style={{ fontWeight: 'bold', color: '#495057' }}>GPU Type</div>
        <div style={{ fontWeight: 'bold', color: '#495057' }}>Unit Price ($)</div>
        <div style={{ fontWeight: 'bold', color: '#495057' }}>Hourly Rate ($/hr)</div>
        <div style={{ fontWeight: 'bold', color: '#495057' }}>GPUs per MW (IT)</div>
        <div style={{ fontWeight: 'bold', color: '#495057' }}>Revenue/MW ($M/yr)</div>
        <div></div>
      </div>

      {Object.keys(prices).map((key) => {
        const isDefault = GPU_KEYS.includes(key);
        return (
          <div key={key} className="input-row" style={{ gridTemplateColumns: GPU_GRID_COLUMNS, display: 'grid', gap: '1rem', alignItems: 'center' }}>
            <label>{GPU_DISPLAY_NAMES[key] || key.replace(/([A-Z])/g, ' $1').trim().toUpperCase()}</label>
            <input
              type="number"
              aria-label={`${GPU_DISPLAY_NAMES[key] || key} Unit Price`}
              value={prices[key]}
              onChange={(e) => updatePrice(key, e.target.value)}
              onBlur={(e) => handleBlur(key, e.target.value)}
            />
            <input
              type="number"
              step="0.01"
              aria-label={`${GPU_DISPLAY_NAMES[key] || key} Hourly Rate`}
              value={hourlyRates[key] || 0}
              onChange={(e) => updateHourlyRate(key, e.target.value)}
              onBlur={(e) => handleHourlyRateBlur(key, e.target.value)}
            />
            <input
              type="number"
              step="0.01"
              aria-label={`${GPU_DISPLAY_NAMES[key] || key} GPUs per MW (IT)`}
              value={densities[key] ?? 0}
              onChange={(e) => updateDensity(key, e.target.value)}
              onBlur={(e) => handleDensityBlur(key, e.target.value)}
            />
            <div aria-label={`${GPU_DISPLAY_NAMES[key] || key} Revenue/MW`}>
              ${calculateRevenuePerMW(densities[key], hourlyRates[key]).toFixed(2)}M
            </div>
            {!isDefault && (
              <button
                onClick={() => removeGpuType(key)}
                style={{
                  padding: '0.5rem',
                  backgroundColor: '#dc3545',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '0.875rem'
                }}
              >
                ×
              </button>
            )}
            {isDefault && <div></div>}
          </div>
        );
      })}

      <div style={{ marginTop: '1.5rem', paddingTop: '1.5rem', borderTop: '1px solid #dee2e6' }}>
        <h4 style={{ marginBottom: '1rem', color: '#495057' }}>Add New GPU Type</h4>
        <div className="input-row" style={{ gridTemplateColumns: GPU_GRID_COLUMNS, display: 'grid', gap: '1rem', alignItems: 'center' }}>
          <input
            type="text"
            placeholder="GPU Name"
            value={newGpuName}
            onChange={(e) => setNewGpuName(e.target.value)}
          />
          <input
            type="number"
            placeholder="Unit Price"
            value={newGpuPrice}
            onChange={(e) => setNewGpuPrice(e.target.value)}
          />
          <input
            type="number"
            step="0.01"
            placeholder="Hourly Rate"
            value={newGpuHourlyRate}
            onChange={(e) => setNewGpuHourlyRate(e.target.value)}
          />
          <input
            type="number"
            step="0.01"
            placeholder="GPUs per MW"
            aria-label="New GPU GPUs per MW (IT)"
            value={newGpuDensity}
            onChange={(e) => setNewGpuDensity(e.target.value)}
          />
          <div></div>
          <button
            onClick={addNewGpuType}
            style={{
              padding: '0.5rem',
              backgroundColor: '#28a745',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '0.875rem',
              fontWeight: 'bold'
            }}
          >
            +
          </button>
        </div>
      </div>
    </Accordion>
  );
}

export default GPUPrices;
