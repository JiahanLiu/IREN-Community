import React from 'react';

function Accordion({ title, isOpen, onToggle, children, className }) {
  return (
    <div className={className ? `accordion ${className}` : 'accordion'}>
      <div className="accordion-header" onClick={onToggle}>
        <h3>{title}</h3>
        <span className="accordion-icon">{isOpen ? '−' : '+'}</span>
      </div>
      {isOpen && (
        <div className="accordion-content">
          {children}
        </div>
      )}
    </div>
  );
}

export default Accordion;
