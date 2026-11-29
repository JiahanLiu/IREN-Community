import React, { useState } from 'react';
import { GPU_DISPLAY_NAMES } from '../../constants/gpus';

function GPUCountsSection({
  gpuPrices,
  gpuValues,
  autoscaleGPUs,
  onGpuChange,
  extraInputs,
}) {
  const [gpuCountsOpen, setGpuCountsOpen] = useState(false);

  const getDisplayName = (gpuType) =>
    GPU_DISPLAY_NAMES[gpuType] || gpuType.replace(/([A-Z])/g, ' $1').trim().toUpperCase();

  return (
    <div className="gpu-inputs">
      <h4
        onClick={() => setGpuCountsOpen(!gpuCountsOpen)}
        style={{ cursor: 'pointer', userSelect: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
      >
        <span>GPU Counts</span>
        <span style={{ fontSize: '1.2em' }}>{gpuCountsOpen ? '−' : '+'}</span>
      </h4>
      {gpuCountsOpen && (
        <>
          {Object.keys(gpuPrices).map((gpuType) => (
            <div key={gpuType} className="input-row">
              <label>{getDisplayName(gpuType)}</label>
              <input
                type="number"
                value={gpuValues?.[gpuType] ?? 0}
                onChange={(e) => onGpuChange(gpuType, e.target.value === '' ? '' : parseFloat(e.target.value))}
                onBlur={(e) => onGpuChange(gpuType, e.target.value === '' ? 0 : parseFloat(e.target.value) || 0)}
                disabled={autoscaleGPUs}
                style={autoscaleGPUs ? { backgroundColor: '#f0f0f0', cursor: 'not-allowed' } : undefined}
              />
            </div>
          ))}
          {extraInputs}
        </>
      )}
    </div>
  );
}

export default GPUCountsSection;
