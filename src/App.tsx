import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Layers } from 'lucide-react';
import {
  GuideProgress,
  HotspotPin,
  RepairGuide,
  RepairStep,
  RibbonStatus,
  ScrewStatus,
  Vec3,
} from './types/repair';
import { SEED_SPR001_LOWER_LCD_GUIDE } from './data/seed-spr001-lower-lcd';
import { SEED_SPR001_GUIDES } from './data/seed-spr001-suite';
import { computeStepPinMap } from './utils/stepPins';
import {
  deleteGuide,
  getStorageLabel,
  loadAllGuides,
  loadProgress,
  saveGuide,
  saveProgress,
} from './store/persistence';
import {
  loadSavedLocale,
  Locale,
  localizeGuide,
  saveLocale,
  UI_STRINGS,
} from './i18n/translations';
import { Sidebar } from './components/Sidebar';
import { SelectedObject, Viewport3D } from './components/Viewport3D';
import { InspectorPanel } from './components/InspectorPanel';
import { StepScrubber } from './components/StepScrubber';
import { ImportModal } from './components/ImportModal';
import { StepEditorDrawer } from './components/StepEditorDrawer';
import { LocalAiBar } from './components/LocalAiBar';
import { useLocalAiStatus } from './store/localAi';

export const App: React.FC = () => {
  const [locale, setLocale] = useState<Locale>(() => loadSavedLocale());
  const [guides, setGuides] = useState<RepairGuide[]>(SEED_SPR001_GUIDES);
  const [activeGuideId, setActiveGuideId] = useState<string>(SEED_SPR001_LOWER_LCD_GUIDE.id);
  const [storageLabel, setStorageLabel] = useState<string>('');
  const [displayPosition, setDisplayPosition] = useState<number>(0);
  const [reassemblyMode, setReassemblyMode] = useState<boolean>(false);
  const [explosion, setExplosion] = useState<number>(SEED_SPR001_LOWER_LCD_GUIDE.steps[0].explosionFactor);
  const [xrayMode, setXrayMode] = useState<boolean>(false);
  const [showRemovedGhost, setShowRemovedGhost] = useState<boolean>(false);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [autoFocus, setAutoFocus] = useState<boolean>(true);
  const [editMode, setEditMode] = useState<boolean>(false);
  const [importOpen, setImportOpen] = useState<boolean>(false);
  const [selected, setSelected] = useState<SelectedObject | null>(null);
  const [cameraResetNonce, setCameraResetNonce] = useState<number>(0);
  const [screwStates, setScrewStates] = useState<Record<string, ScrewStatus>>({});
  const [ribbonStates, setRibbonStates] = useState<Record<string, RibbonStatus>>({});
  const [importBanner, setImportBanner] = useState<{ text: string; isFallback: boolean } | null>(null);
  const localAi = useLocalAiStatus();

  const t = UI_STRINGS[locale];

  const handleSetLocale = useCallback((next: Locale) => {
    setLocale(next);
    saveLocale(next);
  }, []);

  // Initial load from local SQLite / JSON storage
  useEffect(() => {
    let mounted = true;
    void (async () => {
      const [loadedGuides, label] = await Promise.all([loadAllGuides(), getStorageLabel()]);
      if (!mounted) return;
      setGuides(loadedGuides);
      setStorageLabel(label);
      if (loadedGuides.length > 0) {
        const firstId = loadedGuides[0].id;
        setActiveGuideId(firstId);
        const prog = await loadProgress(firstId);
        if (!mounted) return;
        setDisplayPosition(prog.currentStepIndex);
        setReassemblyMode(prog.reassemblyMode);
        setScrewStates(prog.screwStates);
        setRibbonStates(prog.ribbonStates);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const localizedGuides = useMemo(
    () => guides.map((g) => localizeGuide(g, locale)),
    [guides, locale]
  );

  const rawActiveGuide = useMemo(
    () => guides.find((g) => g.id === activeGuideId) ?? guides[0] ?? SEED_SPR001_LOWER_LCD_GUIDE,
    [guides, activeGuideId]
  );

  const activeGuide = useMemo(
    () => localizeGuide(rawActiveGuide, locale),
    [rawActiveGuide, locale]
  );

  // Ordered steps: forward for teardown, reversed for reassembly mode
  const orderedSteps = useMemo(
    () => (reassemblyMode ? [...activeGuide.steps].reverse() : activeGuide.steps),
    [activeGuide.steps, reassemblyMode]
  );

  const safePosition = Math.min(displayPosition, Math.max(0, orderedSteps.length - 1));
  const activeStep = orderedSteps[safePosition] ?? activeGuide.steps[0];

  const { partPinNumbers, screwPinNumbers } = useMemo(
    () => computeStepPinMap(activeGuide, activeStep),
    [activeGuide, activeStep]
  );

  // Clear stale part selection & sync explosion factor whenever switching step or guide
  useEffect(() => {
    setSelected(null);
    if (activeStep) {
      setExplosion(activeStep.explosionFactor);
    }
  }, [activeStep?.id, activeGuide.id]);

  // Persist progress whenever tracker / step state changes
  useEffect(() => {
    const prog: GuideProgress = {
      guideId: activeGuide.id,
      currentStepIndex: safePosition,
      reassemblyMode,
      screwStates,
      ribbonStates,
    };
    void saveProgress(prog);
  }, [activeGuide.id, safePosition, reassemblyMode, screwStates, ribbonStates]);

  const handleSelectGuide = useCallback(async (id: string) => {
    setActiveGuideId(id);
    setSelected(null);
    setEditMode(false);
    const prog = await loadProgress(id);
    setDisplayPosition(prog.currentStepIndex);
    setReassemblyMode(prog.reassemblyMode);
    setScrewStates(prog.screwStates);
    setRibbonStates(prog.ribbonStates);
    setCameraResetNonce((n) => n + 1);
  }, []);

  const goPrev = useCallback(() => {
    setDisplayPosition((p) => Math.max(0, p - 1));
  }, []);

  const goNext = useCallback(() => {
    setDisplayPosition((p) => Math.min(orderedSteps.length - 1, p + 1));
  }, [orderedSteps.length]);

  const handleResetCamera = useCallback(() => {
    setCameraResetNonce((n) => n + 1);
  }, []);

  // Keyboard shortcuts: ArrowLeft / ArrowRight for steps, R for Reset View
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (importOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        handleResetCamera();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev, handleResetCamera, importOpen]);

  const persistGuideUpdate = useCallback((updated: RepairGuide) => {
    setGuides((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
    void saveGuide(updated);
  }, []);

  const handleImportGuide = useCallback((guide: RepairGuide, diagnostic?: string) => {
    setGuides((prev) => [guide, ...prev.filter((g) => g.id !== guide.id)]);
    void saveGuide(guide);
    setActiveGuideId(guide.id);
    setDisplayPosition(0);
    setReassemblyMode(false);
    setScrewStates({});
    setRibbonStates({});
    setSelected(null);
    setCameraResetNonce((n) => n + 1);
    if (diagnostic) {
      setImportBanner({
        text: diagnostic,
        isFallback: /fallback|offline/i.test(diagnostic),
      });
    }
  }, []);

  const handleDeleteGuide = useCallback(
    (id: string) => {
      void deleteGuide(id);
      setGuides((prev) => {
        const next = prev.filter((g) => g.id !== id);
        if (activeGuideId === id && next.length > 0) {
          setActiveGuideId(next[0].id);
          setDisplayPosition(0);
        }
        return next;
      });
    },
    [activeGuideId]
  );

  const handleExportGuide = useCallback((guide: RepairGuide) => {
    const blob = new Blob([JSON.stringify(guide, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${guide.id}.repair-schema.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const handleToggleScrew = useCallback(
    (screwId: string) => {
      setScrewStates((prev) => {
        const cur = prev[screwId] ?? 'installed';
        let next: ScrewStatus;
        if (reassemblyMode) {
          next = cur === 'reinstalled' ? 'removed' : 'reinstalled';
        } else {
          next = cur === 'installed' ? 'removed' : cur === 'removed' ? 'reinstalled' : 'installed';
        }
        return { ...prev, [screwId]: next };
      });
    },
    [reassemblyMode]
  );

  const handleMarkStepScrews = useCallback(
    (screwIds: string[]) => {
      const targetStatus: ScrewStatus = reassemblyMode ? 'reinstalled' : 'removed';
      setScrewStates((prev) => {
        const next = { ...prev };
        for (const id of screwIds) next[id] = targetStatus;
        return next;
      });
    },
    [reassemblyMode]
  );

  const handleToggleRibbon = useCallback(
    (partId: string) => {
      setRibbonStates((prev) => {
        const cur = prev[partId] ?? 'connected';
        const next: RibbonStatus = reassemblyMode
          ? cur === 'reconnected'
            ? 'disconnected'
            : 'reconnected'
          : cur === 'connected'
            ? 'disconnected'
            : cur === 'disconnected'
              ? 'reconnected'
              : 'connected';
        return { ...prev, [partId]: next };
      });
    },
    [reassemblyMode]
  );

  const handleToggleReassembly = useCallback(() => {
    setReassemblyMode((prev) => {
      setDisplayPosition(0);
      setSelected(null);
      return !prev;
    });
  }, []);

  const handleImportMeshFile = useCallback(
    (file: File) => {
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (!ext || !['glb', 'gltf', 'stl', 'obj'].includes(ext)) return;
      const objectUrl = URL.createObjectURL(file);
      const updated: RepairGuide = {
        ...rawActiveGuide,
        geometryAccuracy: 'user-mesh',
        customMesh: {
          fileName: file.name,
          format: ext as 'glb' | 'gltf' | 'stl' | 'obj',
          objectUrl,
          scale: 1,
          position: [0, 0.5, 0],
          rotation: [0, 0, 0],
        },
      };
      setGuides((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
      setEditMode(true);
    },
    [rawActiveGuide]
  );

  const handleUpdateStep = useCallback(
    (stepId: string, patch: Partial<RepairStep>) => {
      const updated: RepairGuide = {
        ...rawActiveGuide,
        steps: rawActiveGuide.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s)),
      };
      persistGuideUpdate(updated);
    },
    [rawActiveGuide, persistGuideUpdate]
  );

  const handleAddHotspot = useCallback(
    (hs: HotspotPin) => {
      const updated: RepairGuide = {
        ...rawActiveGuide,
        hotspots: [...(rawActiveGuide.hotspots ?? []), hs],
      };
      persistGuideUpdate(updated);
    },
    [rawActiveGuide, persistGuideUpdate]
  );

  const handleUpdateHotspot = useCallback(
    (hotspotId: string, patch: Partial<HotspotPin>) => {
      const updated: RepairGuide = {
        ...rawActiveGuide,
        hotspots: (rawActiveGuide.hotspots ?? []).map((h) => (h.id === hotspotId ? { ...h, ...patch } : h)),
      };
      persistGuideUpdate(updated);
    },
    [rawActiveGuide, persistGuideUpdate]
  );

  const handleDeleteHotspot = useCallback(
    (hotspotId: string) => {
      const updated: RepairGuide = {
        ...rawActiveGuide,
        hotspots: (rawActiveGuide.hotspots ?? []).filter((h) => h.id !== hotspotId),
      };
      persistGuideUpdate(updated);
      if (selected?.id === hotspotId) setSelected(null);
    },
    [rawActiveGuide, persistGuideUpdate, selected]
  );

  const handleMovePart = useCallback(
    (partId: string, pos: Vec3) => {
      const updated: RepairGuide = {
        ...rawActiveGuide,
        parts: rawActiveGuide.parts.map((p) => (p.id === partId ? { ...p, position: pos } : p)),
      };
      persistGuideUpdate(updated);
    },
    [rawActiveGuide, persistGuideUpdate]
  );

  const displayStorageLabel =
    !storageLabel
      ? t.storageInitializing
      : storageLabel === 'Local JSON (Browser Storage)'
        ? t.storageLocalJson
        : storageLabel;

  return (
    <div className="workbench-app">
      {/* Global Top Header with Brand, Active Device & DE | EN Language Switcher */}
      <header className="workbench-topbar">
        <div className="topbar-left">
          <div className="brand-mark compact">
            <Layers size={15} />
          </div>
          <span className="brand-title">Tear3D</span>
          <span className="topbar-divider" />
          <span className="topbar-subtitle">{t.appSubtitle}</span>
          <span className="badge badge-model">{activeGuide.device.modelId}</span>
        </div>

        <div className="topbar-right">
          <LocalAiBar ai={localAi} locale={locale} compact />
          <div className="locale-switcher" role="group" aria-label="Language">
            <button
              type="button"
              className={locale === 'de' ? 'active' : ''}
              onClick={() => handleSetLocale('de')}
            >
              DE
            </button>
            <button
              type="button"
              className={locale === 'en' ? 'active' : ''}
              onClick={() => handleSetLocale('en')}
            >
              EN
            </button>
          </div>
        </div>
      </header>

      <div className="workbench-main">
        <Sidebar
          guides={localizedGuides}
          activeGuideId={activeGuide.id}
          locale={locale}
          storageLabel={displayStorageLabel}
          onSelectGuide={handleSelectGuide}
          onOpenImport={() => setImportOpen(true)}
          onExportGuide={handleExportGuide}
          onDeleteGuide={handleDeleteGuide}
        />

        <main className="center-stage">
          {importBanner && (
            <div className={`import-diagnostic-toast ${importBanner.isFallback ? 'fallback' : 'ok'}`}>
              <span>{importBanner.text}</span>
              <button
                type="button"
                className="import-diagnostic-close"
                onClick={() => setImportBanner(null)}
                aria-label="Close diagnostic"
              >
                ×
              </button>
            </div>
          )}
          <Viewport3D
            guide={activeGuide}
            activeStep={activeStep}
            locale={locale}
            explosion={explosion}
            xrayMode={xrayMode}
            showRemovedGhost={showRemovedGhost}
            showLabels={showLabels}
            autoFocus={autoFocus}
            reassemblyMode={reassemblyMode}
            editMode={editMode}
            screwStates={screwStates}
            selected={selected}
            cameraResetNonce={cameraResetNonce}
            partPinNumbers={partPinNumbers}
            screwPinNumbers={screwPinNumbers}
            onSelect={setSelected}
            onMoveHotspot={(id, pos) => handleUpdateHotspot(id, { position: pos })}
            onMovePart={handleMovePart}
            onExplosionChange={setExplosion}
            onToggleXray={() => setXrayMode((v) => !v)}
            onToggleRemovedGhost={() => setShowRemovedGhost((v) => !v)}
            onToggleLabels={() => setShowLabels((v) => !v)}
            onToggleAutoFocus={() => setAutoFocus((v) => !v)}
            onResetCamera={handleResetCamera}
            onImportMeshFile={handleImportMeshFile}
          />

          {editMode && (
            <StepEditorDrawer
              guide={activeGuide}
              activeStep={activeStep}
              locale={locale}
              selected={selected}
              onUpdateStep={handleUpdateStep}
              onAddHotspot={handleAddHotspot}
              onUpdateHotspot={handleUpdateHotspot}
              onDeleteHotspot={handleDeleteHotspot}
              onUpdatePartPosition={handleMovePart}
              onSelect={setSelected}
              onClose={() => setEditMode(false)}
            />
          )}
        </main>

        <InspectorPanel
          guide={activeGuide}
          activeStep={activeStep}
          locale={locale}
          localAi={localAi}
          displayPosition={safePosition}
          totalSteps={orderedSteps.length}
          reassemblyMode={reassemblyMode}
          editMode={editMode}
          screwStates={screwStates}
          ribbonStates={ribbonStates}
          partPinNumbers={partPinNumbers}
          selectedPartId={selected?.type === 'part' ? selected.id : null}
          onPrev={goPrev}
          onNext={goNext}
          onToggleScrew={handleToggleScrew}
          onMarkStepScrews={handleMarkStepScrews}
          onResetMat={() => setScrewStates({})}
          onToggleRibbon={handleToggleRibbon}
          onFocusPart={(id) => setSelected({ type: 'part', id })}
          onFocusScrew={(id) => setSelected({ type: 'screw', id })}
          onToggleEditMode={() => setEditMode((v) => !v)}
          onUpdateGuide={persistGuideUpdate}
        />
      </div>

      <StepScrubber
        orderedSteps={orderedSteps}
        displayPosition={safePosition}
        locale={locale}
        reassemblyMode={reassemblyMode}
        onSelectPosition={setDisplayPosition}
        onToggleReassembly={handleToggleReassembly}
      />

      <ImportModal
        open={importOpen}
        locale={locale}
        localAi={localAi}
        onClose={() => setImportOpen(false)}
        onImportGuide={handleImportGuide}
      />
    </div>
  );
};

export default App;
