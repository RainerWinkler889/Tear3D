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

type TabId = 'ifixit' | 'generic' | 'youtube' | 'llm' | 'json';

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
  onImportGuide: (guide: RepairGuide) => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({ open, onClose, onImportGuide }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<TabId>('ifixit');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // iFixit state
  const [ifixitInput, setIfixitInput] = useState('https://www.ifixit.com/Guide/Nintendo+3DS+XL+Motherboard+Replacement/25399');
  const [ifixitFallback, setIfixitFallback] = useState('');

  // Generic URL / Markdown / PDF state
  const [genUrl, setGenUrl] = useState('');
  const [genTitle, setGenTitle] = useState('');
  const [genDevice, setGenDevice] = useState('');
  const [genModel, setGenModel] = useState('');
  const [genText, setGenText] = useState('');

  // YouTube state
  const [ytUrl, setYtUrl] = useState('');
  const [ytTitle, setYtTitle] = useState('');
  const [ytDevice, setYtDevice] = useState('');
  const [ytNotes, setYtNotes] = useState(
    '00:30 Loosen back cover Phillips #00 screws\n01:45 Disconnect battery connector with plastic spudger\n04:10 Unlock ZIF latch and remove display ribbon carefully'
  );

  // Local LLM state
  const [llmProvider, setLlmProvider] = useState<LocalLlmConfig['provider']>('ollama');
  const [llmEndpoint, setLlmEndpoint] = useState('http://localhost:11434/api/chat');
  const [llmModel, setLlmModel] = useState('llama3.2');
  const [llmSourceText, setLlmSourceText] = useState('');
  const [llmDraftJson, setLlmDraftJson] = useState('');

  // Raw JSON state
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
          return; // Pause so user reviews draft JSON before saving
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
            <h3>New / Import Repair Guide</h3>
            <p className="muted">Normalize external guides into local repair-schema.json with schematic 3D layers</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-tabs" role="tablist">
          <button type="button" className={tab === 'ifixit' ? 'active' : ''} onClick={() => setTab('ifixit')}>
            <Wrench size={14} /> iFixit API
          </button>
          <button type="button" className={tab === 'generic' ? 'active' : ''} onClick={() => setTab('generic')}>
            <Globe size={14} /> URL / MD / PDF
          </button>
          <button type="button" className={tab === 'youtube' ? 'active' : ''} onClick={() => setTab('youtube')}>
            <Youtube size={14} /> YouTube Notes
          </button>
          <button type="button" className={tab === 'llm' ? 'active' : ''} onClick={() => setTab('llm')}>
            <Bot size={14} /> Local LLM
          </button>
          <button type="button" className={tab === 'json' ? 'active' : ''} onClick={() => setTab('json')}>
            <FileCode2 size={14} /> Schema JSON
          </button>
        </div>

        <div className="modal-body">
          {tab === 'ifixit' && (
            <div className="form-stack">
              <label className="field">
                <span>iFixit Guide URL or Guide ID (Public REST API v2)</span>
                <input
                  type="text"
                  value={ifixitInput}
                  onChange={(e) => setIfixitInput(e.target.value)}
                  placeholder="https://www.ifixit.com/Guide/.../25071 or 25071"
                />
              </label>
              <label className="field">
                <span>Offline / Manual Fallback (Optional: paste iFixit JSON or raw HTML/text)</span>
                <textarea
                  rows={5}
                  value={ifixitFallback}
                  onChange={(e) => setIfixitFallback(e.target.value)}
                  placeholder="Leave blank to fetch live from ifixit.com/api/2.0/guides/{id}..."
                />
              </label>
            </div>
          )}

          {tab === 'generic' && (
            <div className="form-stack">
              <div className="form-row-2">
                <label className="field">
                  <span>Guide Title</span>
                  <input
                    type="text"
                    value={genTitle}
                    onChange={(e) => setGenTitle(e.target.value)}
                    placeholder="e.g. Steam Deck Fan Replacement"
                  />
                </label>
                <label className="field">
                  <span>Device &amp; Model ID</span>
                  <input
                    type="text"
                    value={genModel}
                    onChange={(e) => setGenModel(e.target.value)}
                    placeholder="e.g. Q1010 / SPR-001"
                  />
                </label>
              </div>
              <label className="field">
                <span>Source URL (Repair.wiki, ConsoleMods, Service Manual HTML)</span>
                <input
                  type="text"
                  value={genUrl}
                  onChange={(e) => setGenUrl(e.target.value)}
                  placeholder="https://repair.wiki/w/..."
                />
              </label>
              <div className="field">
                <div className="field-label-row">
                  <span>Or Paste Markdown / Notes / Upload .md, .txt, .pdf</span>
                  <label className="upload-pill">
                    <Upload size={12} /> Load File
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
                  placeholder={'## Step 1: Back Cover\nRemove six 4.0 mm Phillips #00 screws...\n\n## Step 2: Battery\nDisconnect the battery connector with a spudger...'}
                />
              </div>
            </div>
          )}

          {tab === 'youtube' && (
            <div className="form-stack">
              <div className="form-row-2">
                <label className="field">
                  <span>YouTube URL</span>
                  <input
                    type="text"
                    value={ytUrl}
                    onChange={(e) => setYtUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                  />
                </label>
                <label className="field">
                  <span>Guide Title</span>
                  <input
                    type="text"
                    value={ytTitle}
                    onChange={(e) => setYtTitle(e.target.value)}
                    placeholder="e.g. Switch Lite Digitizer Teardown"
                  />
                </label>
              </div>
              <label className="field">
                <span>Device Name (Optional)</span>
                <input
                  type="text"
                  value={ytDevice}
                  onChange={(e) => setYtDevice(e.target.value)}
                  placeholder="Nintendo Switch Lite (HDH-001)"
                />
              </label>
              <label className="field">
                <span>Transcript or Timestamped Chapter Notes</span>
                <textarea
                  rows={6}
                  value={ytNotes}
                  onChange={(e) => setYtNotes(e.target.value)}
                />
              </label>
            </div>
          )}

          {tab === 'llm' && (
            <div className="form-stack">
              <div className="form-row-3">
                <label className="field">
                  <span>Local Provider</span>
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
                  <span>Endpoint URL</span>
                  <input
                    type="text"
                    value={llmEndpoint}
                    onChange={(e) => setLlmEndpoint(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Model</span>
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
                  <span>Paste Raw Guide Text / Service Manual Notes</span>
                  <textarea
                    rows={7}
                    value={llmSourceText}
                    onChange={(e) => setLlmSourceText(e.target.value)}
                    placeholder="Paste unstructured repair notes here. Your local LLM will convert them into a draft repair-schema.json for review."
                  />
                </label>
              ) : (
                <label className="field">
                  <div className="field-label-row">
                    <span>Review &amp; Edit Draft repair-schema.json Before Importing</span>
                    <button type="button" className="mini-btn" onClick={() => setLlmDraftJson('')}>
                      Back to Source Text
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
                  <span>Paste or Upload repair-schema.json</span>
                  <label className="upload-pill">
                    <FileText size={12} /> Load .json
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
            Cancel
          </button>
          <button type="button" className="btn-primary" onClick={runImport} disabled={busy}>
            {busy && <Loader2 size={14} className="spin" />}
            {tab === 'llm' && !llmDraftJson ? 'Generate Draft JSON' : 'Import into Library'}
          </button>
        </div>
      </div>
    </dialog>
  );
};
