import React, { useState } from 'react';
import { DEFAULT_SCENARIO_PARAMS } from '../constants/scenarios';
import { formatScenarioName } from '../utils/formatters';
import Accordion from './shared/Accordion';

function ScenarioSelector({
  isOpen,
  setIsOpen,
  selectedScenario,
  customScenarios,
  onSelectScenario,
  onSelectCustomScenario,
  onDeleteCustomScenario,
  onSaveCustomScenario,
}) {
  const [showModal, setShowModal] = useState(false);
  const [newScenarioName, setNewScenarioName] = useState('');

  return (
    <>
      <Accordion title="Scenarios" isOpen={isOpen} onToggle={() => setIsOpen(!isOpen)}>
        <div className="scenario-buttons-container">
          {Object.keys(DEFAULT_SCENARIO_PARAMS).sort().map((scenarioId) => (
            <button
              key={scenarioId}
              onClick={() => onSelectScenario(scenarioId)}
              className={`scenario-btn ${selectedScenario === scenarioId ? 'selected' : ''}`}
            >
              <div>
                <div>{formatScenarioName(scenarioId)}</div>
              </div>
            </button>
          ))}

          {customScenarios.map((scenario) => (
            <button
              key={scenario.id}
              onClick={() => onSelectCustomScenario(scenario)}
              className={`scenario-btn scenario-btn-custom ${selectedScenario === scenario.id ? 'selected' : ''}`}
            >
              <div>
                <div>{scenario.name}</div>
                <div>&nbsp;</div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteCustomScenario(scenario.id);
                }}
                className="scenario-delete-btn"
                title="Delete scenario"
              >
                ×
              </button>
            </button>
          ))}

          <button
            onClick={() => setShowModal(true)}
            className="scenario-btn scenario-btn-dashed"
          >
            <div>
              <div>+ Add Custom</div>
              <div>Scenario</div>
            </div>
          </button>
        </div>
      </Accordion>

      {showModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3 className="modal-title">Create Custom Scenario</h3>

            <div className="modal-input-group">
              <label className="modal-label">Scenario Name</label>
              <input
                type="text"
                value={newScenarioName}
                onChange={(e) => setNewScenarioName(e.target.value)}
                placeholder="Enter scenario name"
                className="modal-input"
              />
            </div>

            <div className="modal-buttons">
              <button
                onClick={() => {
                  setShowModal(false);
                  setNewScenarioName('');
                }}
                className="modal-btn modal-btn-cancel"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onSaveCustomScenario(newScenarioName.trim());
                  setShowModal(false);
                  setNewScenarioName('');
                }}
                disabled={!newScenarioName.trim()}
                className="modal-btn modal-btn-save"
              >
                Save Scenario
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default ScenarioSelector;
