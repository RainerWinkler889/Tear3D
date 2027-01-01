import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import {
  deleteGuide,
  getStorageLabel,
  loadAllGuides,
  loadProgress,
  saveGuide,
  saveProgress,
} from './store/persistence';
import { Sidebar } from './components/Sidebar';
import { SelectedObject, Viewport3D } from './components/Viewport3D';
import { InspectorPanel } from './components/InspectorPanel';
import { StepScrubber } from './components/StepScrubber';
import { ImportModal } from './components/ImportModal';
import { StepEditorDrawer } from './components/StepEditorDrawer';

export const App: React.FC = () => {
  const [guides, setGuides] = useState<RepairGuide[]>([SEED_SPR001_LOWER_LCD_GUIDE]);
  const [activeGuideId, setActiveGuideId] = useState<string>(SEED_SPR001_LOWER_LCD_GUIDE.id);
  const [storageLabel, setStorageLabel] = useState<string>('Initializing local storage...');
  const [displayPosition, setDisplayPosition] = useState<number>(0);
  const [reassemblyMode, setReassemblyMode] = useState<boolean>(false);
  const [explosion, setExplosion] = useState<number>(SEED_SPR001_LOWER_LCD_GUIDE.steps[0].explosionFactor);
  const [xrayMode, setXrayMode] = useState<boolean>(false);
  const [editMode, setEditMode] = useState<boolean>(false);
  const [importOpen, setImportOpen] = useState<boolean>(false);
  const [selected, setSelected] = useState<SelectedObject | null>(null);
  const [cameraNonce, setCameraNonce] = useState<number>(0);
  const [screwStates, setScrewStates] = useState<Record<string, ScrewStatus>>({});
  const [ribbonStates, setRibbonStates] = useState<Record<string, RibbonStatus>>({});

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

  const activeGuide = useMemo(
    () => guides.find((g) => g.id === activeGuideId) ?? guides[0] ?? SEED_SPR001_LOWER_LCD_GUIDE,
    [guides, activeGuideId]
  );

  // Ordered steps: forward for teardown, reversed for reassembly mode
  const orderedSteps = useMemo(
    () => (reassemblyMode ? [...activeGuide.steps].reverse() : activeGuide.steps),
    [activeGuide.steps, reassemblyMode]
  );

  const safePosition = Math.min(displayPosition, Math.max(0, orderedSteps.length - 1));
  const activeStep = orderedSteps[safePosition] ?? activeGuide.steps[0];

  // Sync explosion factor when switching step
  useEffect(() => {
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
    setCameraNonce((n) => n + 1);
  }, []);

  const goPrev = useCallback(() => {
    setDisplayPosition((p) => Math.max(0, p - 1));
  }, []);

  const goNext = useCallback(() => {
    setDisplayPosition((p) => Math.min(orderedSteps.length - 1, p + 1));
  }, [orderedSteps.length]);

  // Arrow-key step navigation (ignored while typing inside inputs/textareas/dialogs)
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
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev, importOpen]);

  const persistGuideUpdate = useCallback((updated: RepairGuide) => {
    setGuides((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
    void saveGuide(updated);
  }, []);

  const handleImportGuide = useCallback((guide: RepairGuide) => {
    setGuides((prev) => [guide, ...prev.filter((g) => g.id !== guide.id)]);
    void saveGuide(guide);
    setActiveGuideId(guide.id);
    setDisplayPosition(0);
    setReassemblyMode(false);
    setScrewStates({});
    setRibbonStates({});
    setSelected(null);
    setCameraNonce((n) => n + 1);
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
      const next = !prev;
      // Keep the user oriented: map current position to start of reassembly or vice versa
      setDisplayPosition(0);
      return next;
    });
  }, []);

  const handleImportMeshFile = useCallback(
    (file: File) => {
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (!ext || !['glb', 'gltf', 'stl', 'obj'].includes(ext)) return;
      const objectUrl = URL.createObjectURL(file);
      const updated: RepairGuide = {
        ...activeGuide,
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
    [activeGuide]
  );

  const handleUpdateStep = useCallback(
    (stepId: string, patch: Partial<RepairStep>) => {
      const updated: RepairGuide = {
        ...activeGuide,
        steps: activeGuide.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s)),
      };
      persistGuideUpdate(updated);
    },
    [activeGuide, persistGuideUpdate]
  );

  const handleAddHotspot = useCallback(
    (hs: HotspotPin) => {
      const updated: RepairGuide = {
        ...activeGuide,
        hotspots: [...(activeGuide.hotspots ?? []), hs],
      };
      persistGuideUpdate(updated);
    },
    [activeGuide, persistGuideUpdate]
  );

  const handleUpdateHotspot = useCallback(
    (hotspotId: string, patch: Partial<HotspotPin>) => {
      const updated: RepairGuide = {
        ...activeGuide,
        hotspots: (activeGuide.hotspots ?? []).map((h) => (h.id === hotspotId ? { ...h, ...patch } : h)),
      };
      persistGuideUpdate(updated);
    },
    [activeGuide, persistGuideUpdate]
  );

  const handleDeleteHotspot = useCallback(
    (hotspotId: string) => {
      const updated: RepairGuide = {
        ...activeGuide,
        hotspots: (activeGuide.hotspots ?? []).filter((h) => h.id !== hotspotId),
      };
      persistGuideUpdate(updated);
      if (selected?.id === hotspotId) setSelected(null);
    },
    [activeGuide, persistGuideUpdate, selected]
  );

  const handleMovePart = useCallback(
    (partId: string, pos: Vec3) => {
      const updated: RepairGuide = {
        ...activeGuide,
        parts: activeGuide.parts.map((p) => (p.id === partId ? { ...p, position: pos } : p)),
      };
      persistGuideUpdate(updated);
    },
    [activeGuide, persistGuideUpdate]
  );

  return (
    <div className="workbench-app">
      <div className="workbench-main">
        <Sidebar
          guides={guides}
          activeGuideId={activeGuide.id}
          storageLabel={storageLabel}
          onSelectGuide={handleSelectGuide}
          onOpenImport={() => setImportOpen(true)}
          onExportGuide={handleExportGuide}
          onDeleteGuide={handleDeleteGuide}
        />

        <main className="center-stage">
          <Viewport3D
            guide={activeGuide}
            activeStep={activeStep}
            explosion={explosion}
            xrayMode={xrayMode}
            reassemblyMode={reassemblyMode}
            editMode={editMode}
            screwStates={screwStates}
            selected={selected}
            cameraRequestNonce={cameraNonce}
            onSelect={setSelected}
            onMoveHotspot={(id, pos) => handleUpdateHotspot(id, { position: pos })}
            onMovePart={handleMovePart}
            onExplosionChange={setExplosion}
            onToggleXray={() => setXrayMode((v) => !v)}
            onResetCamera={() => setCameraNonce((n) => n + 1)}
            onImportMeshFile={handleImportMeshFile}
          />

          {editMode && (
            <StepEditorDrawer
              guide={activeGuide}
              activeStep={activeStep}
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
          displayPosition={safePosition}
          totalSteps={orderedSteps.length}
          reassemblyMode={reassemblyMode}
          editMode={editMode}
          screwStates={screwStates}
          ribbonStates={ribbonStates}
          onPrev={goPrev}
          onNext={goNext}
          onToggleScrew={handleToggleScrew}
          onMarkStepScrews={handleMarkStepScrews}
          onResetMat={() => setScrewStates({})}
          onToggleRibbon={handleToggleRibbon}
          onFocusPart={(id) => setSelected({ type: 'part', id })}
          onFocusScrew={(id) => setSelected({ type: 'screw', id })}
          onToggleEditMode={() => setEditMode((v) => !v)}
        />
      </div>

      <StepScrubber
        orderedSteps={orderedSteps}
        displayPosition={safePosition}
        reassemblyMode={reassemblyMode}
        onSelectPosition={setDisplayPosition}
        onToggleReassembly={handleToggleReassembly}
      />

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImportGuide={handleImportGuide}
      />
    </div>
  );
};

export default App;
