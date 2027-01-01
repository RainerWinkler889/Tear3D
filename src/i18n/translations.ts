import { RepairGuide, WarningCategory } from '../types/repair';
import { SPR001_DE_TRANSLATION } from '../data/seed-spr001-de';

export type Locale = 'de' | 'en';

export const DEFAULT_LOCALE: Locale = 'de';
const LOCALE_STORAGE_KEY = 'tear3d.locale.v1';

export function loadSavedLocale(): Locale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (raw === 'de' || raw === 'en') return raw;
  } catch {
    // ignore storage errors
  }
  return DEFAULT_LOCALE;
}

export function saveLocale(locale: Locale): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // ignore
  }
}

export interface UiStrings {
  appSubtitle: string;
  newImportGuide: string;
  libraryTitle: string;
  stepsWord: string;
  screwsWord: string;
  exportJsonTitle: string;
  deleteGuideTitle: string;
  localFirstBadge: string;
  storageInitializing: string;
  storageLocalJson: string;

  // Top / Viewport HUD
  badgeUserMesh: string;
  badgeSchematic: string;
  badgeSchematicTitle: string;
  badgeReassembly: string;
  badgeEditorActive: string;
  btnAutoFocus: string;
  btnAutoFocusTitle: string;
  btnLabels: string;
  btnLabelsTitle: string;
  btnRemovedGhost: string;
  btnRemovedGhostTitle: string;
  btnXray: string;
  btnXrayTitle: string;
  btnResetView: string;
  btnResetViewTitle: string;
  btnImportMesh: string;
  btnImportMeshTitle: string;
  on: string;
  off: string;
  explodedView: string;
  viewportControlsHint: string;
  inspectLatchPrefix: string;
  inspectScrewPrefix: string;
  inspectHiddenUnder: string;
  inspectHotspotPrefix: string;
  inspectHotspotDefault: string;

  // Inspector Panel
  modeReassembly: string;
  modeTeardown: string;
  stepWord: string;
  editStep: string;
  closeEditor: string;
  editStepTitle: string;
  prevStep: string;
  nextStep: string;
  navKeysHint: string;
  referencePhotoTitle: string;
  referencePhotoCaption: string;
  referencePhotoShow: string;
  referencePhotoHide: string;
  reassemblyVerification: string;
  reassemblyDefaultCopy: string;
  originalTeardownRef: string;
  stepInstructions: string;
  requiredTools: string;
  focusComponents: string;
  magneticScrewMat: string;
  screwsIn: string;
  screwsOut: string;
  reinstallStepScrews: string;
  removeStepScrews: string;
  resetScrewMatTitle: string;
  statusInstalled: string;
  statusRemoved: string;
  statusRemovedShort: string;
  statusReinstalled: string;
  ribbonChecklist: string;
  ribbonsLocked: string;
  ribbonsFree: string;
  ribbonConnected: string;
  ribbonDisconnected: string;
  ribbonReconnected: string;
  referenceSources: string;
  stepSourcePrefix: string;

  // Step Scrubber
  reassemblyModeLabel: string;
  teardownModeLabel: string;
  reassemblyToggleTitle: string;
  repairStepsAria: string;

  // Step Editor Drawer
  editorTitle: string;
  editorSubtitle: string;
  editorStepTitle: string;
  editorInstructions: string;
  editorReassemblyNotes: string;
  editorTools: string;
  editorHotspots: string;
  editorPinLabelPlaceholder: string;
  editorPinNotePlaceholder: string;
  editorAddPin: string;
  editorRepositionPart: string;
  editorRepositionHotspot: string;

  // Import Modal
  importTitle: string;
  importSubtitle: string;
  tabIfixit: string;
  tabGeneric: string;
  tabYoutube: string;
  tabLlm: string;
  tabJson: string;
  ifixitInputLabel: string;
  ifixitFallbackLabel: string;
  ifixitFallbackPlaceholder: string;
  genericTitleLabel: string;
  genericModelLabel: string;
  genericUrlLabel: string;
  genericPasteLabel: string;
  loadFile: string;
  ytUrlLabel: string;
  ytTitleLabel: string;
  ytDeviceLabel: string;
  ytNotesLabel: string;
  llmProviderLabel: string;
  llmEndpointLabel: string;
  llmModelLabel: string;
  llmSourceLabel: string;
  llmSourcePlaceholder: string;
  llmReviewLabel: string;
  llmBackToSource: string;
  jsonPasteLabel: string;
  loadJson: string;
  cancel: string;
  generateDraftJson: string;
  importIntoLibrary: string;
}

const DE: UiStrings = {
  appSubtitle: '3D-Reparatur-Werkbank',
  newImportGuide: 'Neue Anleitung / Import',
  libraryTitle: 'Geräte- & Anleitungsbibliothek',
  stepsWord: 'Schritte',
  screwsWord: 'Schrauben',
  exportJsonTitle: 'repair-schema.json exportieren',
  deleteGuideTitle: 'Anleitung löschen',
  localFirstBadge: 'Lokal-first · Keine Telemetrie',
  storageInitializing: 'Lokaler Speicher wird geladen…',
  storageLocalJson: 'Lokales JSON (Browser-Speicher)',

  badgeUserMesh: 'EIGENES 3D-MODELL + HOTSPOTS',
  badgeSchematic: 'SCHEMATISCHE 3D-ANSICHT',
  badgeSchematicTitle: 'Schematische Baugruppendarstellung – kein millimetergenaues CAD',
  badgeReassembly: 'ZUSAMMENBAU-MODUS',
  badgeEditorActive: 'EDITOR AKTIV – GIZMO ZIEHEN',
  btnAutoFocus: 'Auto-Fokus',
  btnAutoFocusTitle: 'Kamera beim Schrittwechsel automatisch sanft ausrichten',
  btnLabels: 'Labels',
  btnLabelsTitle: '3D-Beschriftungen für den aktuellen Schritt ein-/ausblenden',
  btnRemovedGhost: 'Entfernte Teile',
  btnRemovedGhostTitle: 'Bereits entfernte Schichten schwach transparent (6 %) einblenden',
  btnXray: 'Röntgen',
  btnXrayTitle: 'Röntgen-/Geisteransicht für inaktive Schichten umschalten',
  btnResetView: 'Ansicht (R)',
  btnResetViewTitle: 'Kamera auf die Standardansicht zurücksetzen (Taste R)',
  btnImportMesh: '3D-Modell',
  btnImportMeshTitle: 'Eigenes .glb-, .gltf-, .stl- oder .obj-Modell importieren',
  on: 'AN',
  off: 'AUS',
  explodedView: 'Explosionsansicht',
  viewportControlsHint: 'Drehen: Ziehen · Schwenken: Rechtsklick · Zoom: Scroll · R: Ansicht zurücksetzen',
  inspectLatchPrefix: 'Klappe',
  inspectScrewPrefix: 'Schraube',
  inspectHiddenUnder: 'Versteckt unter',
  inspectHotspotPrefix: 'Hinweis',
  inspectHotspotDefault: 'Verankerter Schritt-Marker',

  modeReassembly: 'ZUSAMMENBAU',
  modeTeardown: 'ZERLEGUNG',
  stepWord: 'SCHRITT',
  editStep: 'Bearbeiten',
  closeEditor: 'Editor schließen',
  editStepTitle: 'Hotspot- & Schritt-Editor umschalten',
  prevStep: 'Zurück',
  nextStep: 'Weiter',
  navKeysHint: '← / → Tasten',
  referencePhotoTitle: 'Referenzfoto',
  referencePhotoCaption: 'Reales Hardware-Foto (iFixit) zum direkten Abgleich',
  referencePhotoShow: 'Aufklappen',
  referencePhotoHide: 'Einklappen',
  reassemblyVerification: 'Zusammenbau-Prüfpunkte',
  reassemblyDefaultCopy:
    'Führe die Zerlegungsschritte rückwärts aus, prüfe den Sitz aller Flachbandkabel und hake eingesetzte Schrauben auf der Magnetmatte ab.',
  originalTeardownRef: 'Referenz aus der Zerlegung',
  stepInstructions: 'Schritt-für-Schritt-Anleitung',
  requiredTools: 'Benötigtes Werkzeug',
  focusComponents: 'Aktive Bauteile (Klick zur Inspektion)',
  magneticScrewMat: 'Magnetische Schraubenmatte',
  screwsIn: 'eingesetzt',
  screwsOut: 'entfernt',
  reinstallStepScrews: 'Schritt einsetzen',
  removeStepScrews: 'Schritt entfernen',
  resetScrewMatTitle: 'Schraubenmatte zurücksetzen',
  statusInstalled: 'Verbaut',
  statusRemoved: 'Auf Matte (Ausgebaut)',
  statusRemovedShort: 'Entfernt',
  statusReinstalled: 'Wieder verbaut',
  ribbonChecklist: 'Flachbandkabel & ZIF-Checkliste',
  ribbonsLocked: 'verriegelt',
  ribbonsFree: 'gelöst',
  ribbonConnected: 'verbunden',
  ribbonDisconnected: 'gelöst',
  ribbonReconnected: 'verriegelt',
  referenceSources: 'Quellen & Referenzen',
  stepSourcePrefix: 'Schritt-Quelle',

  reassemblyModeLabel: 'Zusammenbau-Modus',
  teardownModeLabel: 'Zerlegungs-Modus',
  reassemblyToggleTitle: 'Schritte umkehren und Zusammenbau-Checklisten aktivieren',
  repairStepsAria: 'Reparaturschritte',

  editorTitle: 'Hotspot- & Schritt-Editor',
  editorSubtitle: 'Bauteil oder Pin in 3D anklicken und mit Gizmo verschieben',
  editorStepTitle: 'Schritttitel',
  editorInstructions: 'Anweisungen (eine pro Zeile)',
  editorReassemblyNotes: 'Zusammenbau-Hinweise (einer pro Zeile)',
  editorTools: 'Werkzeuge (kommagetrennt)',
  editorHotspots: '3D-Hotspot-Pins im Schritt',
  editorPinLabelPlaceholder: 'Pin-Titel (z. B. ZIF-Klappe)',
  editorPinNotePlaceholder: 'Kurzer Hinweis',
  editorAddPin: 'Pin',
  editorRepositionPart: 'Bauteil verschieben',
  editorRepositionHotspot: 'Hotspot verschieben',

  importTitle: 'Reparaturanleitung erstellen / importieren',
  importSubtitle: 'Externe Anleitungen lokal als repair-schema.json mit 3D-Schichten aufbereiten',
  tabIfixit: 'iFixit-API',
  tabGeneric: 'URL / MD / PDF',
  tabYoutube: 'YouTube-Notizen',
  tabLlm: 'Lokales LLM',
  tabJson: 'Schema-JSON',
  ifixitInputLabel: 'iFixit-URL oder Guide-ID (Öffentliche REST-API v2)',
  ifixitFallbackLabel: 'Offline-/Manuell-Fallback (optional: iFixit-JSON oder Text/HTML einfügen)',
  ifixitFallbackPlaceholder: 'Leer lassen für Direktabruf über ifixit.com/api/2.0/guides/{id}…',
  genericTitleLabel: 'Titel der Anleitung',
  genericModelLabel: 'Gerät & Modellnummer',
  genericUrlLabel: 'Quell-URL (Repair.wiki, ConsoleMods, Service-Handbuch)',
  genericPasteLabel: 'Oder Markdown / Notizen einfügen bzw. .md, .txt, .pdf laden',
  loadFile: 'Datei laden',
  ytUrlLabel: 'YouTube-URL',
  ytTitleLabel: 'Titel der Anleitung',
  ytDeviceLabel: 'Gerätename (optional)',
  ytNotesLabel: 'Transkript oder Kapitel mit Zeitstempeln',
  llmProviderLabel: 'Lokaler Anbieter',
  llmEndpointLabel: 'Endpunkt-URL',
  llmModelLabel: 'Modell',
  llmSourceLabel: 'Rohtext der Anleitung / Service-Notizen einfügen',
  llmSourcePlaceholder:
    'Unstrukturierte Reparaturnotizen einfügen. Das lokale LLM erzeugt daraus einen Entwurf im repair-schema.json-Format.',
  llmReviewLabel: 'Entwurf (repair-schema.json) vor dem Import prüfen & anpassen',
  llmBackToSource: 'Zurück zum Rohtext',
  jsonPasteLabel: 'repair-schema.json einfügen oder hochladen',
  loadJson: '.json laden',
  cancel: 'Abbrechen',
  generateDraftJson: 'JSON-Entwurf erzeugen',
  importIntoLibrary: 'In Bibliothek importieren',
};

const EN: UiStrings = {
  appSubtitle: '3D Repair Workbench',
  newImportGuide: 'New / Import Guide',
  libraryTitle: 'Device & Guide Library',
  stepsWord: 'steps',
  screwsWord: 'screws',
  exportJsonTitle: 'Export repair-schema.json',
  deleteGuideTitle: 'Delete guide',
  localFirstBadge: 'Local-first · Zero telemetry',
  storageInitializing: 'Initializing local storage…',
  storageLocalJson: 'Local JSON (Browser Storage)',

  badgeUserMesh: 'USER MESH + HOTSPOTS',
  badgeSchematic: 'SCHEMATIC 3D GEOMETRY',
  badgeSchematicTitle: 'Approximate visual assembly — not millimeter-exact CAD',
  badgeReassembly: 'REASSEMBLY MODE',
  badgeEditorActive: 'EDITOR ACTIVE — DRAG GIZMO',
  btnAutoFocus: 'Auto-Focus',
  btnAutoFocusTitle: 'Smoothly frame the camera when switching steps',
  btnLabels: 'Labels',
  btnLabelsTitle: 'Toggle 3D callout badges for the current step',
  btnRemovedGhost: 'Removed Parts',
  btnRemovedGhostTitle: 'Show already-removed layers as faint 6% ghosts',
  btnXray: 'X-Ray',
  btnXrayTitle: 'Toggle X-Ray / Ghost mode for inactive layers',
  btnResetView: 'Reset View (R)',
  btnResetViewTitle: 'Reset camera to default isometric workbench view (Press R)',
  btnImportMesh: 'Import Mesh',
  btnImportMeshTitle: 'Import custom .glb, .gltf, .stl, or .obj mesh',
  on: 'ON',
  off: 'OFF',
  explodedView: 'Exploded View',
  viewportControlsHint: 'Orbit: drag · Pan: right-drag · Zoom: scroll · R: Reset view',
  inspectLatchPrefix: 'Latch',
  inspectScrewPrefix: 'Screw',
  inspectHiddenUnder: 'Hidden under',
  inspectHotspotPrefix: 'Pin',
  inspectHotspotDefault: 'Anchored step pin',

  modeReassembly: 'REASSEMBLY',
  modeTeardown: 'TEARDOWN',
  stepWord: 'STEP',
  editStep: 'Edit Step',
  closeEditor: 'Close Editor',
  editStepTitle: 'Toggle Hotspot & Step Editor',
  prevStep: 'Prev',
  nextStep: 'Next',
  navKeysHint: '← / → keys',
  referencePhotoTitle: 'Reference Photo',
  referencePhotoCaption: 'Real hardware photo (iFixit) for side-by-side cross-check',
  referencePhotoShow: 'Expand',
  referencePhotoHide: 'Collapse',
  reassemblyVerification: 'Reassembly Verification',
  reassemblyDefaultCopy:
    'Reverse the teardown steps below, confirm ribbon seating, and check off reinstalled screws on the magnetic mat.',
  originalTeardownRef: 'Original Teardown Reference',
  stepInstructions: 'Step Instructions',
  requiredTools: 'Required Tools',
  focusComponents: 'Focus Components (Click to Inspect)',
  magneticScrewMat: 'Magnetic Screw Mat',
  screwsIn: 'in',
  screwsOut: 'out',
  reinstallStepScrews: 'Reinstall Step',
  removeStepScrews: 'Remove Step',
  resetScrewMatTitle: 'Reset screw mat',
  statusInstalled: 'Installed',
  statusRemoved: 'On Mat (Out)',
  statusRemovedShort: 'Removed',
  statusReinstalled: 'Reinstalled',
  ribbonChecklist: 'Ribbon & ZIF Checklist',
  ribbonsLocked: 'locked',
  ribbonsFree: 'free',
  ribbonConnected: 'connected',
  ribbonDisconnected: 'free',
  ribbonReconnected: 'locked',
  referenceSources: 'Reference Sources',
  stepSourcePrefix: 'Step Source',

  reassemblyModeLabel: 'Reassembly Mode',
  teardownModeLabel: 'Teardown Mode',
  reassemblyToggleTitle: 'Reverse step order and activate screw/ribbon reassembly checklist',
  repairStepsAria: 'Repair steps',

  editorTitle: 'Hotspot & Step Editor',
  editorSubtitle: 'Click any part or pin in 3D to drag gizmo',
  editorStepTitle: 'Step Title',
  editorInstructions: 'Instructions (one per line)',
  editorReassemblyNotes: 'Reassembly Notes (one per line)',
  editorTools: 'Tools (comma-separated)',
  editorHotspots: 'Step 3D Hotspot Pins',
  editorPinLabelPlaceholder: 'Pin label (e.g. ZIF Bail)',
  editorPinNotePlaceholder: 'Short note',
  editorAddPin: 'Pin',
  editorRepositionPart: 'Reposition Part',
  editorRepositionHotspot: 'Reposition Hotspot',

  importTitle: 'New / Import Repair Guide',
  importSubtitle: 'Normalize external guides into local repair-schema.json with schematic 3D layers',
  tabIfixit: 'iFixit API',
  tabGeneric: 'URL / MD / PDF',
  tabYoutube: 'YouTube Notes',
  tabLlm: 'Local LLM',
  tabJson: 'Schema JSON',
  ifixitInputLabel: 'iFixit Guide URL or Guide ID (Public REST API v2)',
  ifixitFallbackLabel: 'Offline / Manual Fallback (Optional: paste iFixit JSON or raw HTML/text)',
  ifixitFallbackPlaceholder: 'Leave blank to fetch live from ifixit.com/api/2.0/guides/{id}…',
  genericTitleLabel: 'Guide Title',
  genericModelLabel: 'Device & Model ID',
  genericUrlLabel: 'Source URL (Repair.wiki, ConsoleMods, Service Manual HTML)',
  genericPasteLabel: 'Or Paste Markdown / Notes / Upload .md, .txt, .pdf',
  loadFile: 'Load File',
  ytUrlLabel: 'YouTube URL',
  ytTitleLabel: 'Guide Title',
  ytDeviceLabel: 'Device Name (Optional)',
  ytNotesLabel: 'Transcript or Timestamped Chapter Notes',
  llmProviderLabel: 'Local Provider',
  llmEndpointLabel: 'Endpoint URL',
  llmModelLabel: 'Model',
  llmSourceLabel: 'Paste Raw Guide Text / Service Manual Notes',
  llmSourcePlaceholder:
    'Paste unstructured repair notes here. Your local LLM will convert them into a draft repair-schema.json for review.',
  llmReviewLabel: 'Review & Edit Draft repair-schema.json Before Importing',
  llmBackToSource: 'Back to Source Text',
  jsonPasteLabel: 'Paste or Upload repair-schema.json',
  loadJson: 'Load .json',
  cancel: 'Cancel',
  generateDraftJson: 'Generate Draft JSON',
  importIntoLibrary: 'Import into Library',
};

export const UI_STRINGS: Record<Locale, UiStrings> = { de: DE, en: EN };

export function translateDifficulty(difficulty: RepairGuide['difficulty'], locale: Locale): string {
  if (!difficulty) return '';
  if (locale === 'en') return difficulty;
  switch (difficulty) {
    case 'Easy':
      return 'Einfach';
    case 'Moderate':
      return 'Mittel';
    case 'Difficult':
      return 'Schwierig';
    case 'Very Difficult':
      return 'Sehr schwierig';
    default:
      return difficulty;
  }
}

export function translateWarningCategory(category: WarningCategory, locale: Locale): string {
  if (locale === 'en') return category.replace('-', ' ').toUpperCase();
  const map: Record<WarningCategory, string> = {
    'zif-clip': 'ZIF-VERRIEGELUNG',
    'hidden-screw': 'VERSTECKTE SCHRAUBE',
    'ribbon-tear': 'ABRISSGEFAHR',
    polarity: 'AUSRICHTUNG / POLUNG',
    insulation: 'ISOLIERUNG',
    'loose-part': 'LOSES KLEINTEIL',
    adhesive: 'KLEBEVERBINDUNG',
    general: 'HINWEIS',
  };
  return map[category] ?? category.toUpperCase();
}

export function translateLatchSide(latchSide: string | undefined, locale: Locale): string | undefined {
  if (!latchSide) return undefined;
  if (locale === 'en') return latchSide;
  const map: Record<string, string> = {
    'white-side': 'weiße Seite',
    'black-side': 'schwarze Seite',
    'flip-up': 'hochklappen',
  };
  return map[latchSide] ?? latchSide;
}

/**
 * Returns a localized view of a RepairGuide.
 * Translates all built-in Old Nintendo 3DS XL (SPR-001) guides seamlessly when locale === 'de'.
 */
export function localizeGuide(guide: RepairGuide, locale: Locale): RepairGuide {
  if (locale === 'en') return guide;
  const de = SPR001_DE_TRANSLATION;
  const guideMeta = de.guides[guide.id];
  if (!guideMeta) return guide;

  return {
    ...guide,
    title: guideMeta.title,
    summary: guideMeta.summary,
    estimatedTime: guideMeta.estimatedTime,
    device: {
      ...guide.device,
      name: de.device.name,
      modelId: de.device.modelId,
      category: de.device.category,
      notes: de.device.notes,
    },
    sources: guide.sources.map((src, idx) =>
      guideMeta.sources?.[idx]
        ? { ...src, title: guideMeta.sources[idx].title, notes: guideMeta.sources[idx].notes }
        : src
    ),
    parts: guide.parts.map((part) => {
      const p = de.parts[part.id];
      if (!p) return part;
      return {
        ...part,
        name: p.name,
        description: p.description ?? part.description,
        schematicNote: p.schematicNote ?? part.schematicNote,
      };
    }),
    screws: guide.screws.map((scr) => {
      const groupDe = de.screwGroups[scr.group] ?? scr.group;
      const noteDe = de.screwNotes[scr.id] ?? scr.notes;
      const hiddenDe = scr.hiddenUnder ? de.hiddenUnder[scr.hiddenUnder] ?? scr.hiddenUnder : undefined;
      return {
        ...scr,
        group: groupDe,
        notes: noteDe,
        hiddenUnder: hiddenDe,
      };
    }),
    hotspots: (guide.hotspots ?? []).map((hs) => {
      const h = de.hotspots[hs.id];
      if (!h) return hs;
      return { ...hs, label: h.label, note: h.note };
    }),
    steps: guide.steps.map((step) => {
      const st = de.steps[step.id];
      if (!st) return step;
      return {
        ...step,
        phase: st.phase,
        title: st.title,
        instructions: st.instructions,
        reassemblyNotes: st.reassemblyNotes,
        tools: st.tools,
        warnings: step.warnings.map((w, idx) => ({
          ...w,
          message: st.warnings[idx] ?? w.message,
        })),
        sourceRef:
          step.sourceRef && st.sourceLabel ? { ...step.sourceRef, label: st.sourceLabel } : step.sourceRef,
      };
    }),
  };
}
