import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import {
  ContactShadows,
  Edges,
  Environment,
  Grid,
  Html,
  Lightformer,
  OrbitControls,
  TransformControls,
} from '@react-three/drei';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  CustomMeshConfig,
  HotspotPin,
  PartAnimationConfig,
  RepairGuide,
  RepairPart,
  RepairScrew,
  RepairStep,
  ScrewStatus,
  Vec3,
} from '../types/repair';
import { SPR001_MB_SCREW_XZ } from '../data/rigs/spr001-rig';
import { getProceduralTextures, ProceduralTexturePack } from '../utils/proceduralTextures';
import { Locale, translateLatchSide, UI_STRINGS } from '../i18n/translations';
import { ArchetypePartMesh } from './ArchetypePartMesh';

export interface SelectedObject {
  type: 'part' | 'screw' | 'hotspot';
  id: string;
}

type LifecycleState = 'removed' | 'active' | 'installed';

interface Viewport3DProps {
  guide: RepairGuide;
  activeStep: RepairStep;
  locale: Locale;
  explosion: number;
  xrayMode: boolean;
  showRemovedGhost: boolean;
  showLabels: boolean;
  autoFocus: boolean;
  reassemblyMode: boolean;
  editMode: boolean;
  screwStates: Record<string, ScrewStatus>;
  selected: SelectedObject | null;
  cameraResetNonce: number;
  partPinNumbers: Record<string, number>;
  screwPinNumbers: Record<string, number>;
  onSelect: (sel: SelectedObject | null) => void;
  onMoveHotspot: (hotspotId: string, pos: Vec3) => void;
  onMovePart: (partId: string, pos: Vec3) => void;
  onExplosionChange: (v: number) => void;
  onToggleXray: () => void;
  onToggleRemovedGhost: () => void;
  onToggleLabels: () => void;
  onToggleAutoFocus: () => void;
  onResetCamera: () => void;
  onImportMeshFile: (file: File) => void;
}

// Default clean 3/4 isometric workbench camera direction
const DEFAULT_ISO_DIR = new THREE.Vector3(0.36, 0.76, 0.54).normalize();

function resolvePartLifecycle(
  part: RepairPart,
  activeStep: RepairStep,
  removedSet: Set<string>,
  targetSet: Set<string>
): LifecycleState {
  const stepNum = activeStep.index + 1;
  if (activeStep.isolatedBenchView) {
    if (!targetSet.has(part.id)) return 'removed';
    if (part.removedAtStep === stepNum) return 'active';
    return 'installed';
  }
  if (typeof part.removedAtStep === 'number') {
    if (part.removedAtStep < stepNum) return 'removed';
    if (part.removedAtStep === stepNum) return 'active';
    if (targetSet.has(part.id)) return 'active';
    return 'installed';
  }
  if (removedSet.has(part.id)) return 'removed';
  if (targetSet.has(part.id)) return 'active';
  return 'installed';
}

function resolveScrewLifecycle(
  screw: RepairScrew,
  activeStep: RepairStep,
  stepScrewSet: Set<string>
): LifecycleState {
  const stepNum = activeStep.index + 1;
  if (activeStep.isolatedBenchView) {
    return stepScrewSet.has(screw.id) ? 'active' : 'removed';
  }
  if (typeof screw.removedAtStep === 'number') {
    if (screw.removedAtStep < stepNum) return 'removed';
    if (screw.removedAtStep === stepNum) return 'active';
    if (stepScrewSet.has(screw.id)) return 'active';
    return 'installed';
  }
  if (stepScrewSet.has(screw.id)) return 'active';
  return 'installed';
}

function resolvePartAnimConfig(part: RepairPart, activeStep: RepairStep): PartAnimationConfig {
  const stepOverride = activeStep.partAnimations?.[part.id];
  return {
    hingePivot: stepOverride?.hingePivot ?? part.hingePivot,
    hingeAxis: stepOverride?.hingeAxis ?? part.hingeAxis,
    hingeAngleDeg: stepOverride?.hingeAngleDeg ?? part.hingeAngleDeg,
    slideVector: stepOverride?.slideVector ?? part.slideVector,
  };
}

/**
 * Computes a clean radial leader-pin offset in part-local space so dense active parts
 * (e.g. Step 8 right-side ZIF cluster) fan cleanly outward with ZERO overlapping pins.
 */
function computeRadialPinOffset(part: RepairPart, pinNum: number): Vec3 {
  const baseY = part.size[1] * 0.5 + 0.62;
  // Special tuned offsets for known dense clusters on SPR-001
  const presets: Record<string, Vec3> = {
    ribbon_small_tr: [-0.8, 0.95, -0.75],
    ribbon_wide_tr_white: [-0.25, 1.35, -1.1],
    ribbon_wide_black_stripe: [1.15, 0.95, -0.95],
    ribbon_small_br: [1.05, 1.0, -0.35],
    ribbon_wide_br_white: [-0.85, 0.95, 0.85],
    ribbon_l_shoulder: [-0.75, 1.05, 0.55],
    ribbon_r_shoulder: [0.55, 1.05, 0.55],
    part_lower_shell: [-3.4, 0.45, 1.5],
    part_ir_board: [0.35, 1.05, -0.85],
    part_wifi_board: [-0.8, 1.25, -0.65],
    part_volume_board: [1.15, 0.95, 0.25],
    ribbon_volume_board: [-0.65, 0.85, 0.85],
    part_corner_left: [-0.55, 1.25, 0.45],
    part_corner_right: [0.55, 1.25, 0.45],
    part_battery: [0.4, 1.15, 0.2],
    part_sd_card: [-0.3, 1.05, 0.45],
    part_circle_pad: [0.65, 1.05, 0.45],
    ribbon_circle_pad: [-0.85, 0.9, -0.5],
    ribbon_underside_hinge: [0.85, 0.95, -0.55],
    part_motherboard: [-1.4, 1.1, 0.6],
    part_lower_lcd: [-2.8, 1.05, -1.65],
    part_lcd_insulation: [0.15, 1.18, 0.1],
    part_digitizer: [2.75, 1.05, 1.75],
    part_upper_cover: [0, 1.05, 1.4],
    part_upper_lid: [-3.2, 1.05, -1.4],
    part_upper_lcd: [2.6, 1.15, 0.4],
    part_speakers_flex: [-2.8, 1.05, 0.4],
    part_camera_flex: [0.2, 1.1, -0.8],
  };
  if (presets[part.id]) return presets[part.id];

  // Fallback radial fan for any other part
  const angle = ((pinNum - 1) * 1.15) % (Math.PI * 2);
  return [Math.cos(angle) * 0.45, baseY + ((pinNum - 1) % 3) * 0.22, Math.sin(angle) * 0.45];
}

// Floating minimalist 3D arrow supporting arbitrary lift, pry, or slide direction vectors
const DirectionArrowCue: React.FC<{
  position: Vec3;
  direction?: Vec3;
  color?: string;
  invert?: boolean;
  scale?: number;
}> = ({ position, direction = [0, 1, 0], color = '#38bdf8', invert = false, scale = 1 }) => {
  const ref = useRef<THREE.Group>(null);
  const { dirVec, quat } = useMemo(() => {
    const v = new THREE.Vector3(...direction);
    if (v.lengthSq() < 0.0001) v.set(0, 1, 0);
    v.normalize();
    if (invert) v.negate();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
    return { dirVec: v, quat: q };
  }, [direction, invert]);

  useFrame((state) => {
    if (!ref.current) return;
    const bob = Math.sin(state.clock.elapsedTime * 3.6) * 0.16;
    ref.current.position.set(
      position[0] + dirVec.x * bob,
      position[1] + dirVec.y * bob,
      position[2] + dirVec.z * bob
    );
  });

  return (
    <group ref={ref} position={position} quaternion={quat} scale={[scale, scale, scale]}>
      <mesh position={[0, 0.28, 0]}>
        <coneGeometry args={[0.16, 0.34, 12]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.48}
          roughness={0.25}
        />
      </mesh>
      <mesh position={[0, -0.02, 0]}>
        <cylinderGeometry args={[0.045, 0.045, 0.38, 10]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.35}
          roughness={0.3}
        />
      </mesh>
    </group>
  );
};

// Thin 3D leader line from an anchor point [0,0,0] to a fanned pin head [dx, dy, dz]
const PinLeaderStem: React.FC<{ to: Vec3; color: string }> = ({ to, color }) => {
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(to[0], to[1], to[2]),
    ]);
    return g;
  }, [to]);
  useEffect(() => () => geom.dispose(), [geom]);
  return (
    <lineSegments geometry={geom} raycast={() => null}>
      <lineBasicMaterial color={color} transparent opacity={0.78} />
    </lineSegments>
  );
};

/**
 * Dynamic curved L & R shoulder flex cables visible on Step 4 while the lower shell is folded open (~108 deg).
 * Connects the folded shell's shoulder trigger anchors directly into the exact motherboard press-fit sockets!
 */
const DynamicShoulderCables: React.FC<{
  lowerShell: RepairPart | undefined;
  activeStep: RepairStep;
  explosion: number;
  reassemblyMode: boolean;
  textures: ProceduralTexturePack;
}> = ({ lowerShell, activeStep, explosion, reassemblyMode, textures }) => {
  const lMeshRef = useRef<THREE.Mesh>(null);
  const rMeshRef = useRef<THREE.Mesh>(null);

  const visible = useMemo(() => {
    if (!lowerShell) return false;
    const hasBookFoldAnim = Boolean(activeStep.partAnimations?.['part_lower_shell']?.hingeAngleDeg);
    const hasShoulderTargets =
      activeStep.targetIds.includes('ribbon_l_shoulder') ||
      activeStep.targetIds.includes('ribbon_r_shoulder');
    return hasBookFoldAnim && hasShoulderTargets;
  }, [lowerShell, activeStep]);

  const animCfg = useMemo(
    () => (lowerShell ? resolvePartAnimConfig(lowerShell, activeStep) : {}),
    [lowerShell, activeStep]
  );

  // Build flat curved ribbon BufferGeometry along a 3D CatmullRomCurve3
  const buildRibbonGeometry = (start: THREE.Vector3, mid: THREE.Vector3, end: THREE.Vector3, width: number) => {
    const curve = new THREE.CatmullRomCurve3([start, mid, end]);
    const segs = 22;
    const pts = curve.getPoints(segs);
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const halfW = width * 0.5;

    for (let i = 0; i <= segs; i++) {
      const p = pts[i];
      positions.push(p.x - halfW, p.y, p.z);
      positions.push(p.x + halfW, p.y, p.z);
      const t = i / segs;
      uvs.push(0, t, 1, t);
      if (i < segs) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  useFrame((state) => {
    if (!visible || !lowerShell) return;
    const wave = Math.sin(state.clock.elapsedTime * 1.8) * 3.0;
    const targetDeg = (animCfg.hingeAngleDeg ?? -110) + (reassemblyMode ? 12 - wave : wave);
    const rad = THREE.MathUtils.degToRad(targetDeg);
    const pivotLocal = animCfg.hingePivot ?? [0, 0, -4.65];

    const basePos = new THREE.Vector3(
      lowerShell.position[0] + lowerShell.explodedOffset[0] * explosion,
      lowerShell.position[1] + lowerShell.explodedOffset[1] * explosion,
      lowerShell.position[2] + lowerShell.explodedOffset[2] * explosion
    );
    const pivotWorld = basePos.clone().add(new THREE.Vector3(...pivotLocal));

    // Transform a shell-local point through the shell's hinge rotation
    const shellPointWorld = (localPt: [number, number, number]) => {
      const rel = new THREE.Vector3(
        localPt[0] - pivotLocal[0],
        localPt[1] - pivotLocal[1],
        localPt[2] - pivotLocal[2]
      );
      rel.applyAxisAngle(new THREE.Vector3(1, 0, 0), rad);
      return pivotWorld.clone().add(rel);
    };

    // Left shoulder ribbon: from folded shell top-left bumper -> motherboard [-6.15, 0.56, -3.35]
    if (lMeshRef.current) {
      const startL = shellPointWorld([-6.15, -0.15, -4.1]);
      const endL = new THREE.Vector3(-6.15, 0.56 + 1.45 * explosion * 0.4, -3.35);
      const midL = startL.clone().lerp(endL, 0.5);
      midL.y += 0.55;
      midL.z -= 0.35;
      lMeshRef.current.geometry.dispose();
      lMeshRef.current.geometry = buildRibbonGeometry(startL, midL, endL, 0.44);
    }

    // Right shoulder ribbon: from folded shell top-right inner trigger mount -> motherboard [+3.35, 0.56, -2.55]
    if (rMeshRef.current) {
      const startR = shellPointWorld([4.55, -0.15, -4.05]);
      const endR = new THREE.Vector3(3.35, 0.56 + 1.45 * explosion * 0.4, -2.55);
      const midR = startR.clone().lerp(endR, 0.5);
      midR.y += 0.65;
      midR.z -= 0.35;
      rMeshRef.current.geometry.dispose();
      rMeshRef.current.geometry = buildRibbonGeometry(startR, midR, endR, 0.42);
    }
  });

  if (!visible) return null;

  return (
    <group>
      <mesh ref={lMeshRef} castShadow>
        <bufferGeometry />
        <meshStandardMaterial
          map={textures.kaptonDiffuse}
          color="#e59320"
          metalness={0.32}
          roughness={0.28}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh ref={rMeshRef} castShadow>
        <bufferGeometry />
        <meshStandardMaterial
          map={textures.kaptonDiffuse}
          color="#e59320"
          metalness={0.32}
          roughness={0.28}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
};

/**
 * Dynamic Green Micro-Coax Antenna Wire tethering the Wi-Fi module to the top-left motherboard edge,
 * visibly flexing as the Wi-Fi card pops & pivots off its socket on Step 6!
 */
const DynamicWifiCoaxWire: React.FC<{
  wifiPart: RepairPart | undefined;
  activeStep: RepairStep;
  explosion: number;
}> = ({ wifiPart, activeStep, explosion }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const stepNum = activeStep.index + 1;
  const isVisible = Boolean(
    wifiPart &&
      !activeStep.isolatedBenchView &&
      (typeof wifiPart.removedAtStep !== 'number' || wifiPart.removedAtStep >= stepNum)
  );
  const isActive = Boolean(
    wifiPart &&
      (wifiPart.removedAtStep === stepNum || activeStep.targetIds.includes('part_wifi_board'))
  );

  useFrame((state) => {
    if (!meshRef.current || !wifiPart || !isVisible) return;
    const base = new THREE.Vector3(
      wifiPart.position[0] + wifiPart.explodedOffset[0] * explosion,
      wifiPart.position[1] + wifiPart.explodedOffset[1] * explosion,
      wifiPart.position[2] + wifiPart.explodedOffset[2] * explosion
    );
    const wave = isActive ? 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 2.2) : 0;
    const liftY = isActive ? 0.72 + wave * 0.25 : 0.08;
    const tiltZ = isActive ? -0.95 - wave * 0.2 : 0;

    const pStart = new THREE.Vector3(base.x - 0.85, base.y + liftY, base.z - 0.55 + tiltZ);
    const pMid = new THREE.Vector3(base.x - 1.35, base.y + liftY * 0.65 + 0.22, -3.1);
    const pEnd = new THREE.Vector3(-4.1, 0.45 + 1.45 * explosion, -3.55);

    const curve = new THREE.CatmullRomCurve3([pStart, pMid, pEnd]);
    meshRef.current.geometry.dispose();
    meshRef.current.geometry = new THREE.TubeGeometry(curve, 18, 0.042, 8, false);
  });

  if (!isVisible) return null;
  return (
    <mesh ref={meshRef}>
      <bufferGeometry />
      <meshStandardMaterial color="#16a34a" roughness={0.48} metalness={0.08} />
    </mesh>
  );
};

/**
 * Dynamic Underside Hinge Ribbon visible on Step 10 when the motherboard is flipped upward (~52 deg),
 * visually linking the upper-right underside ZIF socket to the top-right hinge barrel.
 */
const DynamicUndersideHingeRibbon: React.FC<{
  mbPart: RepairPart | undefined;
  activeStep: RepairStep;
  explosion: number;
  textures: ProceduralTexturePack;
}> = ({ mbPart, activeStep, explosion, textures }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const visible = Boolean(
    mbPart &&
      activeStep.targetIds.includes('ribbon_underside_hinge') &&
      activeStep.targetIds.includes('part_motherboard')
  );

  useFrame((state) => {
    if (!visible || !mbPart || !meshRef.current) return;
    const wave = Math.sin(state.clock.elapsedTime * 1.9) * 3.0;
    const rad = THREE.MathUtils.degToRad(-52 + wave);
    const pivot = new THREE.Vector3(0, 0.32 + 1.45 * explosion, -3.75);
    const relSocket = new THREE.Vector3(5.25, -0.14, -2.55 + 3.75);
    relSocket.applyAxisAngle(new THREE.Vector3(1, 0, 0), rad);
    const pBoard = pivot.clone().add(relSocket);
    const pHinge = new THREE.Vector3(5.55, -0.45, -4.15);
    const pMid = pBoard.clone().lerp(pHinge, 0.5);
    pMid.z -= 0.35;
    pMid.y += 0.2;

    const curve = new THREE.CatmullRomCurve3([pHinge, pMid, pBoard]);
    const segs = 16;
    const pts = curve.getPoints(segs);
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const hw = 0.58;
    for (let i = 0; i <= segs; i++) {
      const p = pts[i];
      positions.push(p.x - hw, p.y, p.z, p.x + hw, p.y, p.z);
      uvs.push(0, i / segs, 1, i / segs);
      if (i < segs) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    meshRef.current.geometry.dispose();
    meshRef.current.geometry = geo;
  });

  if (!visible) return null;
  return (
    <mesh ref={meshRef}>
      <bufferGeometry />
      <meshStandardMaterial
        map={textures.kaptonDiffuse}
        color="#e59320"
        metalness={0.34}
        roughness={0.28}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
};

// Bounding-box aware CameraRig with Auto-Focus toggle, safe OrbitControls limits, and immediate manual cancel
const CameraRig: React.FC<{
  visibleParts: RepairPart[];
  activeParts: RepairPart[];
  activeScrews: RepairScrew[];
  activeStep: RepairStep;
  explosion: number;
  autoFocus: boolean;
  resetNonce: number;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
  onMinDistanceChange: (d: number) => void;
}> = ({
  visibleParts,
  activeParts,
  activeScrews,
  activeStep,
  explosion,
  autoFocus,
  resetNonce,
  controlsRef,
  onMinDistanceChange,
}) => {
  const { camera, size } = useThree();
  const goalPos = useRef(new THREE.Vector3(10.5, 16.5, 13.5));
  const goalTarget = useRef(new THREE.Vector3(0, 0.2, 0));
  const animating = useRef(false);
  const initialized = useRef(false);
  const lastStepId = useRef<string | null>(null);
  const lastResetNonce = useRef<number>(resetNonce);

  const computedFrame = useMemo(() => {
    const deviceBox = new THREE.Box3();
    const targetBox = new THREE.Box3();
    const tmp = new THREE.Vector3();
    const half = new THREE.Vector3();

    const partsToMeasure = visibleParts.length > 0 ? visibleParts : activeParts;
    for (const p of partsToMeasure) {
      const py = activeStep.isolatedBenchView
        ? p.kind === 'digitizer'
          ? 0.9
          : 0.0
        : p.position[1] + p.explodedOffset[1] * explosion;
      tmp.set(
        p.position[0] + p.explodedOffset[0] * explosion,
        py,
        p.position[2] + p.explodedOffset[2] * explosion
      );
      half.set(p.size[0] * 0.5, p.size[1] * 0.5 + 0.3, p.size[2] * 0.5);
      deviceBox.expandByPoint(tmp.clone().add(half));
      deviceBox.expandByPoint(tmp.clone().sub(half));
    }

    if (deviceBox.isEmpty()) {
      deviceBox.set(new THREE.Vector3(-8, -1.5, -5), new THREE.Vector3(8, 2, 5));
    }

    for (const p of activeParts) {
      const py = activeStep.isolatedBenchView
        ? p.kind === 'digitizer'
          ? 0.9
          : 0.0
        : p.position[1] + p.explodedOffset[1] * explosion;
      tmp.set(
        p.position[0] + p.explodedOffset[0] * explosion,
        py,
        p.position[2] + p.explodedOffset[2] * explosion
      );
      half.set(p.size[0] * 0.5, p.size[1] * 0.5 + 0.6, p.size[2] * 0.5);
      targetBox.expandByPoint(tmp.clone().add(half));
      targetBox.expandByPoint(tmp.clone().sub(half));
    }
    for (const s of activeScrews) {
      tmp.set(
        s.position[0] + s.explodedOffset[0] * explosion,
        s.position[1] + s.explodedOffset[1] * explosion + 0.5,
        s.position[2] + s.explodedOffset[2] * explosion
      );
      targetBox.expandByPoint(tmp);
    }

    if (activeStep.id === 'ul_step_11_bezel_screws') {
      deviceBox.expandByPoint(new THREE.Vector3(-8.0, -0.5, -5.2));
      deviceBox.expandByPoint(new THREE.Vector3(8.0, 8.8, 4.8));
      targetBox.expandByPoint(new THREE.Vector3(-7.4, 0.5, -5.0));
      targetBox.expandByPoint(new THREE.Vector3(7.4, 8.4, 1.0));
    }

    const deviceSphere = new THREE.Sphere();
    deviceBox.getBoundingSphere(deviceSphere);

    const targetCenter = new THREE.Vector3();
    let targetRadius = deviceSphere.radius;
    if (!targetBox.isEmpty()) {
      const tSphere = new THREE.Sphere();
      targetBox.getBoundingSphere(tSphere);
      targetCenter.copy(tSphere.center);
      targetRadius = tSphere.radius;
    } else {
      targetCenter.copy(deviceSphere.center);
    }

    const focusCenter = deviceSphere.center
      .clone()
      .lerp(targetCenter, activeStep.isolatedBenchView ? 0.5 : 0.25);

    const persp = camera as THREE.PerspectiveCamera;
    const vFov = THREE.MathUtils.degToRad(persp.fov || 36);
    const aspect = Math.max(0.6, size.width / Math.max(1, size.height));
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

    const frameRadius = Math.max(deviceSphere.radius * 1.04, targetRadius * 1.28, 6.2);
    const distV = frameRadius / (Math.tan(vFov / 2) * 0.56);
    const distH = (deviceSphere.radius * 1.08) / (Math.tan(hFov / 2) * 0.78);
    const safeMinDist = Math.max(7.2, Math.min(11.5, deviceSphere.radius * 0.92));
    const dist = Math.max(distV, distH, safeMinDist * 1.6);

    const dir = DEFAULT_ISO_DIR.clone();
    if (activeStep.cameraPose) {
      const hintDir = new THREE.Vector3(...activeStep.cameraPose.position).sub(
        new THREE.Vector3(...activeStep.cameraPose.target)
      );
      if (hintDir.lengthSq() > 0.1) {
        hintDir.normalize();
        const isFrontClamshell = activeStep.id === 'ul_step_11_bezel_screws';
        hintDir.y = Math.max(isFrontClamshell ? 0.24 : 0.54, Math.min(0.88, hintDir.y));
        hintDir.normalize();
        dir.lerp(hintDir, isFrontClamshell ? 0.88 : 0.58).normalize();
      }
    }

    const pos = focusCenter.clone().addScaledVector(dir, dist);
    const defaultResetPos = deviceSphere.center.clone().addScaledVector(DEFAULT_ISO_DIR, dist * 1.04);

    return { pos, focusCenter, defaultResetPos, deviceCenter: deviceSphere.center.clone(), safeMinDist };
  }, [visibleParts, activeParts, activeScrews, activeStep, explosion, camera, size.width, size.height]);

  useEffect(() => {
    onMinDistanceChange(computedFrame.safeMinDist);
  }, [computedFrame.safeMinDist, onMinDistanceChange]);

  useEffect(() => {
    const isReset = resetNonce !== lastResetNonce.current;
    const isStepChange = activeStep.id !== lastStepId.current;

    if (!initialized.current) {
      initialized.current = true;
      lastStepId.current = activeStep.id;
      lastResetNonce.current = resetNonce;
      camera.position.copy(computedFrame.defaultResetPos);
      if (controlsRef.current) {
        controlsRef.current.target.copy(computedFrame.deviceCenter);
        controlsRef.current.update();
      }
      goalPos.current.copy(computedFrame.defaultResetPos);
      goalTarget.current.copy(computedFrame.deviceCenter);
      animating.current = false;
      return;
    }

    if (isReset) {
      lastResetNonce.current = resetNonce;
      goalPos.current.copy(computedFrame.defaultResetPos);
      goalTarget.current.copy(computedFrame.deviceCenter);
      animating.current = true;
      return;
    }

    if (isStepChange) {
      lastStepId.current = activeStep.id;
      if (autoFocus) {
        goalPos.current.copy(computedFrame.pos);
        goalTarget.current.copy(computedFrame.focusCenter);
        animating.current = true;
      }
    }
  }, [activeStep.id, resetNonce, autoFocus, computedFrame, camera, controlsRef]);

  useFrame((_, delta) => {
    if (!animating.current || !controlsRef.current) return;
    const t = Math.min(1, delta * 5.0);
    camera.position.lerp(goalPos.current, t);
    controlsRef.current.target.lerp(goalTarget.current, t);
    controlsRef.current.update();
    if (
      camera.position.distanceTo(goalPos.current) < 0.05 &&
      controlsRef.current.target.distanceTo(goalTarget.current) < 0.05
    ) {
      animating.current = false;
    }
  });

  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const cancel = () => {
      animating.current = false;
    };
    ctrl.addEventListener('start', cancel);
    return () => ctrl.removeEventListener('start', cancel);
  }, [controlsRef]);

  return null;
};

// Loads Sculta .glb mesh with authentic PBR materials + crisp edge outline
const SchematicGlbMesh: React.FC<{
  url: string;
  partId: string;
  partKind: RepairPart['kind'];
  scale: number;
  color: string;
  outlineColor: string | null;
  isGhost: boolean;
  opacity: number;
  metalness: number;
  roughness: number;
  textures: ProceduralTexturePack;
  onFallback: () => void;
}> = ({
  url,
  partId,
  partKind,
  scale,
  color,
  outlineColor,
  isGhost,
  opacity,
  metalness,
  roughness,
  textures,
  onFallback,
}) => {
  const [sceneObj, setSceneObj] = useState<THREE.Group | null>(null);
  const edgeLinesRef = useRef<THREE.LineSegments[]>([]);

  useEffect(() => {
    let alive = true;
    const loader = new GLTFLoader();
    loader.load(
      url,
      (gltf) => {
        if (!alive) return;
        const cloned = gltf.scene.clone(true);
        setSceneObj(cloned);
      },
      undefined,
      () => {
        if (alive) onFallback();
      }
    );
    return () => {
      alive = false;
    };
  }, [url, onFallback]);

  useEffect(() => {
    if (!sceneObj) return;
    for (const ln of edgeLinesRef.current) {
      ln.parent?.remove(ln);
      ln.geometry.dispose();
      (ln.material as THREE.Material).dispose();
    }
    edgeLinesRef.current = [];

    sceneObj.traverse((node) => {
      if ((node as THREE.Mesh).isMesh) {
        const mesh = node as THREE.Mesh;
        const isShell = partKind === 'shell';
        const isLcd = partKind === 'lcd';
        const isPcb = partKind === 'pcb';

        const mat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(color),
          metalness: isGhost ? 0.05 : metalness,
          roughness: isGhost ? 0.85 : roughness,
          roughnessMap:
            isShell && !isGhost
              ? textures.shellRoughness
              : isPcb && !isGhost
                ? textures.pcbRoughness
                : null,
          bumpMap:
            isShell && !isGhost
              ? textures.shellBump
              : isLcd && !isGhost
                ? textures.metalBrushedBump
                : null,
          bumpScale: isShell ? 0.00025 : isLcd ? 0.00018 : 0,
          transparent: isGhost || opacity < 0.99,
          opacity: isGhost ? 0.06 : opacity,
          depthWrite: !(isGhost || opacity < 0.9),
          emissive: outlineColor && !isGhost ? new THREE.Color(outlineColor) : new THREE.Color('#000000'),
          emissiveIntensity: outlineColor && !isGhost ? 0.06 : 0,
        });
        mesh.material = mat;
        mesh.castShadow = !isGhost && opacity > 0.5;
        mesh.receiveShadow = !isGhost && opacity > 0.5;

        if (outlineColor && !isGhost && opacity > 0.3) {
          const edgesGeo = new THREE.EdgesGeometry(mesh.geometry, 26);
          const edgesMat = new THREE.LineBasicMaterial({
            color: new THREE.Color(outlineColor),
            transparent: true,
            opacity: 0.9,
          });
          const lines = new THREE.LineSegments(edgesGeo, edgesMat);
          lines.raycast = () => null;
          mesh.add(lines);
          edgeLinesRef.current.push(lines);
        }
      }
    });
  }, [sceneObj, partId, partKind, color, outlineColor, isGhost, opacity, metalness, roughness, textures]);

  if (!sceneObj) return null;
  return <primitive object={sceneObj} scale={[scale, scale, scale]} />;
};

// Detailed multi-material Three.js hardware sub-assemblies layered cleanly onto Sculta shells
const PartHardwareDetails: React.FC<{
  part: RepairPart;
  textures: ProceduralTexturePack;
  isGhost: boolean;
  opacity: number;
  isolatedBenchView?: boolean;
}> = ({ part, textures, isGhost, opacity, isolatedBenchView }) => {
  if (isGhost || opacity < 0.25) return null;

  // SPR-003 Battery printed label + 3 gold contact pads on the LEFT edge (-X) matching real SPR-001
  if (part.id === 'part_battery') {
    return (
      <group>
        <mesh position={[0, 0.275, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[6.05, 3.55]} />
          <meshStandardMaterial
            map={textures.batteryLabel}
            roughness={0.4}
            metalness={0.12}
            transparent={opacity < 1}
            opacity={opacity}
          />
        </mesh>
        {/* 3 Gold battery terminal contact pads along the left (-X) side */}
        {[-0.36, 0, 0.36].map((z, i) => (
          <mesh key={i} position={[-3.14, -0.04, z - 0.15]}>
            <boxGeometry args={[0.1, 0.26, 0.2]} />
            <meshStandardMaterial color="#e5b94c" metalness={0.92} roughness={0.18} />
          </mesh>
        ))}
      </group>
    );
  }

  // Lower Rear Shell hardware accents: L/R shoulder triggers, game card slot recess, left-edge stylus & SD flap
  if (part.id === 'part_lower_shell') {
    return (
      <group>
        {/* L & R Shoulder Trigger Buttons */}
        <mesh position={[-6.15, 0.08, -4.42]} castShadow>
          <boxGeometry args={[2.3, 0.42, 0.56]} />
          <meshStandardMaterial color="#2f3747" metalness={0.22} roughness={0.42} />
        </mesh>
        <mesh position={[6.15, 0.08, -4.42]} castShadow>
          <boxGeometry args={[2.3, 0.42, 0.56]} />
          <meshStandardMaterial color="#2f3747" metalness={0.22} roughness={0.42} />
        </mesh>
        {/* Game Card Slot inner dark recess trim (top-center x = -0.2) */}
        <mesh position={[-0.2, 0.02, -4.32]}>
          <boxGeometry args={[3.55, 0.32, 0.45]} />
          <meshStandardMaterial color="#0c0f15" roughness={0.85} />
        </mesh>
        {/* Stylus head peeking on rear-left edge above SD slot */}
        <mesh position={[-7.42, 0.02, -0.5]}>
          <boxGeometry args={[0.52, 0.32, 0.65]} />
          <meshStandardMaterial color="#4b5568" metalness={0.25} roughness={0.38} />
        </mesh>
        {/* White serial barcode sticker on rear-right (authentic visual cue from step_05.jpg!) */}
        <mesh position={[6.25, 0.32, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.68, 2.85]} />
          <meshStandardMaterial color="#e5eaf0" roughness={0.7} />
        </mesh>
        {/* Inner molded plastic ribs visible when folded open on Step 4 */}
        <mesh position={[-3.2, -0.26, -1.8]}>
          <boxGeometry args={[5.5, 0.12, 0.25]} />
          <meshStandardMaterial color="#181d27" roughness={0.72} />
        </mesh>
        <mesh position={[2.8, -0.26, -1.8]}>
          <boxGeometry args={[4.5, 0.12, 0.25]} />
          <meshStandardMaterial color="#181d27" roughness={0.72} />
        </mesh>
      </group>
    );
  }

  // Front Lower Chassis internal rubber button pads visible on Step 11 when motherboard is removed!
  if (part.id === 'part_front_frame') {
    return (
      <group>
        {/* Left-side ABXY rubber contact pad (rear-left = x=-5.4) */}
        <group position={[-5.45, 0.35, 0.15]}>
          {[
            [0, -0.68],
            [0, 0.68],
            [-0.68, 0],
            [0.68, 0],
          ].map(([bx, bz], i) => (
            <mesh key={i} position={[bx, 0.04, bz]}>
              <cylinderGeometry args={[0.34, 0.38, 0.14, 16]} />
              <meshStandardMaterial color="#94a3b8" roughness={0.78} />
            </mesh>
          ))}
        </group>
        {/* Right-side D-Pad rubber membrane (rear-right = x=+5.45, below Circle Pad) */}
        <group position={[5.45, 0.35, 1.35]}>
          <mesh position={[0, 0.04, 0]}>
            <boxGeometry args={[1.55, 0.12, 0.52]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.78} />
          </mesh>
          <mesh position={[0, 0.04, 0]}>
            <boxGeometry args={[0.52, 0.12, 1.55]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.78} />
          </mesh>
        </group>
        {/* Bottom-center Select/Home/Start silver-grey rubber bar (just like step_23.jpg!) */}
        <mesh position={[0, 0.35, 3.85]}>
          <boxGeometry args={[7.4, 0.12, 0.52]} />
          <meshStandardMaterial color="#9ca3af" roughness={0.74} />
        </mesh>
      </group>
    );
  }

  // Next-Level SPR-CPU-01 Motherboard: high-res silkscreen, stamped Molex/C291 shields, beveled ICs w/ pins,
  // 10 brass annular screw rings, charging port, headphone jack, battery header, and routed green coax!
  if (part.id === 'part_motherboard') {
    return (
      <group>
        {/* Top high-res Nintendo emerald PCB trace & silkscreen face */}
        <mesh position={[0, 0.095, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[13.8, 7.45]} />
          <meshStandardMaterial
            map={textures.pcbDiffuse}
            bumpMap={textures.pcbBump}
            bumpScale={0.016}
            roughnessMap={textures.pcbRoughness}
            roughness={0.4}
            metalness={0.16}
            transparent={opacity < 1}
            opacity={opacity}
          />
        </mesh>

        {/* Stamped Brushed-Metal Molex Game Card Shield Cage (top-center x = -0.2, z = -1.65) */}
        <group position={[-0.2, 0.25, -1.65]}>
          {/* Outer stamped brushed steel shroud */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[3.55, 0.32, 3.15]} />
            <meshStandardMaterial
              color="#c6d0db"
              metalness={0.86}
              roughness={0.25}
              bumpMap={textures.metalBrushedBump}
              bumpScale={0.008}
            />
          </mesh>
          {/* Inner recessed dark charcoal cartridge tongue & retention bridge */}
          <mesh position={[0, 0.145, -0.35]}>
            <boxGeometry args={[2.15, 0.05, 1.55]} />
            <meshStandardMaterial color="#1f2530" metalness={0.18} roughness={0.55} />
          </mesh>
          {/* Stamped side retention tabs */}
          {[-1.82, 1.82].map((tx, i) => (
            <mesh key={i} position={[tx, -0.08, 0.35]}>
              <boxGeometry args={[0.14, 0.14, 0.72]} />
              <meshStandardMaterial color="#d4dce6" metalness={0.88} roughness={0.22} />
            </mesh>
          ))}
          {/* 17 Individual silver solder pins along the front (bottom) edge of the game card reader */}
          {Array.from({ length: 17 }).map((_, i) => (
            <mesh key={i} position={[-1.36 + i * 0.17, -0.1, 1.68]}>
              <boxGeometry args={[0.075, 0.06, 0.26]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.18} />
            </mesh>
          ))}
        </group>

        {/* Stamped Brushed-Metal C291 SD Card Reader Shield Cage (lower-left x = -5.1, z = +1.55) */}
        <group position={[-5.1, 0.23, 1.55]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[2.35, 0.28, 2.25]} />
            <meshStandardMaterial
              color="#aeb9c6"
              metalness={0.84}
              roughness={0.28}
              bumpMap={textures.metalBrushedBump}
              bumpScale={0.008}
            />
          </mesh>
          {/* Stamped top contact spring cutout slots */}
          {[-0.65, -0.1, 0.45].map((sx, i) => (
            <mesh key={i} position={[sx, 0.145, 0.1]}>
              <boxGeometry args={[0.24, 0.02, 1.15]} />
              <meshStandardMaterial color="#2b3340" roughness={0.7} />
            </mesh>
          ))}
          {/* Left-edge open dark SD slot bezel */}
          <mesh position={[-1.18, 0, 0]}>
            <boxGeometry args={[0.06, 0.18, 1.9]} />
            <meshStandardMaterial color="#10141c" roughness={0.85} />
          </mesh>
        </group>

        {/* Beveled Dark-Epoxy Toshiba NAND IC Package with gold perimeter pad & silver pin rows (x = +2.9, z = -0.45) */}
        <group position={[2.9, 0.18, -0.45]}>
          {/* Gold pad border */}
          <mesh position={[0, -0.07, 0]}>
            <boxGeometry args={[1.48, 0.02, 1.48]} />
            <meshStandardMaterial color="#e5bd4b" metalness={0.9} roughness={0.22} />
          </mesh>
          {/* Dark epoxy body */}
          <mesh castShadow>
            <boxGeometry args={[1.28, 0.14, 1.28]} />
            <meshStandardMaterial color="#171b24" metalness={0.14} roughness={0.44} />
          </mesh>
          {/* Beveled top chamfer cap */}
          <mesh position={[0, 0.078, 0]}>
            <boxGeometry args={[1.18, 0.02, 1.18]} />
            <meshStandardMaterial color="#1f2430" metalness={0.18} roughness={0.38} />
          </mesh>
        </group>

        {/* Secondary QFP Audio/PMIC IC with visible silver pin rows along all 4 sides (x = +3.55, z = +0.98) */}
        <group position={[3.55, 0.16, 0.98]}>
          <mesh castShadow>
            <boxGeometry args={[0.88, 0.12, 0.88]} />
            <meshStandardMaterial color="#141820" metalness={0.16} roughness={0.46} />
          </mesh>
          {Array.from({ length: 6 }).map((_, i) => {
            const p = -0.3 + i * 0.12;
            return (
              <React.Fragment key={i}>
                <mesh position={[p, -0.03, 0.48]}>
                  <boxGeometry args={[0.045, 0.03, 0.1]} />
                  <meshStandardMaterial color="#dce4ee" metalness={0.92} roughness={0.2} />
                </mesh>
                <mesh position={[p, -0.03, -0.48]}>
                  <boxGeometry args={[0.045, 0.03, 0.1]} />
                  <meshStandardMaterial color="#dce4ee" metalness={0.92} roughness={0.2} />
                </mesh>
                <mesh position={[0.48, -0.03, p]}>
                  <boxGeometry args={[0.1, 0.03, 0.045]} />
                  <meshStandardMaterial color="#dce4ee" metalness={0.92} roughness={0.2} />
                </mesh>
                <mesh position={[-0.48, -0.03, p]}>
                  <boxGeometry args={[0.1, 0.03, 0.045]} />
                  <meshStandardMaterial color="#dce4ee" metalness={0.92} roughness={0.2} />
                </mesh>
              </React.Fragment>
            );
          })}
        </group>

        {/* Small Shield Can beside Wi-Fi socket (visible in step_14.jpg at x = -3.7, z = -1.3) */}
        <mesh position={[-3.75, 0.16, -1.3]} castShadow>
          <boxGeometry args={[1.3, 0.12, 1.1]} />
          <meshStandardMaterial color="#9aa6b5" metalness={0.85} roughness={0.28} />
        </mesh>

        {/* Gold Battery 3-Pin Spring Contact Header (right of SD cage at x = -3.45, z = +1.45) */}
        <group position={[-3.45, 0.18, 1.45]}>
          <mesh>
            <boxGeometry args={[0.42, 0.2, 1.15]} />
            <meshStandardMaterial color="#181c24" roughness={0.55} />
          </mesh>
          {[-0.32, 0, 0.32].map((z, i) => (
            <mesh key={i} position={[0.18, 0.04, z]}>
              <boxGeometry args={[0.14, 0.12, 0.14]} />
              <meshStandardMaterial color="#eab308" metalness={0.92} roughness={0.18} />
            </mesh>
          ))}
        </group>

        {/* 2-Pin Charging Port Connector at top-left edge (x = -3.35, z = -3.55) */}
        <group position={[-3.35, 0.22, -3.55]}>
          <mesh castShadow>
            <boxGeometry args={[1.15, 0.3, 0.78]} />
            <meshStandardMaterial color="#1b202b" roughness={0.48} metalness={0.2} />
          </mesh>
          <mesh position={[-0.22, 0.02, -0.34]}>
            <boxGeometry args={[0.14, 0.12, 0.14]} />
            <meshStandardMaterial color="#e5b84c" metalness={0.92} roughness={0.2} />
          </mesh>
          <mesh position={[0.22, 0.02, -0.34]}>
            <boxGeometry args={[0.14, 0.12, 0.14]} />
            <meshStandardMaterial color="#e5b84c" metalness={0.92} roughness={0.2} />
          </mesh>
        </group>

        {/* 3.5mm Headphone Audio Jack at bottom-right edge (x = +5.05, z = +3.25) */}
        <group position={[5.05, 0.24, 3.25]}>
          <mesh castShadow>
            <boxGeometry args={[0.78, 0.32, 1.05]} />
            <meshStandardMaterial color="#181c24" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0, 0.56]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.22, 0.22, 0.16, 16]} />
            <meshStandardMaterial color="#272f3d" metalness={0.35} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.65]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.13, 0.13, 0.04, 14]} />
            <meshStandardMaterial color="#05070a" roughness={0.9} />
          </mesh>
        </group>

        {/* Physical 3D Brass/Gold Annular Rings at all 10 motherboard screw holes */}
        {SPR001_MB_SCREW_XZ.map(([bx, bz], i) => (
          <group key={i} position={[bx, 0.105, bz]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.11, 0.22, 18]} />
              <meshStandardMaterial color="#e6c052" metalness={0.9} roughness={0.22} side={THREE.DoubleSide} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]}>
              <circleGeometry args={[0.11, 14]} />
              <meshStandardMaterial color="#08160e" roughness={0.9} />
            </mesh>
          </group>
        ))}

        {/* Routed Green Micro-Coax Antenna Lead along top edge (-Z) toward right hinge */}
        <mesh position={[0.9, 0.14, -3.66]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.036, 0.036, 9.6, 8]} />
          <meshStandardMaterial color="#16a34a" roughness={0.46} />
        </mesh>
      </group>
    );
  }

  // Lower LCD Module: realistic brushed-steel back frame + golden-amber Kapton serial backplate +
  // black foam gasket rim + rear Kapton backlight ribbon (Step 11) OR glossy obsidian front glass (Step 12)
  if (part.id === 'part_lower_lcd') {
    const glassY = isolatedBenchView ? 0.156 : -0.156;
    const glassRotX = isolatedBenchView ? -Math.PI / 2 : Math.PI / 2;
    return (
      <group>
        {/* Front glossy obsidian LCD display glass */}
        <mesh position={[0, glassY, 0]} rotation={[glassRotX, 0, 0]}>
          <planeGeometry args={[8.45, 6.25]} />
          <meshStandardMaterial
            map={textures.lcdGlassDiffuse}
            color="#ffffff"
            metalness={0.22}
            roughness={0.07}
            transparent={opacity < 1}
            opacity={opacity}
          />
        </mesh>

        {/* Realistic Rear Brushed-Steel + Golden Insulation Backplate (visible on Step 11!) */}
        {!isolatedBenchView && (
          <group position={[0, 0.156, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[8.95, 6.75]} />
              <meshStandardMaterial
                map={textures.lcdBackplateDiffuse}
                bumpMap={textures.lcdBackplateBump}
                bumpScale={0.012}
                metalness={0.42}
                roughness={0.34}
                transparent={opacity < 1}
                opacity={opacity}
              />
            </mesh>
            {/* Raised black closed-cell foam gasket perimeter rim */}
            <mesh position={[0, 0.025, -3.38]}>
              <boxGeometry args={[9.05, 0.05, 0.18]} />
              <meshStandardMaterial color="#141820" roughness={0.92} />
            </mesh>
            <mesh position={[0, 0.025, 3.38]}>
              <boxGeometry args={[9.05, 0.05, 0.18]} />
              <meshStandardMaterial color="#141820" roughness={0.92} />
            </mesh>
            <mesh position={[-4.46, 0.025, 0]}>
              <boxGeometry args={[0.18, 0.05, 6.65]} />
              <meshStandardMaterial color="#141820" roughness={0.92} />
            </mesh>
            <mesh position={[4.46, 0.025, 0]}>
              <boxGeometry args={[0.18, 0.05, 6.65]} />
              <meshStandardMaterial color="#141820" roughness={0.92} />
            </mesh>
          </group>
        )}

        {/* Brushed silver perimeter trim bezel border (extra crisp on Step 12) */}
        {isolatedBenchView && (
          <group position={[0, 0.152, 0]}>
            <mesh position={[0, 0, -3.32]}>
              <boxGeometry args={[9.2, 0.04, 0.36]} />
              <meshStandardMaterial color="#d2dbe6" metalness={0.82} roughness={0.24} />
            </mesh>
            <mesh position={[0, 0, 3.32]}>
              <boxGeometry args={[9.2, 0.04, 0.36]} />
              <meshStandardMaterial color="#d2dbe6" metalness={0.82} roughness={0.24} />
            </mesh>
            <mesh position={[-4.42, 0, 0]}>
              <boxGeometry args={[0.36, 0.04, 6.3]} />
              <meshStandardMaterial color="#d2dbe6" metalness={0.82} roughness={0.24} />
            </mesh>
            <mesh position={[4.42, 0, 0]}>
              <boxGeometry args={[0.36, 0.04, 6.3]} />
              <meshStandardMaterial color="#d2dbe6" metalness={0.82} roughness={0.24} />
            </mesh>
          </group>
        )}

        {/* Rear LCD main + backlight Kapton flex ribbon curling out from bottom-right (+X, +Z) */}
        <mesh position={[3.55, isolatedBenchView ? -0.1 : 0.14, 3.55]} rotation={[-0.22, 0, 0]}>
          <boxGeometry args={[1.65, 0.035, 1.05]} />
          <meshStandardMaterial
            map={textures.kaptonDiffuse}
            bumpMap={textures.kaptonBump}
            bumpScale={0.008}
            metalness={0.35}
            roughness={0.28}
          />
        </mesh>
      </group>
    );
  }

  return null;
};

// Renders a single hybrid repair part with pivot-based hinge/slide animations, crisp edges & numbered anchor pin
const HybridPartNode: React.FC<{
  part: RepairPart;
  lifecycle: LifecycleState;
  activeStep: RepairStep;
  explosion: number;
  pinNumber?: number;
  isSelected: boolean;
  xrayMode: boolean;
  showRemovedGhost: boolean;
  showLabels: boolean;
  reassemblyMode: boolean;
  editMode: boolean;
  locale: Locale;
  textures: ProceduralTexturePack;
  onSelect: () => void;
  onMove: (pos: Vec3) => void;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}> = ({
  part,
  lifecycle,
  activeStep,
  explosion,
  pinNumber,
  isSelected,
  xrayMode,
  showRemovedGhost,
  showLabels,
  reassemblyMode,
  editMode,
  locale,
  textures,
  onSelect,
  onMove,
  controlsRef,
}) => {
  const outerRef = useRef<THREE.Group>(null);
  const pivotRef = useRef<THREE.Group>(null);
  const latchRef = useRef<THREE.Mesh>(null);
  const [glbFailed, setGlbFailed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [pinHovered, setPinHovered] = useState(false);
  const fadeRef = useRef<number>(lifecycle === 'removed' ? 0 : 1);

  const isRemoved = lifecycle === 'removed';
  const isActive = lifecycle === 'active';
  const stepNum = activeStep.index + 1;
  const hasExplicitStepAnim = Boolean(activeStep.partAnimations?.[part.id]);
  const isScheduledRemovalStep =
    typeof part.removedAtStep !== 'number' || part.removedAtStep === stepNum;
  const shouldAnimateAction = isActive && (hasExplicitStepAnim || isScheduledRemovalStep);
  const isGhost = (xrayMode && !isActive && !isSelected) || (isRemoved && showRemovedGhost);
  const baseOpacity = part.opacity ?? 1;

  const outlineColor = isSelected
    ? '#fbbf24'
    : isActive
      ? '#38bdf8'
      : hovered && !isRemoved
        ? '#cbd5e1'
        : null;

  const liftVec = part.liftVector ?? [0, 1.35, 0];
  const animCfg = useMemo(() => resolvePartAnimConfig(part, activeStep), [part, activeStep]);
  const hasHinge = Boolean(
    animCfg.hingePivot && animCfg.hingeAxis && typeof animCfg.hingeAngleDeg === 'number'
  );
  const hasSlide = Boolean(animCfg.slideVector);
  const pivotLocal: Vec3 = animCfg.hingePivot ?? [0, 0, 0];

  const baseTarget = useMemo(() => {
    if (activeStep.isolatedBenchView) {
      if (part.id === 'part_lower_lcd') return new THREE.Vector3(0, -0.1, 0.25);
      if (part.id === 'part_digitizer') return new THREE.Vector3(0, 0.24, 0.25);
      // Isolated Upper Clamshell Lid bench views (Upper LCD Guide Steps 12–14)
      if (part.id === 'part_upper_lid') return new THREE.Vector3(0, -0.18, 0);
      if (part.id === 'part_upper_bezel_pads') return new THREE.Vector3(0, 0.22, 0);
      if (part.id === 'part_upper_cover') return new THREE.Vector3(0, 0.56, 0);
      if (part.id === 'part_upper_lcd') return new THREE.Vector3(0, 0.06, 0.25);
      if (part.id === 'part_speakers_flex') return new THREE.Vector3(0, 0.26, -0.15);
      if (part.id === 'part_camera_flex') return new THREE.Vector3(0, 0.28, -3.35);
    }
    return new THREE.Vector3(
      part.position[0] + part.explodedOffset[0] * explosion,
      part.position[1] + part.explodedOffset[1] * explosion,
      part.position[2] + part.explodedOffset[2] * explosion
    );
  }, [part.id, part.position, part.explodedOffset, explosion, activeStep.isolatedBenchView]);

  const animPosRef = useRef(baseTarget.clone());

  useFrame((state, delta) => {
    if (!outerRef.current) return;

    const goalFade = isRemoved ? (showRemovedGhost ? 0.06 : 0) : 1;
    fadeRef.current = THREE.MathUtils.lerp(fadeRef.current, goalFade, Math.min(1, delta * 8.5));
    const shouldHide = isRemoved && !showRemovedGhost && fadeRef.current < 0.015;
    outerRef.current.visible = !shouldHide;

    if (shouldHide) return;

    if (!(editMode && isSelected)) {
      const target = baseTarget.clone();
      const wave = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 2.2);

      if (isRemoved) {
        target.x += liftVec[0] * 1.85;
        target.y += liftVec[1] * 2.15;
        target.z += liftVec[2] * 1.85;
      } else if (shouldAnimateAction) {
        if (hasSlide && animCfg.slideVector) {
          if (part.id === 'part_upper_cover') {
            // 2-stage parallel slide (~2 mm away from hinge) -> gentle lift off revealing internal cavity
            const rawPhase = (state.clock.elapsedTime * 0.45) % 1;
            const p = reassemblyMode ? 1 - rawPhase : rawPhase;
            const slideT = Math.min(1, p / 0.58);
            const liftT = Math.max(0, (p - 0.58) / 0.42);
            target.x += animCfg.slideVector[0] * slideT;
            target.y += liftT * 0.72;
            target.z += animCfg.slideVector[2] * slideT;
          } else {
            // Smooth directional slide animation (e.g. SD card sliding out of side slot!)
            const slideFactor = reassemblyMode ? 0.15 + (1 - wave) * 0.72 : 0.45 + wave * 0.55;
            target.x += animCfg.slideVector[0] * slideFactor;
            target.y += animCfg.slideVector[1] * slideFactor;
            target.z += animCfg.slideVector[2] * slideFactor;
          }
        } else if (hasHinge) {
          // Keep hinged part anchored near its hinge pivot (gentle clearance lift for IR/Wi-Fi/MB)
          const tinyClearance =
            part.id === 'part_ir_board' || part.id === 'part_wifi_board'
              ? 0.45 + wave * 0.16
              : part.id === 'part_motherboard'
                ? 0.22
                : 0.05;
          target.y += tinyClearance;
        } else {
          const factor =
            activeStep.isolatedBenchView && part.id === 'part_digitizer'
              ? reassemblyMode
                ? 0.22 + (1 - wave) * 0.55
                : 0.42 + wave * 0.52
              : reassemblyMode
                ? 0.06 + (1 - wave) * 0.28
                : 0.16 + wave * 0.28;
          target.x += liftVec[0] * factor;
          target.y += liftVec[1] * factor;
          target.z += liftVec[2] * factor;
        }
      }

      animPosRef.current.lerp(target, Math.min(1, delta * 7.2));
      outerRef.current.position.copy(animPosRef.current);

      // Apply smooth pivot-based hinge/book-fold rotation ONLY when part is actually animating
      if (pivotRef.current) {
        let goalX = 0;
        let goalY = 0;
        let goalZ = 0;
        if (shouldAnimateAction && hasHinge && animCfg.hingeAxis && typeof animCfg.hingeAngleDeg === 'number') {
          const gentleBreath = Math.sin(state.clock.elapsedTime * 1.8) * 3.0;
          const deg = reassemblyMode
            ? animCfg.hingeAngleDeg * 0.65 - gentleBreath
            : animCfg.hingeAngleDeg + gentleBreath;
          const rad = THREE.MathUtils.degToRad(deg);
          if (animCfg.hingeAxis === 'x') goalX = rad;
          else if (animCfg.hingeAxis === 'y') goalY = rad;
          else goalZ = rad;
        }
        pivotRef.current.rotation.x = THREE.MathUtils.lerp(pivotRef.current.rotation.x, goalX, Math.min(1, delta * 5.8));
        pivotRef.current.rotation.y = THREE.MathUtils.lerp(pivotRef.current.rotation.y, goalY, Math.min(1, delta * 5.8));
        pivotRef.current.rotation.z = THREE.MathUtils.lerp(pivotRef.current.rotation.z, goalZ, Math.min(1, delta * 5.8));
      }
    }

    // Animate ZIF flip-latch opening when active
    if (latchRef.current && part.kind === 'zif') {
      const openAngle = isActive ? (reassemblyMode ? 0.22 : 1.15) : 0;
      latchRef.current.rotation.x = THREE.MathUtils.lerp(
        latchRef.current.rotation.x,
        openAngle,
        Math.min(1, delta * 7)
      );
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (isRemoved) return;
    e.stopPropagation();
    onSelect();
  };

  const effectiveOpacity = isRemoved
    ? showRemovedGhost
      ? 0.06
      : Math.max(0, fadeRef.current * baseOpacity)
    : isGhost
      ? 0.09
      : baseOpacity;

  const renderProcedural = () => {
    const [sx, sy, sz] = part.size;

    // Parametric 3D Device Archetype parts (imported laptops, phones, tablets, controllers, handhelds, consoles)
    if (part.id.startsWith('arch_') && part.kind !== 'zif' && part.kind !== 'ribbon') {
      return (
        <ArchetypePartMesh
          part={part}
          textures={textures}
          outlineColor={outlineColor}
          isGhost={isGhost}
          effectiveOpacity={effectiveOpacity}
          isActive={isActive}
          activeStep={activeStep}
        />
      );
    }

    // Blue full-size SD Memory Card with notched corner & gold write-protect switch
    if (part.id === 'part_sd_card') {
      return (
        <group>
          <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
            <boxGeometry args={[sx, sy, sz]} />
            <meshStandardMaterial
              color="#2563eb"
              metalness={0.14}
              roughness={0.34}
              transparent={isGhost}
              opacity={effectiveOpacity}
            />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
          {/* Metallic silver label recess on top of SD card */}
          <mesh position={[-0.15, sy * 0.52, 0]}>
            <boxGeometry args={[sx * 0.62, 0.02, sz * 0.78]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.45} metalness={0.2} />
          </mesh>
          {/* Write-protect side slider tab */}
          <mesh position={[0.1, 0, -sz * 0.51]}>
            <boxGeometry args={[0.38, sy * 0.72, 0.08]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.5} />
          </mesh>
        </group>
      );
    }

    // Translucent Touch Digitizer glass + thin perimeter adhesive frame + curved amber Kapton flex tail
    if (part.kind === 'digitizer') {
      return (
        <group>
          <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
            <boxGeometry args={[sx, sy, sz]} />
            <meshStandardMaterial
              map={textures.digitizerDiffuse}
              color="#dff0ff"
              metalness={0.14}
              roughness={0.08}
              transparent
              opacity={isGhost ? 0.06 : 0.64}
              depthWrite={false}
            />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
          <group position={[sx * 0.34, -0.02, sz * 0.5 + 0.45]}>
            <mesh rotation={[0.18, 0, 0]}>
              <boxGeometry args={[0.56, 0.032, 0.95]} />
              <meshStandardMaterial
                map={textures.kaptonDiffuse}
                bumpMap={textures.kaptonBump}
                bumpScale={0.008}
                color="#e59a28"
                metalness={0.32}
                roughness={0.28}
                transparent
                opacity={isGhost ? 0.06 : 0.92}
              />
            </mesh>
            <mesh position={[0, -0.08, 0.44]} rotation={[0.18, 0, 0]}>
              <boxGeometry args={[0.5, 0.036, 0.16]} />
              <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.2} />
            </mesh>
          </group>
        </group>
      );
    }

    // LCD Rear Insulation Film (now rendered cleanly integrated into PartHardwareDetails on part_lower_lcd;
    // keep thin translucent overlay ONLY when active or inspected so there is never an orange flat slab!)
    if (part.id === 'part_lcd_insulation') {
      return (
        <mesh>
          <boxGeometry args={[sx, sy * 0.6, sz]} />
          <meshStandardMaterial
            map={textures.lcdBackplateDiffuse}
            bumpMap={textures.lcdBackplateBump}
            bumpScale={0.01}
            metalness={0.38}
            roughness={0.36}
            transparent
            opacity={isGhost ? 0.06 : 0.94}
          />
          {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
        </mesh>
      );
    }

    // Step 7 Black Corner Pieces — distinct beveled L-shaped corner bumpers with screw post boss + crisp highlight
    if (part.id === 'part_corner_left' || part.id === 'part_corner_right') {
      const signX = part.id === 'part_corner_left' ? -1 : 1;
      const edgeCol = outlineColor ?? (isActive ? '#38bdf8' : '#64748b');
      return (
        <group>
          {/* Main L-shaped corner block base */}
          <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
            <boxGeometry args={[sx, sy * 0.72, sz]} />
            <meshStandardMaterial
              color="#293245"
              metalness={0.16}
              roughness={0.54}
              transparent={isGhost}
              opacity={effectiveOpacity}
            />
            {!isGhost && <Edges threshold={15} color={edgeCol} />}
          </mesh>
          {/* Outer curved lip arm along corner edge */}
          <mesh position={[signX * sx * 0.28, sy * 0.22, sz * 0.26]} castShadow={!isGhost}>
            <boxGeometry args={[sx * 0.56, sy * 0.52, sz * 0.54]} />
            <meshStandardMaterial
              color="#344057"
              metalness={0.2}
              roughness={0.48}
              transparent={isGhost}
              opacity={effectiveOpacity}
            />
            {!isGhost && <Edges threshold={15} color={edgeCol} />}
          </mesh>
          {/* Raised circular screw-post boss in the center (matches iFixit step_16.jpg!) */}
          <mesh position={[-signX * 0.08, sy * 0.34, -0.05]}>
            <cylinderGeometry args={[0.25, 0.29, sy * 0.54, 18]} />
            <meshStandardMaterial
              color="#475569"
              metalness={0.24}
              roughness={0.45}
              transparent={isGhost}
              opacity={effectiveOpacity}
            />
          </mesh>
          <mesh position={[-signX * 0.08, sy * 0.62, -0.05]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.13, 14]} />
            <meshStandardMaterial color="#090d14" roughness={0.9} />
          </mesh>
        </group>
      );
    }

    // Outer Metallic Blue Upper Lid Shell Cover with Dual 3D Outer Camera Lenses (matches iFixit #25070 Step 25!)
    if (part.id === 'part_upper_cover') {
      return (
        <group>
          <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
            <boxGeometry args={[sx, sy, sz]} />
            <meshStandardMaterial
              color="#1d4ed8"
              metalness={0.42}
              roughness={0.28}
              transparent={isGhost}
              opacity={effectiveOpacity}
            />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
          {/* Subtle top hinge shoulder trim bar */}
          <mesh position={[0, sy * 0.15, -sz * 0.48]}>
            <boxGeometry args={[sx * 0.96, sy * 0.9, 0.45]} />
            <meshStandardMaterial color="#172033" roughness={0.5} metalness={0.2} />
          </mesh>
          {/* Dual outer stereoscopic 3D camera lenses near bottom edge (just like iFixit #25070 photo!) */}
          {[-2.4, 2.4].map((lx, i) => (
            <group key={i} position={[lx, sy * 0.52, sz * 0.34]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.22, 0.34, 20]} />
                <meshStandardMaterial color="#0f172a" roughness={0.35} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
                <circleGeometry args={[0.22, 18]} />
                <meshStandardMaterial color="#060911" metalness={0.65} roughness={0.12} />
              </mesh>
            </group>
          ))}
        </group>
      );
    }

    // Authentic White-Housing Circle Pad Assembly (matching iFixit step_09.jpg!)
    if (part.id === 'part_circle_pad') {
      return (
        <group>
          {/* White low-profile mechanical square housing */}
          <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
            <boxGeometry args={[sx * 0.92, sy * 0.58, sz * 0.92]} />
            <meshStandardMaterial
              color="#e6ecf2"
              metalness={0.15}
              roughness={0.38}
              transparent={isGhost}
              opacity={effectiveOpacity}
            />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
          {/* Diagonal screw mounting ears */}
          <mesh position={[-sx * 0.42, -0.02, -sz * 0.42]}>
            <cylinderGeometry args={[0.26, 0.26, sy * 0.45, 16]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.55} roughness={0.35} transparent={isGhost} opacity={effectiveOpacity} />
          </mesh>
          <mesh position={[sx * 0.42, -0.02, sz * 0.42]}>
            <cylinderGeometry args={[0.26, 0.26, sy * 0.45, 16]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.55} roughness={0.35} transparent={isGhost} opacity={effectiveOpacity} />
          </mesh>
          {/* Brushed center hub ring */}
          <mesh position={[0, sy * 0.3, 0]}>
            <cylinderGeometry args={[sx * 0.24, sx * 0.26, 0.05, 20]} />
            <meshStandardMaterial color="#cfd7e2" metalness={0.62} roughness={0.3} transparent={isGhost} opacity={effectiveOpacity} />
          </mesh>
          {/* Matte-grey rubber thumb disc recessed underneath */}
          <mesh position={[0, -sy * 0.34, 0]}>
            <cylinderGeometry args={[sx * 0.42, sx * 0.44, 0.14, 28]} />
            <meshStandardMaterial
              map={textures.rubberDiscDiffuse}
              bumpMap={textures.rubberDiscBump}
              bumpScale={0.015}
              color="#858e9c"
              roughness={0.78}
              metalness={0.04}
              transparent={isGhost}
              opacity={effectiveOpacity}
            />
          </mesh>
          {/* Curved amber flex ribbon tail exiting LEFT (-X) into motherboard ZIF */}
          <mesh position={[-sx * 0.62, -0.04, -0.25]}>
            <boxGeometry args={[0.78, 0.032, 0.42]} />
            <meshStandardMaterial
              map={textures.kaptonDiffuse}
              color="#d4841c"
              metalness={0.3}
              roughness={0.3}
              transparent={isGhost}
              opacity={isGhost ? 0.06 : 0.94}
            />
          </mesh>
        </group>
      );
    }

    // IR Sensor Daughterboard with small black transceiver IC + silver lens bezel
    if (part.id === 'part_ir_board') {
      return (
        <group>
          <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
            <boxGeometry args={[sx, sy * 0.72, sz]} />
            <meshStandardMaterial color="#146e42" metalness={0.18} roughness={0.36} transparent={isGhost} opacity={effectiveOpacity} />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
          {/* Center IR controller IC */}
          <mesh position={[0, sy * 0.45, 0.05]}>
            <boxGeometry args={[0.45, 0.1, 0.45]} />
            <meshStandardMaterial color="#161b24" roughness={0.44} />
          </mesh>
          {/* Dual dark-ruby optical domes facing top edge (-Z) */}
          {[-0.24, 0.24].map((x, i) => (
            <mesh key={i} position={[x, 0.04, -sz * 0.46]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.14, 0.16, 0.2, 16]} />
              <meshStandardMaterial color="#2a0a12" metalness={0.25} roughness={0.12} transparent={isGhost} opacity={effectiveOpacity} />
            </mesh>
          ))}
        </group>
      );
    }

    // Wi-Fi Module with green PCB top, silver RF shield, gold U.FL coax socket & right-edge board-to-board connector
    if (part.id === 'part_wifi_board') {
      return (
        <group>
          <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
            <boxGeometry args={[sx, sy * 0.55, sz]} />
            <meshStandardMaterial color="#187848" metalness={0.18} roughness={0.36} transparent={isGhost} opacity={effectiveOpacity} />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
          {/* Silver RF shield can */}
          <mesh position={[-0.08, sy * 0.4, 0]} castShadow={!isGhost}>
            <boxGeometry args={[sx * 0.64, sy * 0.56, sz * 0.74]} />
            <meshStandardMaterial
              color="#c8d2dc"
              metalness={0.86}
              roughness={0.24}
              bumpMap={textures.metalBrushedBump}
              bumpScale={0.006}
              transparent={isGhost}
              opacity={effectiveOpacity}
            />
          </mesh>
          {/* Right-side black board-to-board socket bar */}
          <mesh position={[sx * 0.42, -sy * 0.18, 0]}>
            <boxGeometry args={[0.24, 0.14, sz * 0.76]} />
            <meshStandardMaterial color="#181c24" roughness={0.5} />
          </mesh>
          {/* Gold U.FL coax terminal */}
          <mesh position={[-sx * 0.4, sy * 0.35, -sz * 0.32]}>
            <cylinderGeometry args={[0.1, 0.1, 0.09, 12]} />
            <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>
      );
    }

    // Volume Slider Board with metallic track & knob
    if (part.id === 'part_volume_board') {
      return (
        <group>
          <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
            <boxGeometry args={[sx, sy * 0.6, sz]} />
            <meshStandardMaterial color="#146e42" metalness={0.18} roughness={0.4} transparent={isGhost} opacity={effectiveOpacity} />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
          <mesh position={[0, sy * 0.45, 0]}>
            <boxGeometry args={[sx * 0.55, sy * 0.5, sz * 0.76]} />
            <meshStandardMaterial color="#b4becb" metalness={0.8} roughness={0.3} transparent={isGhost} opacity={effectiveOpacity} />
          </mesh>
          <mesh position={[sx * 0.44, sy * 0.45, -0.25]}>
            <boxGeometry args={[0.24, 0.18, 0.42]} />
            <meshStandardMaterial color="#272e3b" roughness={0.55} />
          </mesh>
        </group>
      );
    }

    // L/R Shoulder Button + Spring + Tactile Switch Bracket (for Shoulder Buttons Guide)
    if (part.id === 'part_l_bumper_assy' || part.id === 'part_r_bumper_assy') {
      return (
        <group>
          <mesh castShadow={!isGhost}>
            <boxGeometry args={[sx, sy * 0.65, sz * 0.65]} />
            <meshStandardMaterial color="#343f54" metalness={0.28} roughness={0.4} transparent={isGhost} opacity={effectiveOpacity} />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
          {/* Steel torsion spring coil */}
          <mesh position={[0, 0.05, sz * 0.34]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.14, 0.14, 0.52, 14]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.22} />
          </mesh>
          {/* Amber tactile micro-switch flex */}
          <mesh position={[0, -0.06, sz * 0.45]}>
            <boxGeometry args={[0.68, 0.04, 0.55]} />
            <meshStandardMaterial map={textures.kaptonDiffuse} color="#df8d22" metalness={0.32} roughness={0.3} />
          </mesh>
        </group>
      );
    }

    // Open internal Upper-Lid Cavity Tray (Upper LCD Guide Steps 12–14)
    if (part.id === 'part_upper_lid' && activeStep.isolatedBenchView) {
      return (
        <group>
          {/* Recessed inner bezel floor */}
          <mesh position={[0, -0.18, 0]} receiveShadow>
            <boxGeometry args={[15.4, 0.16, 9.1]} />
            <meshStandardMaterial color="#181e2a" metalness={0.18} roughness={0.56} transparent={isGhost} opacity={effectiveOpacity} />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
          {/* Perimeter cavity walls (top, bottom, left, right) */}
          <mesh position={[0, 0.12, -4.45]} castShadow>
            <boxGeometry args={[15.4, 0.56, 0.34]} />
            <meshStandardMaterial color="#232b3b" metalness={0.22} roughness={0.46} />
          </mesh>
          <mesh position={[0, 0.12, 4.45]} castShadow>
            <boxGeometry args={[15.4, 0.56, 0.34]} />
            <meshStandardMaterial color="#232b3b" metalness={0.22} roughness={0.46} />
          </mesh>
          <mesh position={[-7.55, 0.12, 0]} castShadow>
            <boxGeometry args={[0.34, 0.56, 9.1]} />
            <meshStandardMaterial color="#232b3b" metalness={0.22} roughness={0.46} />
          </mesh>
          <mesh position={[7.55, 0.12, 0]} castShadow>
            <boxGeometry args={[0.34, 0.56, 9.1]} />
            <meshStandardMaterial color="#232b3b" metalness={0.22} roughness={0.46} />
          </mesh>
          {/* Moulded internal LCD framing ribs */}
          {[-5.75, 5.75].map((x, i) => (
            <mesh key={i} position={[x, 0.02, 0.25]}>
              <boxGeometry args={[0.16, 0.24, 6.9]} />
              <meshStandardMaterial color="#121722" roughness={0.74} />
            </mesh>
          ))}
          {/* Prominent Left & Right Hinge Barrels along -Z (with metallic right clutch barrel for coiled ribbon!) */}
          <mesh position={[-5.1, 0.05, -4.68]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.56, 0.56, 3.2, 20]} />
            <meshStandardMaterial color="#202736" metalness={0.26} roughness={0.44} />
          </mesh>
          <group position={[5.15, 0.05, -4.68]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.58, 0.58, 3.3, 20]} />
              <meshStandardMaterial color="#252e40" metalness={0.3} roughness={0.4} />
            </mesh>
            {/* Metallic silver right hinge clutch ring & ribbon pass-through slot */}
            <mesh position={[-0.75, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.61, 0.61, 0.42, 20]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.22} />
            </mesh>
            <mesh position={[0.25, 0.34, 0.34]}>
              <boxGeometry args={[1.15, 0.24, 0.42]} />
              <meshStandardMaterial color="#0b0f16" roughness={0.9} />
            </mesh>
          </group>
        </group>
      );
    }

    // Upper 3D LCD Panel with rear brushed-steel frame, white backlight diffuser cutout, & coiled hinge ribbon
    if (part.id === 'part_upper_lcd') {
      return (
        <group>
          {/* Brushed steel upper 3D LCD outer frame */}
          <mesh castShadow={!isGhost}>
            <boxGeometry args={[sx, sy, sz]} />
            <meshStandardMaterial
              color="#c4cdd9"
              metalness={0.82}
              roughness={0.26}
              bumpMap={textures.metalBrushedBump}
              bumpScale={0.008}
              transparent={isGhost}
              opacity={effectiveOpacity}
            />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
          {/* Rear Backlight Diffuser Cutout Window + Gold Kapton Backlight Flex Strip */}
          <mesh position={[-0.35, sy * 0.51, 0.15]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[sx - 1.6, sz - 1.4]} />
            <meshStandardMaterial color="#e6ecf5" metalness={0.14} roughness={0.38} />
          </mesh>
          {/* Recessed dark backlight bezel cutout & white LED edge strip */}
          <mesh position={[-0.35, sy * 0.525, -sz * 0.34]}>
            <boxGeometry args={[sx - 2.0, 0.03, 0.48]} />
            <meshStandardMaterial color="#f8fafc" emissive="#93c5fd" emissiveIntensity={0.22} roughness={0.3} />
          </mesh>
          <mesh position={[sx * 0.38, sy * 0.525, 0.2]}>
            <boxGeometry args={[0.95, 0.03, sz - 1.6]} />
            <meshStandardMaterial map={textures.kaptonDiffuse} color="#df8e22" metalness={0.32} roughness={0.28} />
          </mesh>
          {/* Glossy front 3D parallax glass visible on underside */}
          <mesh position={[0, -sy * 0.51, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[sx - 0.55, sz - 0.55]} />
            <meshStandardMaterial map={textures.lcdGlassDiffuse} roughness={0.08} metalness={0.2} />
          </mesh>
          {/* Rolled Coiled Amber Kapton Ribbon exiting top-right and threading through the right hinge barrel! */}
          <group position={[sx * 0.46, 0.06, -sz * 0.52]}>
            {/* Flat transition leg */}
            <mesh position={[0, 0.08, -0.58]} rotation={[-0.14, 0, 0]}>
              <boxGeometry args={[1.15, 0.035, 1.35]} />
              <meshStandardMaterial map={textures.kaptonDiffuse} color="#e59320" metalness={0.34} roughness={0.26} />
            </mesh>
            {/* Tightly rolled amber ribbon cylinder inside the right hinge barrel */}
            <mesh position={[0.05, -0.02, -1.42]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.34, 0.34, 1.55, 22, 1, true]} />
              <meshStandardMaterial
                map={textures.kaptonDiffuse}
                color="#f59e0b"
                metalness={0.36}
                roughness={0.24}
                side={THREE.DoubleSide}
              />
            </mesh>
            {/* Inner spiral core visual */}
            <mesh position={[0.05, -0.02, -1.42]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.24, 0.24, 1.62, 18, 1, true]} />
              <meshStandardMaterial color="#b45309" metalness={0.3} roughness={0.32} side={THREE.DoubleSide} />
            </mesh>
          </group>
        </group>
      );
    }

    // Distinct Stereo Speakers (L/R), Right 3D Depth Slider PCB + Knob, & Arched Amber Flex (Steps 12–13)
    if (part.id === 'part_speakers_flex') {
      return (
        <group>
          {/* Left & Right Stereo Speaker Acoustic Enclosures with perforated speaker cones */}
          {[-6.45, 6.45].map((x, i) => (
            <group key={i} position={[x, 0.02, -0.1]}>
              <mesh castShadow={!isGhost}>
                <boxGeometry args={[1.65, 0.34, 2.55]} />
                <meshStandardMaterial color="#1b2230" metalness={0.25} roughness={0.48} transparent={isGhost} opacity={effectiveOpacity} />
                {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
              </mesh>
              {/* Metallic circular speaker driver basket & copper magnet ring */}
              <mesh position={[0, 0.18, 0.1]}>
                <cylinderGeometry args={[0.62, 0.66, 0.06, 20]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.24} />
              </mesh>
              <mesh position={[0, 0.215, 0.1]}>
                <cylinderGeometry args={[0.36, 0.36, 0.04, 18]} />
                <meshStandardMaterial color="#b45309" metalness={0.75} roughness={0.28} />
              </mesh>
            </group>
          ))}
          {/* Right-side 3D Depth Slider Potentiometer PCB + Physical Slider Knob */}
          <group position={[6.55, 0.06, 2.25]}>
            <mesh castShadow={!isGhost}>
              <boxGeometry args={[0.72, 0.14, 2.15]} />
              <meshStandardMaterial color="#146e42" metalness={0.18} roughness={0.38} transparent={isGhost} opacity={effectiveOpacity} />
              {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
            </mesh>
            <mesh position={[0, 0.1, 0]}>
              <boxGeometry args={[0.42, 0.12, 1.65]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.84} roughness={0.25} />
            </mesh>
            <mesh position={[0.32, 0.12, -0.25]}>
              <boxGeometry args={[0.32, 0.18, 0.44]} />
              <meshStandardMaterial color="#38bdf8" roughness={0.38} metalness={0.2} />
            </mesh>
          </group>
          {/* Arched Amber Kapton Ribbon joining Left Speaker -> Top Rail -> Right Speaker & 3D Slider */}
          <mesh position={[0, 0.1, -2.1]}>
            <boxGeometry args={[12.8, 0.04, 0.56]} />
            <meshStandardMaterial map={textures.kaptonDiffuse} color="#e59320" metalness={0.34} roughness={0.26} />
          </mesh>
          <mesh position={[-6.45, 0.08, -1.35]}>
            <boxGeometry args={[0.58, 0.04, 1.55]} />
            <meshStandardMaterial map={textures.kaptonDiffuse} color="#e59320" metalness={0.34} roughness={0.26} />
          </mesh>
          <mesh position={[6.45, 0.08, -1.35]}>
            <boxGeometry args={[0.58, 0.04, 1.55]} />
            <meshStandardMaterial map={textures.kaptonDiffuse} color="#e59320" metalness={0.34} roughness={0.26} />
          </mesh>
          {/* Tail routing from right speaker into right hinge barrel */}
          <mesh position={[5.6, 0.06, -3.25]} rotation={[0, -0.22, 0]}>
            <boxGeometry args={[0.68, 0.04, 2.1]} />
            <meshStandardMaterial map={textures.kaptonDiffuse} color="#df8e22" metalness={0.34} roughness={0.26} />
          </mesh>
        </group>
      );
    }

    // Distinct Top-Center Camera PCB (Dual Stereoscopic Outer + Inner Selfie Lens) + Kapton Flex
    if (part.id === 'part_camera_flex') {
      return (
        <group>
          {/* Green/dark Camera Bar PCB */}
          <mesh castShadow={!isGhost}>
            <boxGeometry args={[sx, 0.14, 0.92]} />
            <meshStandardMaterial color="#155e3d" metalness={0.22} roughness={0.36} transparent={isGhost} opacity={effectiveOpacity} />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
          {/* Dual outer stereoscopic 3D camera modules + center inner camera module */}
          {[-2.05, 0, 2.05].map((x, i) => (
            <group key={i} position={[x, 0.14, 0]}>
              <mesh castShadow={!isGhost}>
                <boxGeometry args={[0.78, 0.24, 0.78]} />
                <meshStandardMaterial color="#181e2a" metalness={0.35} roughness={0.36} />
              </mesh>
              <mesh position={[0, 0.13, 0]}>
                <cylinderGeometry args={[0.26, 0.28, 0.08, 18]} />
                <meshStandardMaterial color="#090d16" metalness={0.7} roughness={0.1} />
              </mesh>
              <mesh position={[0, 0.175, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.13, 16]} />
                <meshStandardMaterial color="#1d4ed8" metalness={0.85} roughness={0.08} />
              </mesh>
            </group>
          ))}
          {/* Camera Flex Cable looping cleanly rightward toward the right hinge barrel */}
          <mesh position={[3.85, 0.04, -0.32]} rotation={[0, -0.18, 0]}>
            <boxGeometry args={[2.55, 0.035, 0.44]} />
            <meshStandardMaterial map={textures.kaptonDiffuse} color="#df8e22" metalness={0.34} roughness={0.26} />
          </mesh>
        </group>
      );
    }

    if (part.id === 'part_upper_bezel_pads') {
      const corners: [number, number][] = [
        [-6.4, -3.55],
        [6.4, -3.55],
        [-6.4, 3.55],
        [6.4, 3.55],
      ];
      return (
        <group>
          {corners.map(([cx, cz], i) => (
            <mesh key={i} position={[cx, 0, cz]}>
              <boxGeometry args={[0.58, 0.14, 0.58]} />
              <meshStandardMaterial color="#181c24" roughness={0.92} />
              {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
            </mesh>
          ))}
        </group>
      );
    }

    // ZIF Connector + Translucent Amber Kapton Flex Cable oriented to exact physical entry direction!
    if (part.kind === 'zif') {
      const isBlackLatch = part.latchSide === 'black-side';
      const bodyColor = isBlackLatch ? '#e8eef5' : '#f1f5f9';
      const latchColor = isBlackLatch ? '#141820' : '#f8fafc';
      // Rotate local ZIF so ribbon enters from true physical direction ('bottom' = default +Z)
      const dirRotY =
        part.ribbonEntryDir === 'top'
          ? Math.PI
          : part.ribbonEntryDir === 'right'
            ? Math.PI / 2
            : part.ribbonEntryDir === 'left'
              ? -Math.PI / 2
              : 0;

      return (
        <group rotation={[0, dirRotY, 0]}>
          {/* Translucent amber/copper Kapton flex ribbon extending outward in +Z (entry side) */}
          <mesh position={[0, 0.01, sz * 0.28]} castShadow={!isGhost}>
            <boxGeometry args={[sx * 0.88, sy * 0.42, sz * 0.92]} />
            <meshStandardMaterial
              map={textures.kaptonDiffuse}
              bumpMap={textures.kaptonBump}
              bumpScale={0.006}
              color="#df8d22"
              metalness={0.34}
              roughness={0.26}
              transparent
              opacity={isGhost ? 0.06 : 0.94}
            />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
          {/* Distinct black stripe on the black-stripe wide ribbon (P9) */}
          {isBlackLatch && (
            <mesh position={[0, sy * 0.28, sz * 0.42]}>
              <boxGeometry args={[sx * 0.84, 0.018, sz * 0.22]} />
              <meshStandardMaterial color="#0d1117" roughness={0.62} />
            </mesh>
          )}
          {/* Realistic 3D ZIF connector housing body */}
          <mesh position={[0, sy * 0.65, -sz * 0.22]} castShadow={!isGhost}>
            <boxGeometry args={[sx * 1.04, sy * 1.3, sz * 0.44]} />
            <meshStandardMaterial
              color={bodyColor}
              roughness={0.34}
              metalness={0.08}
              transparent={isGhost}
              opacity={effectiveOpacity}
            />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
          {/* Metallic micro-pin row along rear solder edge of ZIF housing */}
          <mesh position={[0, sy * 0.2, -sz * 0.46]}>
            <boxGeometry args={[sx * 0.92, sy * 0.32, 0.08]} />
            <meshStandardMaterial color="#d8e0ea" metalness={0.92} roughness={0.2} />
          </mesh>
          {/* Contrasting animated flip-up ZIF latch bail (WHITE vs BLACK clearly visible!) */}
          <mesh ref={latchRef} position={[0, sy * 1.32, -sz * 0.32]}>
            <boxGeometry args={[sx * 0.96, sy * 0.68, sz * 0.3]} />
            <meshStandardMaterial
              color={latchColor}
              roughness={0.3}
              metalness={0.12}
              emissive={isActive ? '#38bdf8' : '#000000'}
              emissiveIntensity={isActive ? 0.26 : 0}
            />
          </mesh>
        </group>
      );
    }

    // L/R Shoulder Press-Fit Socket Connectors on the motherboard
    if (part.kind === 'ribbon') {
      return (
        <group>
          <mesh castShadow={!isGhost}>
            <boxGeometry args={[sx, sy * 0.65, sz]} />
            <meshStandardMaterial
              map={textures.kaptonDiffuse}
              bumpMap={textures.kaptonBump}
              bumpScale={0.006}
              color="#df8d22"
              metalness={0.34}
              roughness={0.28}
              transparent
              opacity={isGhost ? 0.06 : 0.94}
            />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
          <mesh position={[0, sy * 1.0, 0]}>
            <boxGeometry args={[sx * 0.54, sy * 1.5, sz * 0.62]} />
            <meshStandardMaterial color="#1e2430" roughness={0.42} metalness={0.15} />
          </mesh>
        </group>
      );
    }

    // Default procedural part (rubber bumpers, charging port, power/ABXY pads, imported guide parts)
    return (
      <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
        <boxGeometry args={[sx, sy, sz]} />
        <meshStandardMaterial
          color={part.color}
          metalness={isGhost ? 0.05 : part.metalness ?? 0.2}
          roughness={isGhost ? 0.85 : part.roughness ?? 0.55}
          transparent={isGhost || effectiveOpacity < 0.99}
          opacity={effectiveOpacity}
          depthWrite={!(isGhost || effectiveOpacity < 0.9)}
        />
        {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
      </mesh>
    );
  };

  // Show compact numbered 3D anchor pin for active-step focus parts (or selected part) — ZERO text overlap!
  const showAnchorPin =
    showLabels &&
    !isRemoved &&
    (isSelected || (isActive && typeof pinNumber === 'number'));

  const pinOffset = useMemo(
    () => computeRadialPinOffset(part, pinNumber ?? 1),
    [part, pinNumber]
  );

  const latchLocalized = translateLatchSide(part.latchSide, locale);
  const arrowDir: Vec3 = hasSlide && animCfg.slideVector ? animCfg.slideVector : [0, 1, 0];
  const showActionArrow =
    shouldAnimateAction &&
    !isRemoved &&
    (part.kind === 'shell' ||
      part.kind === 'battery' ||
      part.kind === 'digitizer' ||
      part.kind === 'lcd' ||
      part.kind === 'pcb' ||
      part.kind === 'bracket' ||
      part.id === 'part_circle_pad' ||
      part.id === 'part_sd_card' ||
      part.id === 'part_ir_board' ||
      part.id === 'part_wifi_board' ||
      part.id === 'part_volume_board' ||
      part.id === 'part_l_bumper_assy' ||
      part.id === 'part_r_bumper_assy' ||
      part.id === 'part_speakers_flex' ||
      part.id === 'part_camera_flex');

  const arrowPos: Vec3 = hasSlide && animCfg.slideVector
    ? [
        Math.sign(animCfg.slideVector[0]) * (part.size[0] * 0.55 + 0.45),
        part.size[1] * 0.45,
        Math.sign(animCfg.slideVector[2]) * (part.size[2] * 0.55 + 0.45),
      ]
    : [0, part.size[1] * 0.5 + 0.65, 0];

  const inner = (
    <group
      ref={outerRef}
      position={[baseTarget.x, baseTarget.y, baseTarget.z]}
      rotation={part.rotation ? (part.rotation as [number, number, number]) : [0, 0, 0]}
      onClick={handleClick}
      onPointerOver={(e) => {
        if (isRemoved) return;
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Nested hinge pivot group: rotates cleanly around pivotLocal without shifting the hinge axis */}
      <group ref={pivotRef} position={pivotLocal}>
        <group position={[-pivotLocal[0], -pivotLocal[1], -pivotLocal[2]]}>
          {part.meshUrl && !glbFailed && !(part.id === 'part_upper_lid' && activeStep.isolatedBenchView) ? (
            <Suspense fallback={renderProcedural()}>
              <SchematicGlbMesh
                url={part.meshUrl}
                partId={part.id}
                partKind={part.kind}
                scale={part.meshScale ?? 100}
                color={part.color}
                outlineColor={outlineColor}
                isGhost={isGhost}
                opacity={effectiveOpacity}
                metalness={part.metalness ?? 0.22}
                roughness={part.roughness ?? 0.48}
                textures={textures}
                onFallback={() => setGlbFailed(true)}
              />
            </Suspense>
          ) : (
            renderProcedural()
          )}

          <PartHardwareDetails
            part={part}
            textures={textures}
            isGhost={isGhost}
            opacity={effectiveOpacity}
            isolatedBenchView={activeStep.isolatedBenchView}
          />

          {/* Crisp directional lift / pry / slide arrow cue on active parts */}
          {showActionArrow && (
            <DirectionArrowCue
              position={arrowPos}
              direction={arrowDir}
              color={reassemblyMode ? '#22c55e' : '#38bdf8'}
              invert={reassemblyMode}
              scale={part.kind === 'shell' || part.kind === 'pcb' ? 1.05 : 0.78}
            />
          )}

          {/* Clean Numbered 3D Anchor Pin (`1`, `2`, `3`...) with thin radially fanned leader line & hover-expand pill */}
          {showAnchorPin && (
            <group position={[0, part.size[1] * 0.35, 0]}>
              <PinLeaderStem to={pinOffset} color={isSelected ? '#fbbf24' : '#38bdf8'} />
              <Html position={pinOffset} center zIndexRange={[20, 0]}>
                <div
                  className={`viewport-pin-wrap ${isSelected ? 'selected' : ''} ${pinHovered || isSelected ? 'expanded' : ''}`}
                  onMouseEnter={() => setPinHovered(true)}
                  onMouseLeave={() => setPinHovered(false)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect();
                  }}
                >
                  <span className="viewport-pin-badge">
                    {pinNumber ?? '•'}
                  </span>
                  {(pinHovered || isSelected) && (
                    <span className="viewport-pin-tooltip">
                      {part.name}
                      {latchLocalized ? ` (${latchLocalized})` : ''}
                    </span>
                  )}
                </div>
              </Html>
            </group>
          )}
        </group>
      </group>
    </group>
  );

  if (editMode && isSelected && outerRef.current && !isRemoved) {
    return (
      <>
        {inner}
        <TransformControls
          object={outerRef.current}
          mode="translate"
          size={0.65}
          onMouseDown={() => {
            if (controlsRef.current) controlsRef.current.enabled = false;
          }}
          onMouseUp={() => {
            if (controlsRef.current) controlsRef.current.enabled = true;
            if (outerRef.current) {
              const p = outerRef.current.position;
              onMove([
                Number((p.x - part.explodedOffset[0] * explosion).toFixed(2)),
                Number((p.y - part.explodedOffset[1] * explosion).toFixed(2)),
                Number((p.z - part.explodedOffset[2] * explosion).toFixed(2)),
              ]);
            }
          }}
        />
      </>
    );
  }

  return inner;
};

// Realistic metallic JIS #00 screw with compact non-overlapping numbered pin
const ScrewNode: React.FC<{
  screw: RepairScrew;
  screwPin?: number;
  lifecycle: LifecycleState;
  explosion: number;
  isSelected: boolean;
  status: ScrewStatus;
  showRemovedGhost: boolean;
  showLabels: boolean;
  reassemblyMode: boolean;
  onSelect: () => void;
}> = ({
  screw,
  screwPin,
  lifecycle,
  explosion,
  isSelected,
  status,
  showRemovedGhost,
  showLabels,
  reassemblyMode,
  onSelect,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const spinRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const isRemoved = lifecycle === 'removed';
  const isActive = lifecycle === 'active';
  const shankLen = Math.max(0.24, Math.min(0.82, screw.lengthMm * 0.1));
  const isBlackOxide = screw.lengthMm >= 6.0;

  const basePos = useMemo(
    () =>
      new THREE.Vector3(
        screw.position[0] + screw.explodedOffset[0] * explosion,
        screw.position[1] + screw.explodedOffset[1] * explosion,
        screw.position[2] + screw.explodedOffset[2] * explosion
      ),
    [screw.position, screw.explodedOffset, explosion]
  );

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const hideCompletely = isRemoved && !showRemovedGhost;
    groupRef.current.visible = !hideCompletely;
    if (hideCompletely) return;

    const lift = screw.liftVector ?? [0, 0.9, 0];
    const target = basePos.clone();
    if (isRemoved) {
      target.y += 1.9;
    } else if (isActive) {
      const cycle = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 2.8);
      const liftFactor = reassemblyMode ? 0.12 + (1 - cycle) * 0.55 : 0.25 + cycle * 0.55;
      target.x += lift[0] * liftFactor;
      target.y += lift[1] * liftFactor;
      target.z += lift[2] * liftFactor;
    }
    groupRef.current.position.lerp(target, Math.min(1, delta * 8));

    if (spinRef.current) {
      if (isActive) {
        spinRef.current.rotation.y += delta * (reassemblyMode ? -2.8 : 2.8);
      } else {
        spinRef.current.rotation.y = 0;
      }
    }
  });

  if (isRemoved && !showRemovedGhost) return null;

  const ghost = isRemoved && showRemovedGhost;
  const headColor = status === 'reinstalled' ? '#86efac' : isBlackOxide ? '#3a4250' : '#d6dde6';
  const collarColor = status === 'reinstalled' ? '#22c55e' : screw.color;

  return (
    <group
      ref={groupRef}
      position={[basePos.x, basePos.y, basePos.z]}
      onClick={(e) => {
        if (ghost) return;
        e.stopPropagation();
        onSelect();
      }}
    >
      <group ref={spinRef}>
        <mesh position={[0, 0.09, 0]} castShadow={!ghost}>
          <cylinderGeometry args={[0.19, 0.21, 0.09, 18]} />
          <meshStandardMaterial
            color={headColor}
            metalness={0.86}
            roughness={0.24}
            transparent={ghost}
            opacity={ghost ? 0.06 : 1}
          />
        </mesh>

        {!ghost && (
          <group position={[0, 0.138, 0]}>
            <mesh>
              <boxGeometry args={[0.21, 0.014, 0.045]} />
              <meshStandardMaterial color="#0b0e14" roughness={0.9} />
            </mesh>
            <mesh>
              <boxGeometry args={[0.045, 0.014, 0.21]} />
              <meshStandardMaterial color="#0b0e14" roughness={0.9} />
            </mesh>
          </group>
        )}

        <mesh position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.23, 0.032, 8, 20]} />
          <meshStandardMaterial
            color={collarColor}
            emissive={isActive || isSelected ? collarColor : '#000000'}
            emissiveIntensity={isActive || isSelected ? 0.55 : 0}
            roughness={0.35}
            transparent={ghost}
            opacity={ghost ? 0.06 : 1}
          />
        </mesh>

        <mesh position={[0, -shankLen * 0.5 + 0.03, 0]}>
          <cylinderGeometry args={[0.082, 0.072, shankLen, 12]} />
          <meshStandardMaterial
            color={isBlackOxide ? '#4b5563' : '#cbd5e1'}
            metalness={0.88}
            roughness={0.28}
            transparent={ghost}
            opacity={ghost ? 0.06 : 0.96}
          />
        </mesh>
      </group>

      {isActive && !ghost && (
        <DirectionArrowCue
          position={[0, 0.36, 0]}
          color={reassemblyMode ? '#22c55e' : screw.color}
          invert={reassemblyMode}
          scale={0.48}
        />
      )}

      {/* Compact color-coded screw pin badge with hover-expand label (zero clutter on 10-screw Step 9!) */}
      {showLabels && !ghost && (isActive || isSelected) && (
        <Html position={[0, 0.72, 0]} center zIndexRange={[15, 0]}>
          <div
            className={`viewport-pin-wrap screw ${isSelected ? 'selected' : ''} ${hovered || isSelected ? 'expanded' : ''}`}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
            }}
          >
            <span className="viewport-pin-badge screw" style={{ borderColor: screw.color, color: screw.color }}>
              {screwPin ?? screw.label}
            </span>
            {(hovered || isSelected) && (
              <span className="viewport-pin-tooltip">
                {screw.label} · {screw.lengthMm}mm
              </span>
            )}
          </div>
        </Html>
      )}
    </group>
  );
};

// Compact Draggable 3D Hotspot Pin — rendered ONLY when active for the current step (or in Edit Mode)
const HotspotNode: React.FC<{
  hotspot: HotspotPin;
  isActiveStep: boolean;
  isSelected: boolean;
  showLabels: boolean;
  editMode: boolean;
  onSelect: () => void;
  onMove: (pos: Vec3) => void;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}> = ({ hotspot, isActiveStep, isSelected, showLabels, editMode, onSelect, onMove, controlsRef }) => {
  const ref = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const pinColor = hotspot.color ?? '#f59e0b';

  if (!isActiveStep && !editMode && !isSelected) return null;

  return (
    <>
      <group
        ref={ref}
        position={hotspot.position}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        <mesh>
          <sphereGeometry args={[isActiveStep || isSelected ? 0.17 : 0.13, 16, 16]} />
          <meshStandardMaterial
            color={pinColor}
            emissive={pinColor}
            emissiveIntensity={0.55}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[0, -0.25, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.42, 8]} />
          <meshStandardMaterial color={pinColor} opacity={0.75} transparent />
        </mesh>
        {showLabels && (isActiveStep || isSelected || editMode) && (
          <Html position={[0, 0.46, 0]} center zIndexRange={[18, 0]}>
            <div
              className={`viewport-pin-wrap hotspot ${isSelected ? 'selected' : ''} ${hovered || isSelected ? 'expanded' : ''}`}
              onMouseEnter={() => setHovered(true)}
              onMouseLeave={() => setHovered(false)}
              onClick={(e) => {
                e.stopPropagation();
                onSelect();
              }}
            >
              <span className="viewport-pin-badge hotspot" style={{ borderColor: pinColor, color: pinColor }}>
                !
              </span>
              {(hovered || isSelected) && (
                <span className="viewport-pin-tooltip">{hotspot.label}</span>
              )}
            </div>
          </Html>
        )}
      </group>
      {editMode && isSelected && ref.current && (
        <TransformControls
          object={ref.current}
          mode="translate"
          size={0.55}
          onMouseDown={() => {
            if (controlsRef.current) controlsRef.current.enabled = false;
          }}
          onMouseUp={() => {
            if (controlsRef.current) controlsRef.current.enabled = true;
            if (ref.current) {
              const p = ref.current.position;
              onMove([Number(p.x.toFixed(2)), Number(p.y.toFixed(2)), Number(p.z.toFixed(2))]);
            }
          }}
        />
      )}
    </>
  );
};

// Optional user-imported custom mesh (.glb / .gltf / .stl / .obj)
const ImportedCustomMesh: React.FC<{ config: CustomMeshConfig; xrayMode: boolean }> = ({
  config,
  xrayMode,
}) => {
  const [object, setObject] = useState<THREE.Object3D | null>(null);

  useEffect(() => {
    if (!config.objectUrl) return;
    let alive = true;
    const normalizeAndSet = (root: THREE.Object3D) => {
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const fitScale = 14 / maxDim;
      root.position.sub(center.multiplyScalar(fitScale));
      root.scale.multiplyScalar(fitScale);
      if (alive) setObject(root);
    };

    if (config.format === 'glb' || config.format === 'gltf') {
      new GLTFLoader().load(config.objectUrl, (gltf) => normalizeAndSet(gltf.scene));
    } else if (config.format === 'stl') {
      new STLLoader().load(config.objectUrl, (geom) => {
        geom.computeVertexNormals();
        const mesh = new THREE.Mesh(
          geom,
          new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.25, roughness: 0.45 })
        );
        normalizeAndSet(mesh);
      });
    } else if (config.format === 'obj') {
      new OBJLoader().load(config.objectUrl, (obj) => normalizeAndSet(obj));
    }
    return () => {
      alive = false;
    };
  }, [config.objectUrl, config.format]);

  useEffect(() => {
    if (!object) return;
    object.traverse((n) => {
      if ((n as THREE.Mesh).isMesh) {
        const m = (n as THREE.Mesh).material;
        if (m && 'wireframe' in m) {
          (m as THREE.MeshStandardMaterial).wireframe = xrayMode;
          (m as THREE.MeshStandardMaterial).transparent = xrayMode;
          (m as THREE.MeshStandardMaterial).opacity = xrayMode ? 0.35 : 1;
        }
      }
    });
  }, [object, xrayMode]);

  if (!object) return null;
  return (
    <primitive
      object={object}
      position={config.position}
      rotation={config.rotation}
      scale={[config.scale, config.scale, config.scale]}
    />
  );
};

/**
 * Animated Clamshell-Open presentation for Upper LCD Step 11 (`ul_step_11_bezel_screws`).
 * Smoothly swings the 3DS XL lid open from closed to ~108° so the FRONT inner display bezel,
 * 4.88" 3D widescreen lens, speaker grilles, 4 recessed corner rubber covers, and 4x 4.3 mm
 * screws face the camera directly.
 */
const UpperClamshellBezelStep11: React.FC<{
  screws: RepairScrew[];
  screwStates: Record<string, ScrewStatus>;
  screwPinNumbers: Record<string, number>;
  partPinNumbers: Record<string, number>;
  selected: SelectedObject | null;
  showLabels: boolean;
  reassemblyMode: boolean;
  textures: ProceduralTexturePack;
  onSelect: (sel: SelectedObject) => void;
}> = ({
  screws,
  screwStates,
  screwPinNumbers,
  partPinNumbers,
  selected,
  showLabels,
  reassemblyMode,
  textures,
  onSelect,
}) => {
  const hingeRef = useRef<THREE.Group>(null);
  const padsGroupRef = useRef<THREE.Group>(null);
  const screwRefs = useRef<(THREE.Group | null)[]>([]);
  const openProgressRef = useRef<number>(0);

  const corners: { id: string; x: number; z: number }[] = useMemo(
    () => [
      { id: 'scr_ul_1', x: -6.4, z: -3.55 },
      { id: 'scr_ul_2', x: 6.4, z: -3.55 },
      { id: 'scr_ul_3', x: -6.4, z: 3.55 },
      { id: 'scr_ul_4', x: 6.4, z: 3.55 },
    ],
    []
  );

  useFrame((state, delta) => {
    openProgressRef.current = THREE.MathUtils.lerp(openProgressRef.current, 1, Math.min(1, delta * 3.4));
    const wave = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 2.4);

    if (hingeRef.current) {
      // Hinge at rear edge z = -4.65; negative X rotation opens lid UPWARD so local -Y faces (+Z, +Y) camera!
      const startDeg = -28;
      const goalDeg = reassemblyMode ? -96 : -108;
      const breath = Math.sin(state.clock.elapsedTime * 1.6) * 1.8;
      const deg = THREE.MathUtils.lerp(startDeg, goalDeg, openProgressRef.current) + breath;
      hingeRef.current.rotation.x = THREE.MathUtils.degToRad(deg);
    }

    if (padsGroupRef.current) {
      // Pads peel outward along local -Y (straight toward the camera!)
      const padPull = reassemblyMode ? 0.12 + (1 - wave) * 0.45 : 0.35 + wave * 0.55;
      padsGroupRef.current.position.y = -0.34 - padPull;
    }

    screwRefs.current.forEach((grp) => {
      if (!grp) return;
      const pull = reassemblyMode ? 0.15 + (1 - wave) * 0.55 : 0.32 + wave * 0.65;
      grp.position.y = -0.36 - pull;
      grp.rotation.y += delta * (reassemblyMode ? -3.0 : 3.0);
    });
  });

  const bezelSelected = selected?.type === 'part' && selected.id === 'part_upper_bezel_pads';
  const lidSelected = selected?.type === 'part' && selected.id === 'part_upper_lid';

  return (
    <group position={[0, 0.02, 0]}>
      {/* Lower Base Chassis resting flat on the bench (face-up so clamshell opens naturally) */}
      <group position={[0, -0.02, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[15.6, 0.58, 9.3]} />
          <meshStandardMaterial color="#1f2633" metalness={0.2} roughness={0.48} />
        </mesh>
        {/* Lower touchscreen bezel window */}
        <mesh position={[0, 0.3, 0.25]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[8.6, 6.4]} />
          <meshStandardMaterial map={textures.lcdGlassDiffuse} roughness={0.1} metalness={0.2} />
        </mesh>
        {/* Left Circle Pad & D-Pad */}
        <mesh position={[-5.45, 0.32, -1.25]}>
          <cylinderGeometry args={[1.05, 1.08, 0.12, 24]} />
          <meshStandardMaterial color="#7a8494" roughness={0.74} />
        </mesh>
        <group position={[-5.45, 0.32, 1.55]}>
          <mesh>
            <boxGeometry args={[1.55, 0.12, 0.52]} />
            <meshStandardMaterial color="#2b3342" roughness={0.55} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.52, 0.12, 1.55]} />
            <meshStandardMaterial color="#2b3342" roughness={0.55} />
          </mesh>
        </group>
        {/* Right ABXY face buttons */}
        <group position={[5.45, 0.32, -0.35]}>
          {[
            [0, -0.82],
            [0, 0.82],
            [-0.82, 0],
            [0.82, 0],
          ].map(([bx, bz], i) => (
            <mesh key={i} position={[bx, 0, bz]}>
              <cylinderGeometry args={[0.35, 0.35, 0.12, 18]} />
              <meshStandardMaterial color="#2d3647" roughness={0.46} />
            </mesh>
          ))}
        </group>
        {/* Select / Home / Start bar */}
        <mesh position={[0, 0.31, 3.92]}>
          <boxGeometry args={[7.2, 0.08, 0.45]} />
          <meshStandardMaterial color="#333e52" roughness={0.52} />
        </mesh>
        {/* Hinge Barrel Knuckles along rear edge (-Z) */}
        <mesh position={[0, 0.25, -4.65]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.54, 0.54, 14.8, 22]} />
          <meshStandardMaterial color="#232b3b" metalness={0.28} roughness={0.42} />
        </mesh>
      </group>

      {/* Hinged Upper Clamshell Lid — local -Y faces directly toward the user's camera! */}
      <group ref={hingeRef} position={[0, 0.25, -4.65]}>
        <group position={[0, 0, 4.65]}>
          {/* Outer metallic blue lid back shell (facing +Y / away from camera) */}
          <mesh
            position={[0, 0.14, 0]}
            castShadow
            receiveShadow
            onClick={(e) => {
              e.stopPropagation();
              onSelect({ type: 'part', id: 'part_upper_lid' });
            }}
          >
            <boxGeometry args={[15.5, 0.36, 9.2]} />
            <meshStandardMaterial color="#1d4ed8" metalness={0.4} roughness={0.3} />
            {lidSelected && <Edges threshold={15} color="#fbbf24" />}
          </mesh>

          {/* Front Inner Display Bezel Plate (local -Y face, facing camera!) */}
          <mesh
            position={[0, -0.14, 0]}
            castShadow
            receiveShadow
            onClick={(e) => {
              e.stopPropagation();
              onSelect({ type: 'part', id: 'part_upper_lid' });
            }}
          >
            <boxGeometry args={[15.4, 0.26, 9.1]} />
            <meshStandardMaterial color="#141923" metalness={0.14} roughness={0.38} />
            <Edges threshold={15} color={lidSelected ? '#fbbf24' : '#38bdf8'} />
          </mesh>

          {/* Glossy Black 4.88" Upper 3D Widescreen Display Window on front inner bezel */}
          <mesh position={[0, -0.285, 0.15]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[11.2, 6.65]} />
            <meshStandardMaterial
              map={textures.lcdGlassDiffuse}
              color="#ffffff"
              metalness={0.28}
              roughness={0.07}
            />
          </mesh>
          {/* Thin glossy screen border frame */}
          <mesh position={[0, -0.278, 0.15]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[11.55, 7.0]} />
            <meshStandardMaterial color="#090d14" roughness={0.22} metalness={0.3} />
          </mesh>

          {/* Inner top-center selfie camera pinhole */}
          <mesh position={[0, -0.285, -3.72]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.2, 16]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.18} />
          </mesh>

          {/* Left & Right Perforated Stereo Speaker Grille Slits */}
          {[-6.55, 6.55].map((sx, sIdx) => (
            <group key={sIdx} position={[sx, -0.285, 0.15]}>
              {[-0.7, -0.35, 0, 0.35, 0.7].map((sz, i) => (
                <mesh key={i} position={[0, 0, sz]} rotation={[Math.PI / 2, 0, 0]}>
                  <circleGeometry args={[0.1, 10]} />
                  <meshStandardMaterial color="#090c12" roughness={0.9} />
                </mesh>
              ))}
            </group>
          ))}

          {/* Right-side 3D Depth Slider Slot */}
          <mesh position={[7.05, -0.285, -1.65]}>
            <boxGeometry args={[0.16, 0.04, 1.5]} />
            <meshStandardMaterial color="#38bdf8" roughness={0.4} />
          </mesh>

          {/* 4 Recessed Corner Screw Wells visible on front inner display bezel */}
          {corners.map((c) => (
            <group key={c.id} position={[c.x, -0.28, c.z]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.68, 0.68]} />
                <meshStandardMaterial color="#090c12" roughness={0.92} />
              </mesh>
              <mesh position={[0, -0.005, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.14, 0.25, 16]} />
                <meshStandardMaterial color="#14b8a6" emissive="#14b8a6" emissiveIntensity={0.35} />
              </mesh>
            </group>
          ))}

          {/* 4 Peeling Square Corner Rubber Screw Covers (`part_upper_bezel_pads`) */}
          <group
            ref={padsGroupRef}
            position={[0, -0.62, 0]}
            onClick={(e) => {
              e.stopPropagation();
              onSelect({ type: 'part', id: 'part_upper_bezel_pads' });
            }}
          >
            {corners.map((c) => (
              <group key={c.id} position={[c.x, 0, c.z]}>
                <mesh castShadow>
                  <boxGeometry args={[0.62, 0.14, 0.62]} />
                  <meshStandardMaterial color="#1f2533" roughness={0.88} />
                  <Edges threshold={15} color={bezelSelected ? '#fbbf24' : '#38bdf8'} />
                </mesh>
                <DirectionArrowCue
                  position={[0, -0.35, 0]}
                  direction={[0, -1, 0]}
                  color={reassemblyMode ? '#22c55e' : '#38bdf8'}
                  invert={reassemblyMode}
                  scale={0.48}
                />
              </group>
            ))}
            {showLabels && (
              <Html position={[-6.4, -0.55, -3.55]} center zIndexRange={[20, 0]}>
                <div
                  className={`viewport-pin-wrap ${bezelSelected ? 'selected expanded' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect({ type: 'part', id: 'part_upper_bezel_pads' });
                  }}
                >
                  <span className="viewport-pin-badge">{partPinNumbers['part_upper_bezel_pads'] ?? 1}</span>
                </div>
              </Html>
            )}
          </group>

          {/* 4 Unscrewing 4.3 mm Bezel Screws (`scr_ul_1..4`) emerging straight toward the camera */}
          {corners.map((c, idx) => {
            const screw = screws.find((s) => s.id === c.id);
            if (!screw) return null;
            const status = screwStates[screw.id] ?? 'installed';
            const isSel = selected?.type === 'screw' && selected.id === screw.id;
            const collarColor = status === 'reinstalled' ? '#22c55e' : screw.color;
            return (
              <group
                key={c.id}
                ref={(el) => {
                  screwRefs.current[idx] = el;
                }}
                position={[c.x, -0.82, c.z]}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect({ type: 'screw', id: screw.id });
                }}
              >
                {/* Oriented along -Y so screw head faces the camera */}
                <mesh position={[0, -0.1, 0]} castShadow>
                  <cylinderGeometry args={[0.2, 0.18, 0.09, 18]} />
                  <meshStandardMaterial color="#dce4ee" metalness={0.86} roughness={0.22} />
                </mesh>
                <mesh position={[0, -0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.23, 0.032, 8, 20]} />
                  <meshStandardMaterial
                    color={collarColor}
                    emissive={collarColor}
                    emissiveIntensity={0.55}
                    roughness={0.35}
                  />
                </mesh>
                <mesh position={[0, 0.16, 0]}>
                  <cylinderGeometry args={[0.075, 0.082, 0.44, 12]} />
                  <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.28} />
                </mesh>
                {showLabels && (
                  <Html position={[0, -0.52, 0]} center zIndexRange={[16, 0]}>
                    <div
                      className={`viewport-pin-wrap screw ${isSel ? 'selected expanded' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelect({ type: 'screw', id: screw.id });
                      }}
                    >
                      <span
                        className="viewport-pin-badge screw"
                        style={{ borderColor: screw.color, color: screw.color }}
                      >
                        {screwPinNumbers[screw.id] ?? screw.label}
                      </span>
                    </div>
                  </Html>
                )}
              </group>
            );
          })}
        </group>
      </group>
    </group>
  );
};

export const Viewport3D: React.FC<Viewport3DProps> = ({
  guide,
  activeStep,
  locale,
  explosion,
  xrayMode,
  showRemovedGhost,
  showLabels,
  autoFocus,
  reassemblyMode,
  editMode,
  screwStates,
  selected,
  cameraResetNonce,
  partPinNumbers,
  screwPinNumbers,
  onSelect,
  onMoveHotspot,
  onMovePart,
  onExplosionChange,
  onToggleXray,
  onToggleRemovedGhost,
  onToggleLabels,
  onToggleAutoFocus,
  onResetCamera,
  onImportMeshFile,
}) => {
  const t = UI_STRINGS[locale];
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const meshInputRef = useRef<HTMLInputElement>(null);
  const [minDistance, setMinDistance] = useState<number>(8.0);

  const textures = useMemo(() => getProceduralTextures(), []);

  const removedSet = useMemo(() => new Set(activeStep.removedPartIds ?? []), [activeStep]);
  const targetSet = useMemo(() => new Set(activeStep.targetIds ?? []), [activeStep]);
  const stepScrewSet = useMemo(() => new Set(activeStep.screwIds ?? []), [activeStep]);

  const isUpperClamshellStep11 = activeStep.id === 'ul_step_11_bezel_screws';

  const partStates = useMemo(
    () =>
      guide.parts.map((part) => ({
        part,
        lifecycle: resolvePartLifecycle(part, activeStep, removedSet, targetSet),
      })),
    [guide.parts, activeStep, removedSet, targetSet]
  );

  const screwLifecycleList = useMemo(
    () =>
      guide.screws.map((screw) => ({
        screw,
        lifecycle: resolveScrewLifecycle(screw, activeStep, stepScrewSet),
      })),
    [guide.screws, activeStep, stepScrewSet]
  );

  const visibleParts = useMemo(
    () => partStates.filter((x) => x.lifecycle !== 'removed').map((x) => x.part),
    [partStates]
  );
  const activeParts = useMemo(
    () => partStates.filter((x) => x.lifecycle === 'active').map((x) => x.part),
    [partStates]
  );
  const activeScrews = useMemo(
    () => screwLifecycleList.filter((x) => x.lifecycle === 'active').map((x) => x.screw),
    [screwLifecycleList]
  );

  const lowerShellPart = useMemo(() => guide.parts.find((p) => p.id === 'part_lower_shell'), [guide.parts]);
  const wifiPart = useMemo(() => guide.parts.find((p) => p.id === 'part_wifi_board'), [guide.parts]);
  const motherboardPart = useMemo(() => guide.parts.find((p) => p.id === 'part_motherboard'), [guide.parts]);

  const inspectedLabel = useMemo(() => {
    if (!selected) return null;
    if (selected.type === 'part') {
      const p = guide.parts.find((x) => x.id === selected.id);
      const latchText = translateLatchSide(p?.latchSide, locale);
      const pin = p ? partPinNumbers[p.id] : undefined;
      return p
        ? {
            title: `${pin ? `#${pin} ` : ''}${p.name}`,
            sub: `${p.kind.toUpperCase()}${latchText ? ` · ${t.inspectLatchPrefix}: ${latchText}` : ''}${p.description ? ` · ${p.description}` : ''}`,
          }
        : null;
    }
    if (selected.type === 'screw') {
      const s = guide.screws.find((x) => x.id === selected.id);
      return s
        ? {
            title: `${t.inspectScrewPrefix} ${s.label} (${s.lengthMm} mm)`,
            sub: `${s.driver} · ${s.group}${s.hiddenUnder ? ` · ${t.inspectHiddenUnder}: ${s.hiddenUnder}` : ''}${s.notes ? ` · ${s.notes}` : ''}`,
          }
        : null;
    }
    const h = (guide.hotspots ?? []).find((x) => x.id === selected.id);
    return h
      ? { title: `${t.inspectHotspotPrefix}: ${h.label}`, sub: h.note ?? t.inspectHotspotDefault }
      : null;
  }, [selected, guide, locale, t, partPinNumbers]);

  return (
    <div className="viewport-shell">
      {/* Top Overlay HUD */}
      <div className="viewport-hud-top">
        <div className="hud-pill-group">
          <span className="badge badge-schematic" title={t.badgeSchematicTitle}>
            {guide.geometryAccuracy === 'user-mesh' ? t.badgeUserMesh : t.badgeSchematic}
          </span>
          {reassemblyMode && <span className="badge badge-reassembly">{t.badgeReassembly}</span>}
          {editMode && <span className="badge badge-edit">{t.badgeEditorActive}</span>}
        </div>

        <div className="hud-actions">
          <button
            type="button"
            className={`hud-btn ${autoFocus ? 'active' : ''}`}
            onClick={onToggleAutoFocus}
            title={t.btnAutoFocusTitle}
          >
            {t.btnAutoFocus} {autoFocus ? t.on : t.off}
          </button>
          <button
            type="button"
            className={`hud-btn ${showLabels ? 'active' : ''}`}
            onClick={onToggleLabels}
            title={t.btnLabelsTitle}
          >
            {t.btnLabels} {showLabels ? t.on : t.off}
          </button>
          <button
            type="button"
            className={`hud-btn ${showRemovedGhost ? 'active' : ''}`}
            onClick={onToggleRemovedGhost}
            title={t.btnRemovedGhostTitle}
          >
            {t.btnRemovedGhost} {showRemovedGhost ? t.on : t.off}
          </button>
          <button
            type="button"
            className={`hud-btn ${xrayMode ? 'active' : ''}`}
            onClick={onToggleXray}
            title={t.btnXrayTitle}
          >
            {t.btnXray} {xrayMode ? t.on : t.off}
          </button>
          <button
            type="button"
            className="hud-btn"
            onClick={onResetCamera}
            title={t.btnResetViewTitle}
          >
            {t.btnResetView}
          </button>
          <button
            type="button"
            className="hud-btn"
            onClick={() => meshInputRef.current?.click()}
            title={t.btnImportMeshTitle}
          >
            {t.btnImportMesh}
          </button>
          <input
            ref={meshInputRef}
            type="file"
            accept=".glb,.gltf,.stl,.obj"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportMeshFile(f);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* 3D Studio Workbench Canvas */}
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [10.5, 16.5, 13.5], fov: 36, near: 0.25, far: 180 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
        onPointerMissed={() => onSelect(null)}
      >
        <color attach="background" args={['#11141a']} />

        {/* Soft 3-point studio workbench lighting */}
        <ambientLight intensity={0.44} color="#dbe4f0" />
        <directionalLight
          position={[11, 19, 13]}
          intensity={1.38}
          color="#fffaf2"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-near={2}
          shadow-camera-far={48}
          shadow-camera-left={-14}
          shadow-camera-right={14}
          shadow-camera-top={14}
          shadow-camera-bottom={-14}
          shadow-bias={-0.0004}
        />
        <directionalLight position={[-12, 11, -10]} intensity={0.56} color="#a9ccf8" />
        <directionalLight position={[0, 7, -14]} intensity={0.46} color="#e2e8f0" />

        {/* Offline procedural studio softbox reflections */}
        <Environment resolution={256} frames={1}>
          <Lightformer
            form="rect"
            intensity={1.55}
            color="#f8fafc"
            scale={[18, 10, 1]}
            position={[0, 12, 2]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={0.9}
            color="#bae6fd"
            scale={[12, 6, 1]}
            position={[-12, 6, -6]}
            rotation={[0, Math.PI / 3, 0]}
          />
          <Lightformer
            form="rect"
            intensity={0.75}
            color="#fef3c7"
            scale={[10, 6, 1]}
            position={[12, 6, 6]}
            rotation={[0, -Math.PI / 3, 0]}
          />
        </Environment>

        {/* Subtle ESD cutting mat + calibrated grid + contact shadows */}
        <mesh
          position={[0, activeStep.isolatedBenchView ? -0.35 : -2.14, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[48, 48]} />
          <meshStandardMaterial color="#141821" roughness={0.92} metalness={0.04} />
        </mesh>
        <Grid
          position={[0, activeStep.isolatedBenchView ? -0.34 : -2.12, 0]}
          args={[36, 36]}
          cellSize={1}
          cellThickness={0.45}
          cellColor="#1d2534"
          sectionSize={5}
          sectionThickness={0.9}
          sectionColor="#2b364a"
          fadeDistance={34}
          infiniteGrid
        />
        <ContactShadows
          position={[0, activeStep.isolatedBenchView ? -0.32 : -2.09, 0]}
          opacity={0.55}
          scale={26}
          blur={2.1}
          far={6}
          color="#05070a"
        />

        <CameraRig
          visibleParts={visibleParts}
          activeParts={activeParts}
          activeScrews={activeScrews}
          activeStep={activeStep}
          explosion={explosion}
          autoFocus={autoFocus}
          resetNonce={cameraResetNonce}
          controlsRef={controlsRef}
          onMinDistanceChange={setMinDistance}
        />
        <OrbitControls
          ref={controlsRef}
          makeDefault
          enableDamping
          dampingFactor={0.08}
          minDistance={minDistance}
          maxDistance={44}
          maxPolarAngle={Math.PI * 0.47}
        />

        {guide.customMesh?.objectUrl && (
          <ImportedCustomMesh config={guide.customMesh} xrayMode={xrayMode} />
        )}

        {/* Dynamic tethered cables (L/R shoulder ribbons on Step 4, Wi-Fi green coax on Step 6, underside hinge ribbon on Step 10) */}
        <DynamicShoulderCables
          lowerShell={lowerShellPart}
          activeStep={activeStep}
          explosion={explosion}
          reassemblyMode={reassemblyMode}
          textures={textures}
        />
        <DynamicWifiCoaxWire
          wifiPart={wifiPart}
          activeStep={activeStep}
          explosion={explosion}
        />
        <DynamicUndersideHingeRibbon
          mbPart={motherboardPart}
          activeStep={activeStep}
          explosion={explosion}
          textures={textures}
        />

        {/* Animated Clamshell-Open Bezel View for Upper LCD Step 11 */}
        {isUpperClamshellStep11 && (
          <UpperClamshellBezelStep11
            screws={guide.screws}
            screwStates={screwStates}
            screwPinNumbers={screwPinNumbers}
            partPinNumbers={partPinNumbers}
            selected={selected}
            showLabels={showLabels}
            reassemblyMode={reassemblyMode}
            textures={textures}
            onSelect={(sel) => onSelect(sel)}
          />
        )}

        {/* Progressive Disassembly Hardware Parts */}
        {!isUpperClamshellStep11 &&
          partStates.map(({ part, lifecycle }) => (
            <HybridPartNode
              key={part.id}
              part={part}
              lifecycle={lifecycle}
              activeStep={activeStep}
              explosion={explosion}
              pinNumber={partPinNumbers[part.id]}
              isSelected={selected?.type === 'part' && selected.id === part.id}
              xrayMode={xrayMode}
              showRemovedGhost={showRemovedGhost}
              showLabels={showLabels}
              reassemblyMode={reassemblyMode}
              editMode={editMode}
              locale={locale}
              textures={textures}
              onSelect={() => onSelect({ type: 'part', id: part.id })}
              onMove={(pos) => onMovePart(part.id, pos)}
              controlsRef={controlsRef}
            />
          ))}

        {/* Realistic Metallic JIS #00 Screws */}
        {!isUpperClamshellStep11 &&
          screwLifecycleList.map(({ screw, lifecycle }) => (
            <ScrewNode
              key={screw.id}
              screw={screw}
              screwPin={screwPinNumbers[screw.id]}
              lifecycle={lifecycle}
              explosion={explosion}
              isSelected={selected?.type === 'screw' && selected.id === screw.id}
              status={screwStates[screw.id] ?? 'installed'}
              showRemovedGhost={showRemovedGhost}
              showLabels={showLabels}
              reassemblyMode={reassemblyMode}
              onSelect={() => onSelect({ type: 'screw', id: screw.id })}
            />
          ))}

        {/* Current-step 3D Hotspot Pins */}
        {(guide.hotspots ?? []).map((hs) => (
          <HotspotNode
            key={hs.id}
            hotspot={hs}
            isActiveStep={hs.stepId === activeStep.id}
            isSelected={selected?.type === 'hotspot' && selected.id === hs.id}
            showLabels={showLabels}
            editMode={editMode}
            onSelect={() => onSelect({ type: 'hotspot', id: hs.id })}
            onMove={(pos) => onMoveHotspot(hs.id, pos)}
            controlsRef={controlsRef}
          />
        ))}
      </Canvas>

      {/* Bottom Exploded-View Control + Click-Part Inspect Bar */}
      <div className="viewport-hud-bottom">
        <label className="explode-control">
          <span>{t.explodedView}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={explosion}
            onChange={(e) => onExplosionChange(parseFloat(e.target.value))}
          />
          <span className="mono">{Math.round(explosion * 100)}%</span>
        </label>

        {inspectedLabel ? (
          <div className="inspect-readout">
            <strong>{inspectedLabel.title}</strong>
            <span>{inspectedLabel.sub}</span>
          </div>
        ) : (
          <div className="inspect-readout muted">{t.viewportControlsHint}</div>
        )}
      </div>
    </div>
  );
};
