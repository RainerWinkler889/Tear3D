import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { RepairStep } from '../types/repair';
import { Locale, UI_STRINGS } from '../i18n/translations';

interface StepScrubberProps {
  orderedSteps: RepairStep[];
  displayPosition: number;
  locale: Locale;
  reassemblyMode: boolean;
  onSelectPosition: (pos: number) => void;
  onToggleReassembly: () => void;
}

export const StepScrubber: React.FC<StepScrubberProps> = ({
  orderedSteps,
  displayPosition,
  locale,
  reassemblyMode,
  onSelectPosition,
  onToggleReassembly,
}) => {
  const t = UI_STRINGS[locale];
  const pct =
    orderedSteps.length > 1 ? Math.round((displayPosition / (orderedSteps.length - 1)) * 100) : 100;

  return (
    <footer className="scrubber">
      <div className="scrubber-left">
        <button
          type="button"
          className={`reassembly-toggle ${reassemblyMode ? 'active' : ''}`}
          onClick={onToggleReassembly}
          title={t.reassemblyToggleTitle}
        >
          <RefreshCw size={13} />
          <span>{reassemblyMode ? t.reassemblyModeLabel : t.teardownModeLabel}</span>
        </button>
        <span className="scrubber-pct mono">{pct}%</span>
      </div>

      <div className="scrubber-track" role="tablist" aria-label={t.repairStepsAria}>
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
