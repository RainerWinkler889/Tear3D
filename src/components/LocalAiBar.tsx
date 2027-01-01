import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Settings2,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { Locale } from '../i18n/translations';
import {
  DEFAULT_INKLING_LAUNCH_CMD,
  LOCAL_AI_LAUNCH_PRESETS,
  LocalAiState,
} from '../store/localAi';

interface LocalAiBarProps {
  ai: LocalAiState;
  locale: Locale;
  compact?: boolean;
}

export const LocalAiBar: React.FC<LocalAiBarProps> = ({ ai, locale, compact = false }) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftCmd, setDraftCmd] = useState(ai.launchCommand);
  const [savedToast, setSavedToast] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraftCmd(ai.launchCommand);
  }, [ai.launchCommand]);

  useEffect(() => {
    if (!settingsOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [settingsOpen]);

  const isDe = locale === 'de';
  const startLabel = isDe ? 'Inkling 2 Mini starten' : 'Start Inkling 2 Mini';
  const startingLabel = isDe ? 'Startet Server…' : 'Starting server…';
  const offlineLabel = isDe ? 'Lokale KI offline' : 'Local AI offline';

  const handleSave = async () => {
    await ai.saveLaunchCommand(draftCmd);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1600);
  };

  const handleApplyPreset = async (cmd: string) => {
    setDraftCmd(cmd);
    await ai.saveLaunchCommand(cmd);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1600);
  };

  const handleReset = async () => {
    setDraftCmd(DEFAULT_INKLING_LAUNCH_CMD);
    await ai.resetLaunchCommand();
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1600);
  };

  return (
    <div className={`ai-status-pill-wrap ${compact ? 'compact' : ''}`} ref={popoverRef}>
      <div className={`ai-status-pill state-${ai.status}`}>
        <span className={`ai-dot ${ai.status}`} />

        {ai.status === 'online' && ai.activeModel ? (
          <>
            <Sparkles size={12} className="ai-online-icon" />
            {ai.models.length > 1 ? (
              <select
                className="ai-model-select"
                value={ai.selectedModelKey}
                onChange={(e) => ai.selectModel(e.target.value)}
                aria-label="Active Local AI Model"
              >
                {ai.models.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.displayName}
                    {m.supportsVision ? ' · Vision' : ''}
                    {m.provider === 'ollama' ? ' (Ollama)' : ''}
                  </option>
                ))}
              </select>
            ) : (
              <span className="ai-model-label" title={`${ai.activeModel.id} (${ai.activeModel.baseUrl})`}>
                {ai.activeModel.displayName}
                {ai.activeModel.supportsVision ? ' · Vision' : ''}
              </span>
            )}
          </>
        ) : ai.status === 'starting' ? (
          <span className="ai-starting-badge">
            <Loader2 size={12} className="spin" />
            <span>{startingLabel}</span>
          </span>
        ) : (
          <>
            {!compact && <span className="ai-offline-text">{offlineLabel}</span>}
            <button
              type="button"
              className="ai-launch-btn"
              onClick={() => void ai.startServer()}
              title={
                isDe
                  ? 'Öffnet macOS Terminal und startet llama-server mit Inkling 2 Mini auf Port 8080'
                  : 'Opens macOS Terminal and launches llama-server with Inkling 2 Mini on port 8080'
              }
            >
              <Play size={11} />
              <span>{startLabel}</span>
            </button>
          </>
        )}

        <button
          type="button"
          className="ai-icon-btn"
          onClick={() => void ai.refresh()}
          title={isDe ? 'Lokale KI-Ports (8080 / 11434) prüfen' : 'Re-scan local AI ports (8080 / 11434)'}
        >
          <RefreshCw size={11} />
        </button>

        <button
          type="button"
          className={`ai-icon-btn ${settingsOpen ? 'active' : ''}`}
          onClick={() => setSettingsOpen((v) => !v)}
          title={isDe ? 'Terminal-Startbefehl konfigurieren' : 'Configure Terminal launch command'}
        >
          <Settings2 size={12} />
        </button>
      </div>

      {ai.launchNotice && !compact && (
        <div className="ai-inline-notice">{ai.launchNotice}</div>
      )}

      {settingsOpen && (
        <div className="ai-settings-popover">
          <div className="ai-popover-header">
            <Terminal size={13} />
            <strong>{isDe ? 'Lokaler KI-Startbefehl (macOS Terminal)' : 'Local AI Launch Command (macOS Terminal)'}</strong>
          </div>
          <p className="ai-popover-hint">
            {isDe
              ? 'Wird per 1-Klick im macOS Terminal gestartet (-np 1, --reasoning-effort none) und auf Port 8080 erkannt. Ollama (:11434) wird zusätzlich automatisch erkannt.'
              : 'Launched with 1 click in macOS Terminal (-np 1, --reasoning-effort none) and auto-detected on port 8080. Ollama (:11434) is also auto-detected.'}
          </p>
          <div className="ai-preset-row">
            {LOCAL_AI_LAUNCH_PRESETS.map((preset) => {
              const isActive = draftCmd.trim() === preset.command.trim();
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`sample-chip ${isActive ? 'active' : ''}`}
                  onClick={() => void handleApplyPreset(preset.command)}
                >
                  {isDe ? preset.labelDe : preset.labelEn}
                </button>
              );
            })}
          </div>
          <textarea
            rows={4}
            className="mono ai-cmd-textarea"
            value={draftCmd}
            onChange={(e) => setDraftCmd(e.target.value)}
          />
          <div className="ai-popover-actions">
            <button type="button" className="mini-btn" onClick={() => void handleReset()}>
              <RotateCcw size={11} />
              <span>{isDe ? 'Reset auf Inkling 2 Mini' : 'Reset to Inkling 2 Mini'}</span>
            </button>
            <button type="button" className="btn-primary compact" onClick={() => void handleSave()}>
              {savedToast ? <Check size={12} /> : null}
              <span>{savedToast ? (isDe ? 'Gespeichert' : 'Saved') : isDe ? 'Speichern' : 'Save'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
