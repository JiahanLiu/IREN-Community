import React from 'react';

function NumberField({
  label,
  value,
  onChange,
  fallback = 0,
  min,
  max,
  step,
  disabled,
  ariaLabel,
  placeholder,
  className = 'input-row',
}) {
  const commit = (raw) => {
    const parsed = parseFloat(raw);
    onChange(raw === '' || Number.isNaN(parsed) ? fallback : parsed);
  };

  return (
    <div className={className}>
      <label>{label}</label>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        aria-label={ariaLabel || label}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        style={disabled ? { backgroundColor: '#f0f0f0', cursor: 'not-allowed' } : undefined}
        onChange={(e) => onChange(e.target.value === '' ? '' : parseFloat(e.target.value))}
        onBlur={(e) => commit(e.target.value)}
      />
    </div>
  );
}

export default NumberField;
