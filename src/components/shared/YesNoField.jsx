import React from 'react';

function YesNoField({ label, value, onChange }) {
  return (
    <div className="input-row">
      <label>{label}</label>
      <div className="radio-group">
        <label>
          <input
            type="radio"
            checked={value === true}
            onChange={() => onChange(true)}
          />
          Yes
        </label>
        <label>
          <input
            type="radio"
            checked={value !== true}
            onChange={() => onChange(false)}
          />
          No
        </label>
      </div>
    </div>
  );
}

export default YesNoField;
