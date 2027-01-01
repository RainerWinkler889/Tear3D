import React, { useState } from 'react';
import { MapPin, Plus, Trash2, X } from 'lucide-react';
import { HotspotPin, RepairGuide, RepairStep, Vec3 } from '../types/repair';
import { SelectedObject } from './Viewport3D';
import { Locale, UI_STRINGS } from '../i18n/translations';

interface StepEditorDrawerProps {
  guide: RepairGuide;
  activeStep: RepairStep;
  locale: Locale;
  selected: SelectedObject | null;
  onUpdateStep: (stepId: string, patch: Partial<RepairStep>) => void;
  onAddHotspot: (hotspot: HotspotPin) => void;
  onUpdateHotspot: (hotspotId: string, patch: Partial<HotspotPin>) => void;
  onDeleteHotspot: (hotspotId: string) => void;
  onUpdatePartPosition: (partId: string, pos: Vec3) => void;
  onSelect: (sel: SelectedObject | null) => void;
  onClose: () => void;
}

export const StepEditorDrawer: React.FC<StepEditorDrawerProps> = ({
  guide,
  activeStep,
  locale,
  selected,
  onUpdateStep,
  onAddHotspot,
  onUpdateHotspot,
  onDeleteHotspot,
  onUpdatePartPosition,
  onSelect,
  onClose,
}) => {
  const t = UI_STRINGS[locale];
  const [newPinLabel, setNewPinLabel] = useState('');
  const [newPinNote, setNewPinNote] = useState('');

  const stepHotspots = (guide.hotspots ?? []).filter((h) => h.stepId === activeStep.id);
  const selectedPart =
    selected?.type === 'part' ? guide.parts.find((p) => p.id === selected.id) : null;
  const selectedHotspot =
    selected?.type === 'hotspot'
      ? (guide.hotspots ?? []).find((h) => h.id === selected.id)
      : null;

  const handleCreatePin = () => {
    const label = newPinLabel.trim() || `Pin ${(guide.hotspots?.length ?? 0) + 1}`;
    const pin: HotspotPin = {
      id: `hs_${Date.now().toString(36)}`,
      label,
      stepId: activeStep.id,
      position: [0, 1.4, 0],
      color: '#38bdf8',
      note: newPinNote.trim() || undefined,
    };
    onAddHotspot(pin);
    onSelect({ type: 'hotspot', id: pin.id });
    setNewPinLabel('');
    setNewPinNote('');
  };

  return (
    <div className="editor-drawer">
      <div className="editor-header">
        <div>
          <strong>{t.editorTitle}</strong>
          <span className="muted"> · {t.editorSubtitle}</span>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} title={t.closeEditor}>
          <X size={15} />
        </button>
      </div>

      <div className="editor-grid">
        <div className="editor-col">
          <label className="field">
            <span>{t.editorStepTitle}</span>
            <input
              type="text"
              value={activeStep.title}
              onChange={(e) => onUpdateStep(activeStep.id, { title: e.target.value })}
            />
          </label>

          <label className="field">
            <span>{t.editorInstructions}</span>
            <textarea
              rows={4}
              value={activeStep.instructions.join('\n')}
              onChange={(e) =>
                onUpdateStep(activeStep.id, {
                  instructions: e.target.value
                    .split('\n')
                    .map((l) => l.trim())
                    .filter(Boolean),
                })
              }
            />
          </label>

          <label className="field">
            <span>{t.editorReassemblyNotes}</span>
            <textarea
              rows={2}
              value={(activeStep.reassemblyNotes ?? []).join('\n')}
              onChange={(e) =>
                onUpdateStep(activeStep.id, {
                  reassemblyNotes: e.target.value
                    .split('\n')
                    .map((l) => l.trim())
                    .filter(Boolean),
                })
              }
            />
          </label>

          <label className="field">
            <span>{t.editorTools}</span>
            <input
              type="text"
              value={activeStep.tools.join(', ')}
              onChange={(e) =>
                onUpdateStep(activeStep.id, {
                  tools: e.target.value
                    .split(',')
                    .map((item) => item.trim())
                    .filter(Boolean),
                })
              }
            />
          </label>
        </div>

        <div className="editor-col">
          <div className="field-label-row">
            <span>
              {t.editorHotspots} ({stepHotspots.length})
            </span>
          </div>

          <div className="add-pin-row">
            <input
              type="text"
              placeholder={t.editorPinLabelPlaceholder}
              value={newPinLabel}
              onChange={(e) => setNewPinLabel(e.target.value)}
            />
            <input
              type="text"
              placeholder={t.editorPinNotePlaceholder}
              value={newPinNote}
              onChange={(e) => setNewPinNote(e.target.value)}
            />
            <button type="button" className="btn-primary compact" onClick={handleCreatePin}>
              <Plus size={13} />
              {t.editorAddPin}
            </button>
          </div>

          <div className="pin-list">
            {stepHotspots.map((hs) => (
              <div
                key={hs.id}
                className={`pin-row ${selected?.id === hs.id ? 'active' : ''}`}
                onClick={() => onSelect({ type: 'hotspot', id: hs.id })}
              >
                <MapPin size={12} style={{ color: hs.color ?? '#38bdf8' }} />
                <span className="pin-name">{hs.label}</span>
                <span className="mono muted">
                  [{hs.position.map((n) => n.toFixed(1)).join(', ')}]
                </span>
                <button
                  type="button"
                  className="icon-btn danger"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteHotspot(hs.id);
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>

          {selectedPart && (
            <div className="coord-box">
              <div className="coord-title">
                {t.editorRepositionPart}: {selectedPart.name}
              </div>
              <div className="xyz-row">
                {(['X', 'Y', 'Z'] as const).map((axis, idx) => (
                  <label key={axis} className="xyz-field">
                    <span>{axis}</span>
                    <input
                      type="number"
                      step={0.1}
                      value={selectedPart.position[idx]}
                      onChange={(e) => {
                        const next: Vec3 = [...selectedPart.position] as Vec3;
                        next[idx] = parseFloat(e.target.value) || 0;
                        onUpdatePartPosition(selectedPart.id, next);
                      }}
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {selectedHotspot && (
            <div className="coord-box">
              <div className="coord-title">
                {t.editorRepositionHotspot}: {selectedHotspot.label}
              </div>
              <div className="xyz-row">
                {(['X', 'Y', 'Z'] as const).map((axis, idx) => (
                  <label key={axis} className="xyz-field">
                    <span>{axis}</span>
                    <input
                      type="number"
                      step={0.1}
                      value={selectedHotspot.position[idx]}
                      onChange={(e) => {
                        const next: Vec3 = [...selectedHotspot.position] as Vec3;
                        next[idx] = parseFloat(e.target.value) || 0;
                        onUpdateHotspot(selectedHotspot.id, { position: next });
                      }}
                    />
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
