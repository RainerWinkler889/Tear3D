import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  FileCode2,
  FileText,
  Globe,
  Loader2,
  Upload,
  Wrench,
  X,
  Youtube,
} from 'lucide-react';
import { RepairGuide } from '../types/repair';
import { importFromIFixit } from '../adapters/ifixitAdapter';
import { extractTextFromUploadedFile, importFromGenericUrl } from '../adapters/genericAdapter';
import { importFromYouTubeNotes } from '../adapters/youtubeAdapter';
import { generateDraftWithLocalLlm, LocalLlmConfig } from '../adapters/localLlmAdapter';
import { normalizeImportedGuide } from '../adapters';
import { Locale, UI_STRINGS } from '../i18n/translations';

type TabId = 'ifixit' | 'generic' | 'youtube' | 'llm' | 'json';

interface ImportModalProps {
  open: boolean;
  locale: Locale;
  onClose: () => void;
  onImportGuide: (guide: RepairGuide) => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({ open, locale, onClose, onImportGuide }) => {
  const t = UI_STRINGS[locale];
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<TabId>('ifixit');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [ifixitInput, setIfixitInput] = useState(
    'https://www.ifixit.com/Guide/Nintendo+3DS+XL+Motherboard+Replacement/25399'
  );
  const [ifixitFallback, setIfixitFallback] = useState('');

  const [genUrl, setGenUrl] = useState('');
  const [genTitle, setGenTitle] = useState('');
  const [genDevice, setGenDevice] = useState('');
  const [genModel, setGenModel] = useState('');
  const [genText, setGenText] = useState('');

  const [ytUrl, setYtUrl] = useState('');
  const [ytTitle, setYtTitle] = useState('');
  const [ytDevice, setYtDevice] = useState('');
  const [ytNotes, setYtNotes] = useState(
    '00:30 Loosen back cover Phillips #00 screws\n01:45 Disconnect battery connector with plastic spudger\n04:10 Unlock ZIF latch and remove display ribbon carefully'
  );

  const [llmProvider, setLlmProvider] = useState<LocalLlmConfig['provider']>('ollama');
  const [llmEndpoint, setLlmEndpoint] = useState('http://localhost:11434/api/chat');
  const [llmModel, setLlmModel] = useState('llama3.2');
  const [llmSourceText, setLlmSourceText] = useState('');
  const [llmDraftJson, setLlmDraftJson] = useState('');

  const [rawJson, setRawJson] = useState('');

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) dlg.showModal();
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

  const runImport = async () => {
    setError(null);
    setBusy(true);
    try {
      let guide: RepairGuide;
      if (tab === 'ifixit') {
        guide = await importFromIFixit(ifixitInput, ifixitFallback);
      } else if (tab === 'generic') {
        guide = await importFromGenericUrl({
          url: genUrl,
          title: genTitle,
          deviceName: genDevice,
          modelId: genModel,
          pastedText: genText,
        });
      } else if (tab === 'youtube') {
        guide = importFromYouTubeNotes({
          url: ytUrl,
          title: ytTitle || 'YouTube Teardown Guide',
          deviceName: ytDevice,
          transcriptOrNotes: ytNotes,
        });
      } else if (tab === 'llm') {
        if (llmDraftJson.trim()) {
          guide = normalizeImportedGuide(JSON.parse(llmDraftJson));
        } else {
          const draft = await generateDraftWithLocalLlm(
            { provider: llmProvider, endpoint: llmEndpoint, model: llmModel },
            llmSourceText
          );
          setLlmDraftJson(JSON.stringify(draft, null, 2));
          setBusy(false);
          return;
        }
      } else {
        guide = normalizeImportedGuide(JSON.parse(rawJson));
      }
      onImportGuide(guide);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="modal-box">
        <div className="modal-header">
          <div>
            <h3>{t.importTitle}</h3>
            <p className="muted">{t.importSubtitle}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-tabs" role="tablist">
          <button type="button" className={tab === 'ifixit' ? 'active' : ''} onClick={() => setTab('ifixit')}>
            <Wrench size={14} /> {t.tabIfixit}
          </button>
          <button type="button" className={tab === 'generic' ? 'active' : ''} onClick={() => setTab('generic')}>
            <Globe size={14} /> {t.tabGeneric}
          </button>
          <button type="button" className={tab === 'youtube' ? 'active' : ''} onClick={() => setTab('youtube')}>
            <Youtube size={14} /> {t.tabYoutube}
          </button>
          <button type="button" className={tab === 'llm' ? 'active' : ''} onClick={() => setTab('llm')}>
            <Bot size={14} /> {t.tabLlm}
          </button>
          <button type="button" className={tab === 'json' ? 'active' : ''} onClick={() => setTab('json')}>
            <FileCode2 size={14} /> {t.tabJson}
          </button>
        </div>

        <div className="modal-body">
          {tab === 'ifixit' && (
            <div className="form-stack">
              <label className="field">
                <span>{t.ifixitInputLabel}</span>
                <input
                  type="text"
                  value={ifixitInput}
                  onChange={(e) => setIfixitInput(e.target.value)}
                  placeholder="https://www.ifixit.com/Guide/.../25071 or 25071"
                />
              </label>
              <label className="field">
                <span>{t.ifixitFallbackLabel}</span>
                <textarea
                  rows={5}
                  value={ifixitFallback}
                  onChange={(e) => setIfixitFallback(e.target.value)}
                  placeholder={t.ifixitFallbackPlaceholder}
                />
              </label>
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
                  />
                </label>
                <label className="field">
                  <span>{t.genericModelLabel}</span>
                  <input
                    type="text"
                    value={genModel}
                    onChange={(e) => setGenModel(e.target.value)}
                    placeholder="e.g. Q1010 / SPR-001"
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
                  placeholder={'## Step 1: Back Cover\nRemove six 4.0 mm Phillips #00 screws...'}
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
                  />
                </label>
                <label className="field">
                  <span>{t.ytTitleLabel}</span>
                  <input
                    type="text"
                    value={ytTitle}
                    onChange={(e) => setYtTitle(e.target.value)}
                    placeholder="e.g. Switch Lite Digitizer Teardown"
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
                />
              </label>
              <label className="field">
                <span>{t.ytNotesLabel}</span>
                <textarea rows={6} value={ytNotes} onChange={(e) => setYtNotes(e.target.value)} />
              </label>
            </div>
          )}

          {tab === 'llm' && (
            <div className="form-stack">
              <div className="form-row-3">
                <label className="field">
                  <span>{t.llmProviderLabel}</span>
                  <select
                    value={llmProvider}
                    onChange={(e) => {
                      const next = e.target.value as LocalLlmConfig['provider'];
                      setLlmProvider(next);
                      setLlmEndpoint(
                        next === 'ollama'
                          ? 'http://localhost:11434/api/chat'
                          : 'http://localhost:1234/v1/chat/completions'
                      );
                    }}
                  >
                    <option value="ollama">Ollama (localhost:11434)</option>
                    <option value="openai-compatible">OpenAI-Compatible (LM Studio / llama.cpp)</option>
                  </select>
                </label>
                <label className="field">
                  <span>{t.llmEndpointLabel}</span>
                  <input
                    type="text"
                    value={llmEndpoint}
                    onChange={(e) => setLlmEndpoint(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>{t.llmModelLabel}</span>
                  <input
                    type="text"
                    value={llmModel}
                    onChange={(e) => setLlmModel(e.target.value)}
                    placeholder="llama3.2 / qwen2.5:7b"
                  />
                </label>
              </div>

              {!llmDraftJson ? (
                <label className="field">
                  <span>{t.llmSourceLabel}</span>
                  <textarea
                    rows={7}
                    value={llmSourceText}
                    onChange={(e) => setLlmSourceText(e.target.value)}
                    placeholder={t.llmSourcePlaceholder}
                  />
                </label>
              ) : (
                <label className="field">
                  <div className="field-label-row">
                    <span>{t.llmReviewLabel}</span>
                    <button type="button" className="mini-btn" onClick={() => setLlmDraftJson('')}>
                      {t.llmBackToSource}
                    </button>
                  </div>
                  <textarea
                    rows={9}
                    className="mono"
                    value={llmDraftJson}
                    onChange={(e) => setLlmDraftJson(e.target.value)}
                  />
                </label>
              )}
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
                />
              </div>
            </div>
          )}

          {error && <div className="callout callout-danger">{error}</div>}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t.cancel}
          </button>
          <button type="button" className="btn-primary" onClick={runImport} disabled={busy}>
            {busy && <Loader2 size={14} className="spin" />}
            {tab === 'llm' && !llmDraftJson ? t.generateDraftJson : t.importIntoLibrary}
          </button>
        </div>
      </div>
    </dialog>
  );
};
