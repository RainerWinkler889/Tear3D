import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { RepairStep } from '../types/repair';

interface StepScrubberProps {
  orderedSteps: RepairStep[];
  displayPosition: number;
  reassemblyMode: boolean;
  onSelectPosition: (pos: number) => void;
  onToggleReassembly: () => void;
}

export const StepScrubber: React.FC<StepScrubberProps> = ({
  orderedSteps,
  displayPosition,
  reassemblyMode,
  onSelectPosition,
  onToggleReassembly,
}) => {
  const pct =
    orderedSteps.length > 1 ? Math.round((displayPosition / (orderedSteps.length - 1)) * 100) : 100;

  return (
    <footer className="scrubber">
      <div className="scrubber-left">
        <button
          type="button"
          className={`reassembly-toggle ${reassemblyMode ? 'active' : ''}`}
          onClick={onToggleReassembly}
          title="Reverse step order and activate screw/ribbon reassembly checklist"
        >
          <RefreshCw size={13} />
          <span>{reassemblyMode ? 'Reassembly Mode' : 'Teardown Mode'}</span>
        </button>
        <span className="scrubber-pct mono">{pct}%</span>
      </div>

      <div className="scrubber-track" role="tablist" aria-label="Repair steps">
        {orderedSteps.map((step, idx) => {
          const isCurrent = idx === displayPosition;
          const isDone = idx < displayPosition;
          const hasDanger = step.warnings.some((w) => w.severity === 'danger');
          const screwCount = step.screwIds?.length ?? 0;

          return (
            <button
              key={step.id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              className={`scrubber-node ${isCurrent ? 'current' : ''} ${isDone ? 'done' : ''}`}
              onClick={() => onSelectPosition(idx)}
              title={`${idx + 1}. ${step.title}`}
            >
              <span className="node-num">{idx + 1}</span>
              <span className="node-title">{step.title}</span>
              <span className="node-badges">
                {screwCount > 0 && <span className="tiny-pill">{screwCount}×</span>}
                {hasDanger && <AlertTriangle size={11} className="danger-dot" />}
              </span>
            </button>
          );
        })}
      </div>
    </footer>
  );
};
