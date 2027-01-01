export type Vec3 = [number, number, number];

export type PartKind =
  | 'shell'
  | 'pcb'
  | 'battery'
  | 'lcd'
  | 'digitizer'
  | 'ribbon'
  | 'zif'
  | 'module'
  | 'bumper'
  | 'bracket';

export type WarningSeverity = 'caution' | 'danger' | 'info';
export type WarningCategory =
  | 'zif-clip'
  | 'hidden-screw'
  | 'ribbon-tear'
  | 'polarity'
  | 'insulation'
  | 'loose-part'
  | 'adhesive'
  | 'general';

export interface GuideSource {
  title: string;
  url?: string;
  type: 'ifixit' | 'repair-wiki' | 'consolemods' | 'youtube' | 'manual' | 'local-llm' | 'custom';
  verified?: boolean;
  notes?: string;
}

export interface DeviceInfo {
  manufacturer: string;
  name: string;
  modelId: string;
  category: string;
  notes?: string;
}

export type HingeAxis = 'x' | 'y' | 'z';

export interface PartAnimationConfig {
  hingePivot?: Vec3;
  hingeAxis?: HingeAxis;
  hingeAngleDeg?: number;
  slideVector?: Vec3;
}

export interface RepairPart {
  id: string;
  name: string;
  kind: PartKind;
  layer?: number;
  removedAtStep?: number;
  liftVector?: Vec3;
  hingePivot?: Vec3;
  hingeAxis?: HingeAxis;
  hingeAngleDeg?: number;
  slideVector?: Vec3;
  meshUrl?: string;
  meshScale?: number;
  meshRotation?: Vec3;
  position: Vec3;
  rotation?: Vec3;
  explodedOffset: Vec3;
  size: Vec3;
  color: string;
  opacity?: number;
  metalness?: number;
  roughness?: number;
  latchSide?: string;
  ribbonEntryDir?: 'top' | 'bottom' | 'left' | 'right';
  fragile?: boolean;
  description?: string;
  schematicNote?: string;
}

export interface RepairScrew {
  id: string;
  label: string;
  group: string;
  driver: string;
  lengthMm: number;
  captive?: boolean;
  hiddenUnder?: string;
  removedAtStep?: number;
  liftVector?: Vec3;
  color: string;
  position: Vec3;
  explodedOffset: Vec3;
  stepId?: string;
  notes?: string;
}

export interface HotspotPin {
  id: string;
  label: string;
  stepId: string;
  position: Vec3;
  color?: string;
  note?: string;
}

export interface StepWarning {
  severity: WarningSeverity;
  category: WarningCategory;
  message: string;
}

export interface CameraPose {
  position: Vec3;
  target: Vec3;
}

export interface StepSourceRef {
  label: string;
  url?: string;
  timestampSec?: number;
}

export interface RepairStep {
  id: string;
  index: number;
  phase?: string;
  title: string;
  instructions: string[];
  reassemblyNotes?: string[];
  targetIds: string[];
  screwIds?: string[];
  ribbonIds?: string[];
  removedPartIds?: string[];
  cameraPose: CameraPose;
  explosionFactor: number;
  tools: string[];
  warnings: StepWarning[];
  sourceRef?: StepSourceRef;
  referenceImageUrl?: string;
  isolatedBenchView?: boolean;
  partAnimations?: Record<string, PartAnimationConfig>;
}

export interface CustomMeshConfig {
  fileName: string;
  format: 'glb' | 'gltf' | 'stl' | 'obj';
  objectUrl?: string;
  scale: number;
  position: Vec3;
  rotation: Vec3;
}

export interface RepairGuide {
  schemaVersion: '1.0.0';
  id: string;
  title: string;
  summary?: string;
  difficulty?: 'Easy' | 'Moderate' | 'Difficult' | 'Very Difficult';
  estimatedTime?: string;
  geometryAccuracy: 'schematic' | 'user-mesh' | 'hybrid-schematic';
  device: DeviceInfo;
  sources: GuideSource[];
  customMesh?: CustomMeshConfig;
  parts: RepairPart[];
  screws: RepairScrew[];
  hotspots?: HotspotPin[];
  steps: RepairStep[];
  updatedAt?: string;
}

export type ScrewStatus = 'installed' | 'removed' | 'reinstalled';
export type RibbonStatus = 'connected' | 'disconnected' | 'reconnected';

export interface GuideProgress {
  guideId: string;
  currentStepIndex: number;
  reassemblyMode: boolean;
  screwStates: Record<string, ScrewStatus>;
  ribbonStates: Record<string, RibbonStatus>;
}
