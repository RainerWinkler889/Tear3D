import React, { useEffect, useRef, useState } from 'react';
import {
  FileCode2,
  FileText,
  Globe,
  Link2,
  Loader2,
  Sparkles,
  Square,
  Upload,
  X,
  Youtube,
} from 'lucide-react';
import { RepairGuide } from '../types/repair';
import {
  importFromIFixit,
  isGermanIFixitInput,
  parseIFixitUrl,
} from '../adapters/ifixitAdapter';
import { extractTextFromUploadedFile, importFromGenericUrl } from '../adapters/genericAdapter';
import { extractYouTubeVideoId, importFromYouTubeNotes } from '../adapters/youtubeAdapter';
import {
  enhanceGuideWithGlobalTimelineLlm,
  GlobalPlanProgress,
} from '../adapters/localLlmAdapter';
import { normalizeImportedGuide } from '../adapters';
import { applyDeterministicSpatialLayout, detectTextLanguage } from '../utils/deviceArchetypes';
import { Locale, UI_STRINGS } from '../i18n/translations';
import { LocalAiState } from '../store/localAi';
import { LocalAiBar } from './LocalAiBar';

type TabId = 'quick' | 'generic' | 'youtube' | 'json';

interface ImportModalProps {
  open: boolean;
  locale: Locale;
  localAi: LocalAiState;
  onClose: () => void;
  onImportGuide: (guide: RepairGuide, diagnostic?: string) => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  open,
  locale,
  localAi,
  onClose,
  onImportGuide,
}) => {
  const t = UI_STRINGS[locale];
  const isDe = locale === 'de';
  const dialogRef = useRef<HTMLDialogElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [tab, setTab] = useState<TabId>('quick');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<GlobalPlanProgress | null>(null);

  // 1-Click URL Import state
  const [quickUrl, setQuickUrl] = useState('');
  const [quickFallback, setQuickFallback] = useState('');
  const [showOfflineFallback, setShowOfflineFallback] = useState(false);
  const [autoVision3d, setAutoVision3d] = useState<boolean>(true);
  const [translateToGerman, setTranslateToGerman] = useState<boolean>(false);
  const [userToggledTranslate, setUserToggledTranslate] = useState<boolean>(false);

  // Manual text / MD / PDF
  const [genUrl, setGenUrl] = useState('');
  const [genTitle, setGenTitle] = useState('');
  const [genDevice, setGenDevice] = useState('');
  const [genModel, setGenModel] = useState('');
  const [genText, setGenText] = useState('');

  // YouTube
  const [ytUrl, setYtUrl] = useState('');
  const [ytTitle, setYtTitle] = useState('');
  const [ytDevice, setYtDevice] = useState('');
  const [ytNotes, setYtNotes] = useState(
    '00:30 Loosen back cover Phillips #00 screws\n01:45 Disconnect battery connector with plastic spudger\n04:10 Unlock ZIF latch and remove display ribbon carefully'
  );

  // Schema JSON
  const [rawJson, setRawJson] = useState('');

  const isSourceAlreadyGerman = isGermanIFixitInput(quickUrl);

  // Automatically disable English->German translation when pasting a German de.ifixit.com link
  useEffect(() => {
    if (isSourceAlreadyGerman) {
      setTranslateToGerman(false);
    } else if (!userToggledTranslate && locale === 'de' && quickUrl.trim()) {
      setTranslateToGerman(false);
    }
  }, [isSourceAlreadyGerman, locale, quickUrl, userToggledTranslate]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
      void localAi.refresh();
    }
    if (!open && dlg.open) dlg.close();
  }, [open]);

  const handleFileUpload = async (file: File) => {
    setError(null);
    try {
      const text = await extractTextFromUploadedFile(file);
      if (tab === 'json') {
        setRawJson(text);
      } else {
        setGenText(text);
        if (!genTitle) setGenTitle(file.name.replace(/\.[^.]+$/, ''));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCancelAi = () => {
    abortRef.current?.abort();
  };

  const runImport = async () => {
    setError(null);
    setProgress(null);
    setBusy(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      let guide: RepairGuide;
      let sourceLocale: 'de' | 'en' = isDe ? 'de' : 'en';

      if (tab === 'quick') {
        const trimmedUrl = quickUrl.trim();
        if (!trimmedUrl && !quickFallback.trim()) {
          throw new Error(
            isDe
              ? 'Bitte füge eine URL ein (z. B. de.ifixit.com/Anleitung/..., ifixit.com/Guide/..., Repair.wiki oder YouTube).'
              : 'Paste a URL (e.g. de.ifixit.com/Anleitung/..., ifixit.com/Guide/..., Repair.wiki, or YouTube).'
          );
        }

        if (parseIFixitUrl(trimmedUrl) || quickFallback.trim()) {
          setProgress({
            stage: 'fetching',
            message: isDe ? 'Lade iFixit-Anleitung & Schrittfotos…' : 'Fetching iFixit guide & step photos…',
            completed: 0,
            total: 2,
          });
          const res = await importFromIFixit(trimmedUrl, quickFallback);
          guide = res.guide;
          sourceLocale = res.sourceLocale;
        } else if (extractYouTubeVideoId(trimmedUrl)) {
          guide = importFromYouTubeNotes({
            url: trimmedUrl,
            title: 'YouTube Teardown Guide',
            transcriptOrNotes: quickFallback.trim() || '00:00 Disassembly overview',
          });
          sourceLocale = detectTextLanguage(guide.title);
        } else {
          setProgress({
            stage: 'fetching',
            message: isDe ? 'Lade Webseite & extrahiere Reparaturschritte…' : 'Fetching webpage & extracting steps…',
            completed: 0,
            total: 2,
          });
          guide = await importFromGenericUrl({ url: trimmedUrl });
          sourceLocale = detectTextLanguage(`${guide.title} ${guide.steps[0]?.instructions.join(' ') || ''}`);
        }
      } else if (tab === 'generic') {
        guide = await importFromGenericUrl({
          url: genUrl,
          title: genTitle,
          deviceName: genDevice,
          modelId: genModel,
          pastedText: genText,
        });
        sourceLocale = detectTextLanguage(`${guide.title} ${genText}`);
      } else if (tab === 'youtube') {
        guide = importFromYouTubeNotes({
          url: ytUrl,
          title: ytTitle || 'YouTube Teardown Guide',
          deviceName: ytDevice,
          transcriptOrNotes: ytNotes,
        });
        sourceLocale = detectTextLanguage(ytNotes);
      } else {
        const parsed = normalizeImportedGuide(JSON.parse(rawJson));
        guide = parsed.parts.some((p) => p.id.startsWith('part_back_cover'))
          ? applyDeterministicSpatialLayout(parsed)
          : parsed;
      }

      // Run fast 1-pass Global-Timeline LLM planner if enabled & local AI is online (no 28-photo loop!)
      let importDiagnostic: string | undefined;
      const shouldRunGlobalAi =
        tab !== 'json' &&
        autoVision3d &&
        localAi.status === 'online' &&
        Boolean(localAi.activeModel);

      if (shouldRunGlobalAi && localAi.activeModel) {
        const effectiveTranslate =
          translateToGerman && sourceLocale !== 'de' && !isSourceAlreadyGerman;

        const enhanced = await enhanceGuideWithGlobalTimelineLlm(guide, localAi.activeModel, {
          translateToGerman: effectiveTranslate,
          locale,
          signal: controller.signal,
          onProgress: (p) => setProgress(p),
        });
        guide = enhanced.guide;
        importDiagnostic = enhanced.diagnostic;
      } else if (tab !== 'json') {
        importDiagnostic = isDe
          ? 'Deterministischer 3D-Plan aktiv (lokale KI offline)'
          : 'Deterministic 3D plan active (local AI offline)';
      }

      onImportGuide(guide, importDiagnostic);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      abortRef.current = null;
      setBusy(false);
      setProgress(null);
    }
  };

  const progressPct =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.completed / progress.total) * 100))
      : 0;

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !busy) onClose();
      }}
    >
      <div className="modal-box">
        <div className="modal-header">
          <div>
            <h3>{isDe ? '1-Klick Anleitung -> 3D-Workbench' : '1-Click Guide -> 3D Workbench'}</h3>
            <p className="muted">
              {isDe
                ? 'Link einfügen (iFixit DE/EN/FR, Repair.wiki, YouTube) — 3D-Modell & Schraubenlayout werden automatisch erzeugt'
                : 'Paste any URL (iFixit any locale, Repair.wiki, YouTube) — 3D archetype & screw layout generated automatically'}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} disabled={busy}>
            <X size={16} />
          </button>
        </div>

        {/* Built-in Local Vision-LLM Status & 1-Click Terminal Launcher */}
        <div className="modal-ai-strip">
          <LocalAiBar ai={localAi} locale={locale} />
        </div>

        <div className="modal-tabs" role="tablist">
          <button type="button" className={tab === 'quick' ? 'active' : ''} onClick={() => setTab('quick')} disabled={busy}>
            <Link2 size={14} /> {isDe ? '1-Klick URL (iFixit / Web)' : '1-Click URL (iFixit / Web)'}
          </button>
          <button type="button" className={tab === 'generic' ? 'active' : ''} onClick={() => setTab('generic')} disabled={busy}>
            <Globe size={14} /> {t.tabGeneric}
          </button>
          <button type="button" className={tab === 'youtube' ? 'active' : ''} onClick={() => setTab('youtube')} disabled={busy}>
            <Youtube size={14} /> {t.tabYoutube}
          </button>
          <button type="button" className={tab === 'json' ? 'active' : ''} onClick={() => setTab('json')} disabled={busy}>
            <FileCode2 size={14} /> {t.tabJson}
          </button>
        </div>

        <div className="modal-body">
          {tab === 'quick' && (
            <div className="form-stack">
              <label className="field">
                <span>
                  {isDe
                    ? 'Anleitungs-URL oder iFixit Guide-ID einfügen (alle Sprachen unterstützt)'
                    : 'Paste Guide URL or iFixit Guide ID (all regional domains supported)'}
                </span>
                <input
                  type="text"
                  value={quickUrl}
                  onChange={(e) => setQuickUrl(e.target.value)}
                  placeholder="https://de.ifixit.com/Anleitung/MacBook+Pro+.../917643"
                  disabled={busy}
                  autoFocus
                />
              </label>

              {/* Quick sample chips for 1-click testing */}
              <div className="quick-sample-row">
                <span className="muted">{isDe ? 'Beispiele:' : 'Examples:'}</span>
                <button
                  type="button"
                  className="sample-chip"
                  disabled={busy}
                  onClick={() =>
                    setQuickUrl(
                      'https://de.ifixit.com/Anleitung/MacBook+Pro+14+Zoll+2021+Akku+tauschen/150895'
                    )
                  }
                >
                  MacBook Pro 14" (DE)
                </button>
                <button
                  type="button"
                  className="sample-chip"
                  disabled={busy}
                  onClick={() =>
                    setQuickUrl(
                      'https://www.ifixit.com/Guide/iPhone+15+Pro+Battery+Replacement/166394'
                    )
                  }
                >
                  iPhone 15 Pro (EN)
                </button>
                <button
                  type="button"
                  className="sample-chip"
                  disabled={busy}
                  onClick={() =>
                    setQuickUrl(
                      'https://de.ifixit.com/Anleitung/Sony+DualSense+Controller+Akku+ersetzen/142053'
                    )
                  }
                >
                  PS5 DualSense (DE)
                </button>
                <button
                  type="button"
                  className="sample-chip"
                  disabled={busy}
                  onClick={() =>
                    setQuickUrl(
                      'https://de.ifixit.com/Anleitung/Steam+Deck+Akku+tauschen/149070'
                    )
                  }
                >
                  Steam Deck (DE)
                </button>
              </div>

              {/* Zero-prompt AI enhancement toggles */}
              <div className="quick-import-toggles">
                <label className={`ai-toggle-row ${localAi.status !== 'online' ? 'dimmed' : ''}`}>
                  <input
                    type="checkbox"
                    checked={autoVision3d}
                    onChange={(e) => setAutoVision3d(e.target.checked)}
                    disabled={busy}
                  />
                  <div className="ai-toggle-text">
                    <strong>
                      <Sparkles size={12} />{' '}
                      {isDe
                        ? 'Globaler 3D-Zeitplan mit lokaler KI (1 schneller Durchlauf)'
                        : 'Global 3D Timeline with Local AI (1 fast pass)'}
                    </strong>
                    <span className="muted">
                      {localAi.status === 'online'
                        ? isDe
                          ? `Aktiv mit ${localAi.activeModel?.displayName} — plant alle Schritte in 1 Durchlauf (~10–30 s). Einzelbild-Vision jederzeit im Inspector.`
                          : `Active with ${localAi.activeModel?.displayName} — plans entire guide in 1 pass (~10–30s). Single-step Vision available in Inspector.`
                        : isDe
                          ? 'KI offline — nutzt sofortigen parametrischen 3D-Archetyp + Kanten-Schrauben-Fallback (oben 1-Klick starten).'
                          : 'AI offline — uses instant parametric 3D archetype + edge-screw fallback (1-click launch above).'}
                    </span>
                  </div>
                </label>

                <label className={`ai-toggle-row ${isSourceAlreadyGerman ? 'dimmed' : ''}`}>
                  <input
                    type="checkbox"
                    checked={translateToGerman && !isSourceAlreadyGerman}
                    disabled={busy || isSourceAlreadyGerman || !autoVision3d || localAi.status !== 'online'}
                    onChange={(e) => {
                      setUserToggledTranslate(true);
                      setTranslateToGerman(e.target.checked);
                    }}
                  />
                  <div className="ai-toggle-text">
                    <strong>
                      {isDe
                        ? 'Englische Texte ins Deutsche übersetzen'
                        : 'Translate English steps into German'}
                    </strong>
                    <span className="muted">
                      {isSourceAlreadyGerman
                        ? isDe
                          ? 'Automatisch deaktiviert: Quelle ist bereits Deutsch (de.ifixit.com) — Originaltext bleibt 100 % erhalten.'
                          : 'Auto-disabled: source is already German (de.ifixit.com) — native copy preserved.'
                        : isDe
                          ? 'Optional für englische iFixit-Anleitungen; bei deutschen Links bleibt der Originaltext unverändert.'
                          : 'Optional for English guides; disabled automatically for German sources.'}
                    </span>
                  </div>
                </label>
              </div>

              <button
                type="button"
                className="link-toggle-btn"
                onClick={() => setShowOfflineFallback((v) => !v)}
              >
                {showOfflineFallback
                  ? isDe
                    ? '▾ Offline-/Manuell-Fallback ausblenden'
                    : '▾ Hide offline/manual paste fallback'
                  : isDe
                    ? '▸ Offline-/Manuell-Fallback (JSON oder Text direkt einfügen)'
                    : '▸ Offline/manual paste fallback (paste JSON or raw text)'}
              </button>

              {showOfflineFallback && (
                <label className="field">
                  <textarea
                    rows={4}
                    value={quickFallback}
                    onChange={(e) => setQuickFallback(e.target.value)}
                    placeholder={t.ifixitFallbackPlaceholder}
                    disabled={busy}
                  />
                </label>
              )}
            </div>
          )}

          {tab === 'generic' && (
            <div className="form-stack">
              <div className="form-row-2">
                <label className="field">
                  <span>{t.genericTitleLabel}</span>
                  <input
                    type="text"
                    value={genTitle}
                    onChange={(e) => setGenTitle(e.target.value)}
                    placeholder="e.g. Steam Deck Fan Replacement"
                    disabled={busy}
                  />
                </label>
                <label className="field">
                  <span>{t.genericModelLabel}</span>
                  <input
                    type="text"
                    value={genModel}
                    onChange={(e) => setGenModel(e.target.value)}
                    placeholder="e.g. MacBook Pro 14 (A2442)"
                    disabled={busy}
                  />
                </label>
              </div>
              <label className="field">
                <span>{t.genericUrlLabel}</span>
                <input
                  type="text"
                  value={genUrl}
                  onChange={(e) => setGenUrl(e.target.value)}
                  placeholder="https://repair.wiki/w/..."
                  disabled={busy}
                />
              </label>
              <div className="field">
                <div className="field-label-row">
                  <span>{t.genericPasteLabel}</span>
                  <label className="upload-pill">
                    <Upload size={12} /> {t.loadFile}
                    <input
                      type="file"
                      accept=".md,.txt,.pdf"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleFileUpload(f);
                      }}
                    />
                  </label>
                </div>
                <textarea
                  rows={6}
                  value={genText}
                  onChange={(e) => setGenText(e.target.value)}
                  placeholder={'## Schritt 1: Bodenplatte\nAcht 3,0 mm Pentalobe-P5-Schrauben entfernen…'}
                  disabled={busy}
                />
              </div>
            </div>
          )}

          {tab === 'youtube' && (
            <div className="form-stack">
              <div className="form-row-2">
                <label className="field">
                  <span>{t.ytUrlLabel}</span>
                  <input
                    type="text"
                    value={ytUrl}
                    onChange={(e) => setYtUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    disabled={busy}
                  />
                </label>
                <label className="field">
                  <span>{t.ytTitleLabel}</span>
                  <input
                    type="text"
                    value={ytTitle}
                    onChange={(e) => setYtTitle(e.target.value)}
                    placeholder="e.g. Switch Lite Digitizer Teardown"
                    disabled={busy}
                  />
                </label>
              </div>
              <label className="field">
                <span>{t.ytDeviceLabel}</span>
                <input
                  type="text"
                  value={ytDevice}
                  onChange={(e) => setYtDevice(e.target.value)}
                  placeholder="Nintendo Switch Lite (HDH-001)"
                  disabled={busy}
                />
              </label>
              <label className="field">
                <span>{t.ytNotesLabel}</span>
                <textarea rows={6} value={ytNotes} onChange={(e) => setYtNotes(e.target.value)} disabled={busy} />
              </label>
            </div>
          )}

          {tab === 'json' && (
            <div className="form-stack">
              <div className="field">
                <div className="field-label-row">
                  <span>{t.jsonPasteLabel}</span>
                  <label className="upload-pill">
                    <FileText size={12} /> {t.loadJson}
                    <input
                      type="file"
                      accept=".json"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleFileUpload(f);
                      }}
                    />
                  </label>
                </div>
                <textarea
                  rows={9}
                  className="mono"
                  value={rawJson}
                  onChange={(e) => setRawJson(e.target.value)}
                  placeholder='{"schemaVersion":"1.0.0","title":"...","steps":[...]}'
                  disabled={busy}
                />
              </div>
            </div>
          )}

          {/* Live Vision-LLM Progress Bar + Cancel (keeps deterministic/enhanced steps so far) */}
          {busy && progress && (
            <div className="ai-progress-card">
              <div className="ai-progress-top">
                <span className="ai-progress-msg">
                  <Loader2 size={13} className="spin" />
                  <span>{progress.message}</span>
                </span>
                <button type="button" className="mini-btn" onClick={handleCancelAi}>
                  <Square size={10} /> {isDe ? 'KI abbrechen (Ergebnis behalten)' : 'Cancel AI (keep result)'}
                </button>
              </div>
              <div className="ai-progress-track">
                <div className="ai-progress-fill" style={{ width: `${Math.max(8, progressPct)}%` }} />
              </div>
            </div>
          )}

          {error && <div className="callout callout-danger">{error}</div>}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
            {t.cancel}
          </button>
          <button type="button" className="btn-primary" onClick={() => void runImport()} disabled={busy}>
            {busy ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
            {tab === 'json'
              ? t.importIntoLibrary
              : isDe
                ? 'Importieren & 3D generieren'
                : 'Import & Generate 3D'}
          </button>
        </div>
      </div>
    </dialog>
  );
};
