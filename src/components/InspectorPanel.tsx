import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Cable,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Info,
  Loader2,
  Pencil,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  RepairGuide,
  RepairScrew,
  RepairStep,
  RibbonStatus,
  ScrewStatus,
} from '../types/repair';
import {
  Locale,
  translateLatchSide,
  translateWarningCategory,
  UI_STRINGS,
} from '../i18n/translations';
import { LocalAiState } from '../store/localAi';
import { refineSingleStepWithVisionLlm } from '../adapters/localLlmAdapter';

interface InspectorPanelProps {
  guide: RepairGuide;
  activeStep: RepairStep;
  locale: Locale;
  localAi: LocalAiState;
  displayPosition: number;
  totalSteps: number;
  reassemblyMode: boolean;
  editMode: boolean;
  screwStates: Record<string, ScrewStatus>;
  ribbonStates: Record<string, RibbonStatus>;
  partPinNumbers: Record<string, number>;
  selectedPartId?: string | null;
  onPrev: () => void;
  onNext: () => void;
  onToggleScrew: (screwId: string) => void;
  onMarkStepScrews: (screwIds: string[]) => void;
  onResetMat: () => void;
  onToggleRibbon: (partId: string) => void;
  onFocusPart: (partId: string) => void;
  onFocusScrew: (screwId: string) => void;
  onToggleEditMode: () => void;
  onUpdateGuide: (updated: RepairGuide) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  guide,
  activeStep,
  locale,
  localAi,
  displayPosition,
  totalSteps,
  reassemblyMode,
  editMode,
  screwStates,
  ribbonStates,
  partPinNumbers,
  selectedPartId,
  onPrev,
  onNext,
  onToggleScrew,
  onMarkStepScrews,
  onResetMat,
  onToggleRibbon,
  onFocusPart,
  onFocusScrew,
  onToggleEditMode,
  onUpdateGuide,
}) => {
  const t = UI_STRINGS[locale];
  const isDe = locale === 'de';
  const [photoExpanded, setPhotoExpanded] = useState<boolean>(true);
  const [photoFailed, setPhotoFailed] = useState<boolean>(false);
  const [visionBusy, setVisionBusy] = useState<boolean>(false);
  const [visionStatus, setVisionStatus] = useState<{ text: string; ok: boolean } | null>(null);

  // Reset error & single-step vision status whenever switching step or photo URL
  useEffect(() => {
    setPhotoFailed(false);
    setVisionStatus(null);
  }, [activeStep.referenceImageUrl, activeStep.id]);

  const handleRefineStepWithVision = async () => {
    if (!localAi.activeModel || visionBusy || !activeStep.referenceImageUrl) return;
    setVisionBusy(true);
    setVisionStatus(null);
    try {
      const res = await refineSingleStepWithVisionLlm(guide, activeStep.id, localAi.activeModel, {
        locale,
      });
      if (res.status === 'ok') {
        onUpdateGuide(res.guide);
      }
      setVisionStatus({ text: res.diagnostic, ok: res.status === 'ok' });
    } catch (err) {
      setVisionStatus({
        text: err instanceof Error ? err.message : String(err),
        ok: false,
      });
    } finally {
      setVisionBusy(false);
    }
  };

  const stepScrewSet = useMemo(() => new Set(activeStep.screwIds ?? []), [activeStep]);
  const stepRibbonSet = useMemo(() => new Set(activeStep.ribbonIds ?? []), [activeStep]);

  const screwGroups = useMemo(() => {
    const map = new Map<string, RepairScrew[]>();
    for (const s of guide.screws) {
      const list = map.get(s.group) ?? [];
      list.push(s);
      map.set(s.group, list);
    }
    return Array.from(map.entries());
  }, [guide.screws]);

  const ribbonParts = useMemo(
    () => guide.parts.filter((p) => p.kind === 'ribbon' || p.kind === 'zif'),
    [guide.parts]
  );

  const removedScrewCount = guide.screws.filter((s) => screwStates[s.id] === 'removed').length;
  const reinstalledScrewCount = guide.screws.filter((s) => screwStates[s.id] === 'reinstalled').length;
  const reconnectedRibbonCount = ribbonParts.filter((r) => ribbonStates[r.id] === 'reconnected').length;

  const ribbonStatusLabel = (st: RibbonStatus) => {
    if (st === 'disconnected') return t.ribbonDisconnected;
    if (st === 'reconnected') return t.ribbonReconnected;
    return t.ribbonConnected;
  };

  const screwStatusLabel = (st: ScrewStatus) => {
    if (st === 'removed') return t.statusRemovedShort;
    if (st === 'reinstalled') return t.statusReinstalled;
    return t.statusInstalled;
  };

  return (
    <aside className="inspector">
      {/* Header & Navigation */}
      <div className="inspector-header">
        <div className="step-kicker-row">
          <span className={`step-badge ${reassemblyMode ? 'reassembly' : ''}`}>
            {reassemblyMode ? t.modeReassembly : t.modeTeardown} · {t.stepWord} {displayPosition + 1} / {totalSteps}
          </span>
          <button
            type="button"
            className={`edit-toggle-btn ${editMode ? 'active' : ''}`}
            onClick={onToggleEditMode}
            title={t.editStepTitle}
          >
            <Pencil size={12} />
            {editMode ? t.closeEditor : t.editStep}
          </button>
        </div>

        <h2 className="step-title">{activeStep.title}</h2>
        {activeStep.phase && <div className="step-phase">{activeStep.phase}</div>}

        <div className="step-nav-row">
          <button type="button" className="btn-secondary" onClick={onPrev} disabled={displayPosition === 0}>
            <ChevronLeft size={15} />
            {t.prevStep}
          </button>
          <span className="nav-kbd-hint">{t.navKeysHint}</span>
          <button
            type="button"
            className="btn-primary"
            onClick={onNext}
            disabled={displayPosition >= totalSteps - 1}
          >
            {t.nextStep}
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="inspector-scroll">
        {/* Optional Collapsible Real Hardware Reference Photo + On-Demand Single-Step Vision Refinement */}
        {activeStep.referenceImageUrl && !photoFailed && (
          <section className="panel-section ref-photo-card">
            <div className="ref-photo-header-bar">
              <button
                type="button"
                className="ref-photo-toggle"
                onClick={() => setPhotoExpanded((v) => !v)}
                aria-expanded={photoExpanded}
              >
                <span className="section-title">
                  <Camera size={13} />
                  <span>{t.referencePhotoTitle}</span>
                </span>
                <span className="ref-photo-chevron">
                  {photoExpanded ? t.referencePhotoHide : t.referencePhotoShow}
                  {photoExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                </span>
              </button>
              {localAi.status === 'online' && localAi.activeModel && (
                <button
                  type="button"
                  className="vision-refine-btn"
                  disabled={visionBusy}
                  onClick={() => void handleRefineStepWithVision()}
                  title={
                    isDe
                      ? `Nur dieses eine Schrittfoto (<=512px) per ${localAi.activeModel.displayName} analysieren`
                      : `Analyze only this single step photo (<=512px) with ${localAi.activeModel.displayName}`
                  }
                >
                  {visionBusy ? <Loader2 size={11} className="spin" /> : <Sparkles size={11} />}
                  <span>
                    {visionBusy
                      ? isDe
                        ? 'Vision läuft…'
                        : 'Refining…'
                      : isDe
                        ? 'Positionen per Vision verfeinern'
                        : 'Refine Positions with Vision'}
                  </span>
                </button>
              )}
            </div>
            {visionStatus && (
              <div className={`vision-inline-status ${visionStatus.ok ? 'ok' : 'fallback'}`}>
                {visionStatus.text}
              </div>
            )}
            {photoExpanded && (
              <div className="ref-photo-body">
                <img
                  src={activeStep.referenceImageUrl}
                  alt={activeStep.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => setPhotoFailed(true)}
                />
                <div className="ref-photo-caption">{t.referencePhotoCaption}</div>
              </div>
            )}
          </section>
        )}

        {/* Warnings / Caution Callouts */}
        {activeStep.warnings.length > 0 && (
          <section className="panel-section">
            {activeStep.warnings.map((w, i) => (
              <div key={i} className={`callout callout-${w.severity}`}>
                <div className="callout-icon">
                  {w.severity === 'danger' ? (
                    <ShieldAlert size={15} />
                  ) : w.severity === 'caution' ? (
                    <AlertTriangle size={15} />
                  ) : (
                    <Info size={15} />
                  )}
                </div>
                <div>
                  <div className="callout-label">{translateWarningCategory(w.category, locale)}</div>
                  <div className="callout-text">{w.message}</div>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* Reassembly Notes (shown at top when in Reassembly Mode) */}
        {reassemblyMode && (
          <section className="panel-section reassembly-card">
            <div className="section-title">
              <CheckCircle2 size={14} />
              <span>{t.reassemblyVerification}</span>
            </div>
            {activeStep.reassemblyNotes && activeStep.reassemblyNotes.length > 0 ? (
              <ul className="instruction-list">
                {activeStep.reassemblyNotes.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            ) : (
              <p className="muted-copy">{t.reassemblyDefaultCopy}</p>
            )}
          </section>
        )}

        {/* Instructions */}
        <section className="panel-section">
          <div className="section-title">
            <span>{reassemblyMode ? t.originalTeardownRef : t.stepInstructions}</span>
          </div>
          <ol className="instruction-list">
            {activeStep.instructions.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ol>
        </section>

        {/* Required Tools */}
        {activeStep.tools.length > 0 && (
          <section className="panel-section">
            <div className="section-title">
              <Wrench size={13} />
              <span>{t.requiredTools}</span>
            </div>
            <div className="chip-wrap">
              {activeStep.tools.map((tool) => (
                <span key={tool} className="tool-chip">
                  {tool}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Active Target Parts synchronized 1-to-1 with 3D Numbered Anchor Pins */}
        {activeStep.targetIds.length > 0 && (
          <section className="panel-section">
            <div className="section-title">
              <span>{t.focusComponents}</span>
            </div>
            <div className="chip-wrap">
              {activeStep.targetIds.map((id) => {
                const part = guide.parts.find((p) => p.id === id);
                if (!part) return null;
                const pin = partPinNumbers[id];
                const isSel = selectedPartId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`part-chip ${isSel ? 'selected' : ''}`}
                    onClick={() => onFocusPart(id)}
                  >
                    {pin ? (
                      <span className="inspector-pin-num">{pin}</span>
                    ) : (
                      <span className="dot" style={{ background: part.color }} />
                    )}
                    <span>{part.name}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Interactive Magnetic Screw-Mat Tracker */}
        {guide.screws.length > 0 && (
          <section className="panel-section screw-mat">
            <div className="section-title-row">
              <div className="section-title">
                <span>{t.magneticScrewMat}</span>
              </div>
              <div className="mat-stats">
                <span className="mono">
                  {reassemblyMode
                    ? `${reinstalledScrewCount}/${guide.screws.length} ${t.screwsIn}`
                    : `${removedScrewCount}/${guide.screws.length} ${t.screwsOut}`}
                </span>
                {activeStep.screwIds && activeStep.screwIds.length > 0 && (
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => onMarkStepScrews(activeStep.screwIds ?? [])}
                  >
                    {reassemblyMode ? t.reinstallStepScrews : t.removeStepScrews}
                  </button>
                )}
                <button
                  type="button"
                  className="icon-btn"
                  title={t.resetScrewMatTitle}
                  onClick={onResetMat}
                >
                  <RotateCcw size={12} />
                </button>
              </div>
            </div>

            <div className="screw-groups">
              {screwGroups.map(([groupName, list]) => (
                <div key={groupName} className="screw-group-box">
                  <div className="screw-group-header">
                    <span className="dot" style={{ background: list[0].color }} />
                    <span>{groupName}</span>
                    <span className="mono muted">×{list.length}</span>
                  </div>
                  <div className="screw-grid">
                    {list.map((s) => {
                      const status = screwStates[s.id] ?? 'installed';
                      const isCurrent = stepScrewSet.has(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          className={`screw-cell status-${status} ${isCurrent ? 'current' : ''}`}
                          style={{ ['--screw-color' as string]: s.color }}
                          onClick={() => {
                            onToggleScrew(s.id);
                            onFocusScrew(s.id);
                          }}
                          title={`${s.label} (${s.lengthMm} mm ${s.driver}) — ${screwStatusLabel(status)}${s.notes ? ` · ${s.notes}` : ''}`}
                        >
                          <span className="screw-head" />
                          <span className="screw-code">{s.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div className="mat-legend">
              <span>
                <i className="leg-dot installed" /> {t.statusInstalled}
              </span>
              <span>
                <i className="leg-dot removed" /> {t.statusRemoved}
              </span>
              <span>
                <i className="leg-dot reinstalled" /> {t.statusReinstalled}
              </span>
            </div>
          </section>
        )}

        {/* Per-Ribbon / ZIF Checklist */}
        {ribbonParts.length > 0 && (
          <section className="panel-section">
            <div className="section-title-row">
              <div className="section-title">
                <Cable size={13} />
                <span>{t.ribbonChecklist}</span>
              </div>
              <span className="mono muted">
                {reassemblyMode
                  ? `${reconnectedRibbonCount}/${ribbonParts.length} ${t.ribbonsLocked}`
                  : `${ribbonParts.filter((r) => ribbonStates[r.id] === 'disconnected').length}/${ribbonParts.length} ${t.ribbonsFree}`}
              </span>
            </div>
            <div className="ribbon-checklist">
              {ribbonParts.map((r) => {
                const st = ribbonStates[r.id] ?? 'connected';
                const highlight = stepRibbonSet.has(r.id);
                const latchLabel = translateLatchSide(r.latchSide, locale);
                const pin = partPinNumbers[r.id];
                const isSel = selectedPartId === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    className={`ribbon-row status-${st} ${highlight ? 'current' : ''} ${isSel ? 'selected' : ''}`}
                    onClick={() => {
                      onToggleRibbon(r.id);
                      onFocusPart(r.id);
                    }}
                  >
                    {pin && <span className="inspector-pin-num">{pin}</span>}
                    <span className="ribbon-state-pill">{ribbonStatusLabel(st)}</span>
                    <span className="ribbon-name">{r.name}</span>
                    {latchLabel && <span className="latch-tag">{latchLabel}</span>}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Reference & Source Links */}
        <section className="panel-section">
          <div className="section-title">
            <span>{t.referenceSources}</span>
          </div>
          {activeStep.sourceRef && (
            <div className="source-item active-ref">
              {activeStep.sourceRef.url ? (
                <a href={activeStep.sourceRef.url} target="_blank" rel="noreferrer">
                  <ExternalLink size={12} />
                  <span>
                    {t.stepSourcePrefix}: {activeStep.sourceRef.label}
                  </span>
                </a>
              ) : (
                <span>
                  {t.stepSourcePrefix}: {activeStep.sourceRef.label}
                </span>
              )}
            </div>
          )}
          {guide.sources.map((src, i) => (
            <div key={i} className="source-item">
              {src.url ? (
                <a href={src.url} target="_blank" rel="noreferrer">
                  <ExternalLink size={12} />
                  <span>{src.title}</span>
                </a>
              ) : (
                <span>{src.title}</span>
              )}
              {src.notes && <div className="source-note">{src.notes}</div>}
            </div>
          ))}
        </section>
      </div>
    </aside>
  );
};
