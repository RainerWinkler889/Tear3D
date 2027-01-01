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
  RepairGuide,
  RepairPart,
  RepairScrew,
  RepairStep,
  ScrewStatus,
  Vec3,
} from '../types/repair';
import { getProceduralTextures, ProceduralTexturePack } from '../utils/proceduralTextures';
import { Locale, translateLatchSide, UI_STRINGS } from '../i18n/translations';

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
const DEFAULT_ISO_DIR = new THREE.Vector3(0.42, 0.72, 0.56).normalize();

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
  if (activeStep.isolatedBenchView) return 'removed';
  if (typeof screw.removedAtStep === 'number') {
    if (screw.removedAtStep < stepNum) return 'removed';
    if (screw.removedAtStep === stepNum) return 'active';
    return 'installed';
  }
  if (stepScrewSet.has(screw.id)) return 'active';
  return 'installed';
}

// Floating minimalist 3D arrow showing lift / unscrew / seat direction
const LiftArrowCue: React.FC<{
  position: Vec3;
  color?: string;
  invert?: boolean;
  scale?: number;
}> = ({ position, color = '#38bdf8', invert = false, scale = 1 }) => {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!ref.current) return;
    const bob = Math.sin(state.clock.elapsedTime * 3.6) * 0.14;
    ref.current.position.y = position[1] + (invert ? -bob : bob);
  });
  return (
    <group
      ref={ref}
      position={position}
      rotation={[invert ? Math.PI : 0, 0, 0]}
      scale={[scale, scale, scale]}
    >
      <mesh position={[0, 0.28, 0]}>
        <coneGeometry args={[0.16, 0.32, 12]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.45}
          roughness={0.25}
        />
      </mesh>
      <mesh position={[0, -0.02, 0]}>
        <cylinderGeometry args={[0.045, 0.045, 0.36, 10]} />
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
      half.set(p.size[0] * 0.5, p.size[1] * 0.5 + 0.5, p.size[2] * 0.5);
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

    // Blend focus toward active step while preserving full console spatial context
    const focusCenter = deviceSphere.center.clone().lerp(targetCenter, activeStep.isolatedBenchView ? 0.5 : 0.28);

    // Ensure device/sub-assembly occupies ~55-65% of viewport height (never millimeter-close!)
    const persp = camera as THREE.PerspectiveCamera;
    const vFov = THREE.MathUtils.degToRad(persp.fov || 36);
    const aspect = Math.max(0.6, size.width / Math.max(1, size.height));
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

    const frameRadius = Math.max(deviceSphere.radius * 0.86, targetRadius * 1.35, 5.4);
    const distV = frameRadius / (Math.tan(vFov / 2) * 0.6);
    const distH = frameRadius / (Math.tan(hFov / 2) * 0.72);
    const safeMinDist = Math.max(7.8, Math.min(11.5, deviceSphere.radius * 0.96));
    const dist = Math.max(distV, distH, safeMinDist * 1.55);

    // Direction vector: default clean 3/4 isometric, subtly steered by step cameraPose hint
    const dir = DEFAULT_ISO_DIR.clone();
    if (activeStep.cameraPose) {
      const hintDir = new THREE.Vector3(...activeStep.cameraPose.position).sub(
        new THREE.Vector3(...activeStep.cameraPose.target)
      );
      if (hintDir.lengthSq() > 0.1) {
        hintDir.normalize();
        // Keep ergonomic elevated workbench angle so we never dive flat into a slab
        hintDir.y = Math.max(0.56, Math.min(0.86, hintDir.y));
        hintDir.normalize();
        dir.lerp(hintDir, 0.55).normalize();
      }
    }

    const pos = focusCenter.clone().addScaledVector(dir, dist);
    const defaultResetPos = deviceSphere.center.clone().addScaledVector(DEFAULT_ISO_DIR, dist * 1.03);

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

  // Immediately cancel camera lerp whenever user drags, pans, or scrolls manually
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

// Loads Sculta .glb mesh with authentic PBR materials + crisp edge outline (NEVER solid orange wash!)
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
    // Remove previous outline line segments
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
          roughnessMap: isShell && !isGhost ? textures.shellRoughness : isPcb && !isGhost ? textures.pcbRoughness : null,
          bumpMap: isShell && !isGhost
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

        // Crisp hardware edge highlight when active, hovered, or selected (never floods whole mesh orange)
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

  // SPR-003 Battery printed label + 3 gold contact pads
  if (part.id === 'part_battery') {
    return (
      <group>
        <mesh position={[0, 0.268, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[3.9, 2.9]} />
          <meshStandardMaterial
            map={textures.batteryLabel}
            roughness={0.42}
            metalness={0.12}
            transparent={opacity < 1}
            opacity={opacity}
          />
        </mesh>
        {/* Gold battery terminal contact pads */}
        {[-1.3, -1.0, -0.7].map((x, i) => (
          <mesh key={i} position={[x, -0.05, -1.56]}>
            <boxGeometry args={[0.2, 0.24, 0.08]} />
            <meshStandardMaterial color="#e5b94c" metalness={0.92} roughness={0.18} />
          </mesh>
        ))}
      </group>
    );
  }

  // Lower Rear Shell hardware accents: L/R shoulder buttons, cart trim, stylus tip, SD slot door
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
        {/* Game Card Slot inner dark recess trim */}
        <mesh position={[0.4, 0.02, -4.32]}>
          <boxGeometry args={[3.35, 0.32, 0.45]} />
          <meshStandardMaterial color="#0c0f15" roughness={0.85} />
        </mesh>
        {/* Stylus head peeking in stylus silo on right edge */}
        <mesh position={[7.45, 0.02, 2.2]}>
          <boxGeometry args={[0.48, 0.34, 0.72]} />
          <meshStandardMaterial color="#3c4658" metalness={0.25} roughness={0.38} />
        </mesh>
        {/* SD Card Slot hinged flap on left edge */}
        <mesh position={[-7.68, 0.02, 1.6]}>
          <boxGeometry args={[0.2, 0.34, 1.85]} />
          <meshStandardMaterial color="#2e3646" metalness={0.18} roughness={0.5} />
        </mesh>
      </group>
    );
  }

  // Authentic Nintendo SPR-CPU-01 Motherboard: procedural PCB silkscreen/traces + metallic shields + SoC + gold contacts
  if (part.id === 'part_motherboard') {
    return (
      <group>
        {/* Top high-res Nintendo deep teal-green PCB trace & silkscreen face */}
        <mesh position={[0, 0.095, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[13.8, 7.45]} />
          <meshStandardMaterial
            map={textures.pcbDiffuse}
            bumpMap={textures.pcbBump}
            bumpScale={0.015}
            roughnessMap={textures.pcbRoughness}
            roughness={0.42}
            metalness={0.16}
            transparent={opacity < 1}
            opacity={opacity}
          />
        </mesh>

        {/* Brushed silver metallic Game Card Shield Cage */}
        <group position={[0.45, 0.24, -2.05]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[3.25, 0.3, 3.05]} />
            <meshStandardMaterial
              color="#c8d2dc"
              metalness={0.86}
              roughness={0.24}
              bumpMap={textures.metalBrushedBump}
              bumpScale={0.008}
            />
          </mesh>
          {/* Stamped ventilation window slots on shield */}
          {[-0.85, 0, 0.85].map((x, i) => (
            <mesh key={i} position={[x, 0.155, 0.1]}>
              <boxGeometry args={[0.45, 0.02, 1.4]} />
              <meshStandardMaterial color="#485364" metalness={0.5} roughness={0.5} />
            </mesh>
          ))}
        </group>

        {/* Primary Nintendo SoC / CPU Package */}
        <mesh position={[-2.25, 0.18, 0.45]} castShadow>
          <boxGeometry args={[1.85, 0.16, 1.85]} />
          <meshStandardMaterial color="#161a22" metalness={0.18} roughness={0.44} />
        </mesh>
        {/* Secondary RAM / NAND IC Packages */}
        <mesh position={[-0.25, 0.16, 1.65]} castShadow>
          <boxGeometry args={[1.3, 0.13, 0.95]} />
          <meshStandardMaterial color="#181c24" metalness={0.15} roughness={0.48} />
        </mesh>
        <mesh position={[1.45, 0.16, 0.55]} castShadow>
          <boxGeometry args={[0.95, 0.13, 0.95]} />
          <meshStandardMaterial color="#181c24" metalness={0.15} roughness={0.48} />
        </mesh>

        {/* Metallic SD Card Reader Shield Cage */}
        <mesh position={[-5.35, 0.21, 1.55]} castShadow receiveShadow>
          <boxGeometry args={[2.15, 0.24, 2.0]} />
          <meshStandardMaterial
            color="#bfc9d4"
            metalness={0.84}
            roughness={0.28}
            bumpMap={textures.metalBrushedBump}
            bumpScale={0.008}
          />
        </mesh>

        {/* Gold Battery Spring Contact Header */}
        <group position={[-3.25, 0.18, -0.78]}>
          <mesh>
            <boxGeometry args={[1.15, 0.18, 0.36]} />
            <meshStandardMaterial color="#1a1f28" roughness={0.55} />
          </mesh>
          {[-0.32, 0, 0.32].map((x, i) => (
            <mesh key={i} position={[x, 0.08, 0.12]}>
              <boxGeometry args={[0.14, 0.12, 0.14]} />
              <meshStandardMaterial color="#eab308" metalness={0.92} roughness={0.18} />
            </mesh>
          ))}
        </group>

        {/* Silver Audio Jack + Charging Port at top/bottom edge */}
        <mesh position={[0.0, 0.22, 3.48]}>
          <boxGeometry args={[0.85, 0.28, 0.65]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.82} roughness={0.26} />
        </mesh>
      </group>
    );
  }

  // Lower LCD Module: brushed silver bezel + dark glossy black glass LCD panel + amber flex ribbon
  if (part.id === 'part_lower_lcd') {
    // On Step 12 (isolatedBenchView), display glass faces UP (+Y) toward user!
    // On Steps 1-11 (face-down console), display glass faces DOWN (-Y) and metal backplate faces UP (+Y).
    const glassY = isolatedBenchView ? 0.156 : -0.156;
    const glassRotX = isolatedBenchView ? -Math.PI / 2 : Math.PI / 2;
    return (
      <group>
        {/* Dark glossy obsidian black LCD glass screen */}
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
        {/* LCD main amber flex cable tail emerging from edge */}
        <mesh position={[-2.4, isolatedBenchView ? -0.1 : 0.1, -3.95]} rotation={[0.15, 0, 0]}>
          <boxGeometry args={[1.9, 0.035, 1.1]} />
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

// Renders a single hybrid repair part with progressive disassembly, smooth lift animations, crisp edge highlights
const HybridPartNode: React.FC<{
  part: RepairPart;
  lifecycle: LifecycleState;
  activeStep: RepairStep;
  explosion: number;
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
  const groupRef = useRef<THREE.Group>(null);
  const latchRef = useRef<THREE.Mesh>(null);
  const [glbFailed, setGlbFailed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const fadeRef = useRef<number>(lifecycle === 'removed' ? 0 : 1);

  const isRemoved = lifecycle === 'removed';
  const isActive = lifecycle === 'active';
  const isGhost = (xrayMode && !isActive && !isSelected) || (isRemoved && showRemovedGhost);
  const baseOpacity = part.opacity ?? 1;

  // Outline color: Gold for selected, Cyan for active step target, soft Ice-White for hover — NEVER solid orange tint
  const outlineColor = isSelected
    ? '#fbbf24'
    : isActive
      ? '#38bdf8'
      : hovered && !isRemoved
        ? '#cbd5e1'
        : null;

  const liftVec = part.liftVector ?? [0, 1.35, 0];

  // Base target position (handles Step 12 isolated face-up LCD + Digitizer orientation cleanly)
  const baseTarget = useMemo(() => {
    if (activeStep.isolatedBenchView) {
      if (part.id === 'part_lower_lcd') {
        return new THREE.Vector3(0, -0.1, 0.25);
      }
      if (part.id === 'part_digitizer') {
        return new THREE.Vector3(0, 0.24, 0.25);
      }
    }
    return new THREE.Vector3(
      part.position[0] + part.explodedOffset[0] * explosion,
      part.position[1] + part.explodedOffset[1] * explosion,
      part.position[2] + part.explodedOffset[2] * explosion
    );
  }, [part.id, part.position, part.explodedOffset, explosion, activeStep.isolatedBenchView]);

  const animPosRef = useRef(baseTarget.clone());

  useFrame((state, delta) => {
    if (!groupRef.current) return;

    // Smooth visibility fade for removed parts
    const goalFade = isRemoved ? (showRemovedGhost ? 0.06 : 0) : 1;
    fadeRef.current = THREE.MathUtils.lerp(fadeRef.current, goalFade, Math.min(1, delta * 8.5));
    const shouldHide = isRemoved && !showRemovedGhost && fadeRef.current < 0.015;
    groupRef.current.visible = !shouldHide;

    if (shouldHide) return;

    if (!(editMode && isSelected)) {
      const target = baseTarget.clone();
      if (isRemoved) {
        target.x += liftVec[0] * 1.85;
        target.y += liftVec[1] * 2.15;
        target.z += liftVec[2] * 1.85;
      } else if (isActive) {
        // Subtle rhythmic lift cue along liftVector (teardown lifts up; reassembly lowers down)
        const wave = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 2.4);
        const factor =
          activeStep.isolatedBenchView && part.id === 'part_digitizer'
            ? reassemblyMode
              ? 0.22 + (1 - wave) * 0.55
              : 0.42 + wave * 0.52
            : reassemblyMode
              ? 0.06 + (1 - wave) * 0.28
              : 0.14 + wave * 0.28;
        target.x += liftVec[0] * factor;
        target.y += liftVec[1] * factor;
        target.z += liftVec[2] * factor;
      }

      animPosRef.current.lerp(target, Math.min(1, delta * 7.5));
      groupRef.current.position.copy(animPosRef.current);

      // On Step 10 (motherboard underside hinge flip), gently tilt board toward top edge (-Z) so underside ZIF is visible
      if (part.id === 'part_motherboard') {
        const wantTilt = isActive && activeStep.id === 'step_10_mb_flip_underside' ? -0.26 : 0;
        groupRef.current.rotation.x = THREE.MathUtils.lerp(
          groupRef.current.rotation.x,
          wantTilt,
          Math.min(1, delta * 5.5)
        );
      }
    }

    // Animate ZIF flip-latch opening when active
    if (latchRef.current && part.kind === 'zif') {
      const openAngle = isActive ? (reassemblyMode ? 0.25 : 1.05) : 0;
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

    // Translucent Touch Digitizer glass + thin perimeter adhesive frame + curved amber Kapton flex tail
    if (part.kind === 'digitizer') {
      return (
        <group>
          {/* Main translucent resistive touch glass pane */}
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
          {/* Curved amber polyimide touch flex tail extending from bottom-right corner */}
          <group position={[sx * 0.28, -0.02, sz * 0.5 + 0.48]}>
            <mesh rotation={[0.18, 0, 0]}>
              <boxGeometry args={[0.72, 0.032, 1.05]} />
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
            {/* Gold contact fingers at tip of digitizer ribbon */}
            <mesh position={[0, -0.08, 0.46]} rotation={[0.18, 0, 0]}>
              <boxGeometry args={[0.66, 0.036, 0.16]} />
              <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.2} />
            </mesh>
          </group>
        </group>
      );
    }

    // LCD Rear Kapton Polyimide Insulation Sheet
    if (part.id === 'part_lcd_insulation') {
      return (
        <mesh>
          <boxGeometry args={[sx, sy, sz]} />
          <meshStandardMaterial
            map={textures.kaptonDiffuse}
            color="#d98218"
            metalness={0.18}
            roughness={0.28}
            transparent
            opacity={isGhost ? 0.06 : 0.82}
            depthWrite={false}
          />
          {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
        </mesh>
      );
    }

    // Realistic Low-Profile Circle Pad Assembly (replaces old floating blue cylinder!)
    if (part.id === 'part_circle_pad') {
      return (
        <group>
          {/* Low-profile dark-grey mechanical square housing */}
          <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
            <boxGeometry args={[sx * 0.92, sy * 0.56, sz * 0.92]} />
            <meshStandardMaterial
              color="#2c3340"
              metalness={0.32}
              roughness={0.48}
              transparent={isGhost}
              opacity={effectiveOpacity}
            />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
          {/* Diagonal screw mounting ears */}
          <mesh position={[-sx * 0.42, -0.02, -sz * 0.42]}>
            <cylinderGeometry args={[0.26, 0.26, sy * 0.45, 16]} />
            <meshStandardMaterial color="#384152" metalness={0.45} roughness={0.4} transparent={isGhost} opacity={effectiveOpacity} />
          </mesh>
          <mesh position={[sx * 0.42, -0.02, sz * 0.42]}>
            <cylinderGeometry args={[0.26, 0.26, sy * 0.45, 16]} />
            <meshStandardMaterial color="#384152" metalness={0.45} roughness={0.4} transparent={isGhost} opacity={effectiveOpacity} />
          </mesh>
          {/* Brushed metal center potentiometer cap */}
          <mesh position={[0, sy * 0.28, 0]}>
            <cylinderGeometry args={[sx * 0.26, sx * 0.28, 0.06, 20]} />
            <meshStandardMaterial color="#9aa6b8" metalness={0.78} roughness={0.28} transparent={isGhost} opacity={effectiveOpacity} />
          </mesh>
          {/* Flat textured matte-grey rubber thumb disc recessed underneath/side */}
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
          {/* Curved amber flex ribbon tail leading toward motherboard ZIF */}
          <mesh position={[-sx * 0.62, -0.04, 0]}>
            <boxGeometry args={[0.72, 0.032, 0.42]} />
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

    // IR Sensor Daughterboard with dual glossy dark-ruby optical domes
    if (part.id === 'part_ir_board') {
      return (
        <group>
          <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
            <boxGeometry args={[sx, sy * 0.72, sz]} />
            <meshStandardMaterial color="#0f4f3c" metalness={0.18} roughness={0.38} transparent={isGhost} opacity={effectiveOpacity} />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
          {[-0.36, 0.36].map((x, i) => (
            <mesh key={i} position={[x, 0.04, -sz * 0.46]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.16, 0.18, 0.2, 16]} />
              <meshStandardMaterial color="#2a0a12" metalness={0.25} roughness={0.12} transparent={isGhost} opacity={effectiveOpacity} />
            </mesh>
          ))}
        </group>
      );
    }

    // Wi-Fi Module with silver RF shield can + coax wire loop
    if (part.id === 'part_wifi_board') {
      return (
        <group>
          <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
            <boxGeometry args={[sx, sy * 0.55, sz]} />
            <meshStandardMaterial color="#10523f" metalness={0.18} roughness={0.38} transparent={isGhost} opacity={effectiveOpacity} />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
          {/* Brushed silver RF shield can */}
          <mesh position={[0.12, sy * 0.42, 0]} castShadow={!isGhost}>
            <boxGeometry args={[sx * 0.72, sy * 0.6, sz * 0.76]} />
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
          {/* Gold U.FL coax terminal */}
          <mesh position={[-sx * 0.38, sy * 0.35, -sz * 0.24]}>
            <cylinderGeometry args={[0.1, 0.1, 0.09, 12]} />
            <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.2} />
          </mesh>
          {/* Thin black antenna coax lead */}
          <mesh position={[-sx * 0.58, sy * 0.25, -sz * 0.42]} rotation={[0, 0.5, 0]}>
            <boxGeometry args={[0.95, 0.055, 0.055]} />
            <meshStandardMaterial color="#151922" roughness={0.75} />
          </mesh>
        </group>
      );
    }

    // Volume Slider Board with metallic slider track & knob
    if (part.id === 'part_volume_board') {
      return (
        <group>
          <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
            <boxGeometry args={[sx, sy * 0.6, sz]} />
            <meshStandardMaterial color="#105440" metalness={0.18} roughness={0.4} transparent={isGhost} opacity={effectiveOpacity} />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
          <mesh position={[0, sy * 0.45, 0]}>
            <boxGeometry args={[sx * 0.55, sy * 0.5, sz * 0.72]} />
            <meshStandardMaterial color="#b4becb" metalness={0.8} roughness={0.3} transparent={isGhost} opacity={effectiveOpacity} />
          </mesh>
          <mesh position={[sx * 0.42, sy * 0.45, -0.25]}>
            <boxGeometry args={[0.26, 0.18, 0.44]} />
            <meshStandardMaterial color="#272e3b" roughness={0.55} />
          </mesh>
        </group>
      );
    }

    // ZIF Connector + Translucent Amber Kapton Flex Cable with Animated Flip-Latch
    if (part.kind === 'zif') {
      const isBlackLatch = part.latchSide === 'black-side';
      const bodyColor = isBlackLatch ? '#e2e8f0' : '#f1f5f9';
      const latchColor = isBlackLatch ? '#181c24' : '#f8fafc';
      const accentStripe = isBlackLatch ? '#111827' : '#d4841c';
      return (
        <group>
          {/* Translucent amber/copper Kapton flex ribbon */}
          <mesh position={[0, 0, sz * 0.16]} castShadow={!isGhost}>
            <boxGeometry args={[sx * 0.9, sy * 0.42, sz * 0.85]} />
            <meshStandardMaterial
              map={textures.kaptonDiffuse}
              bumpMap={textures.kaptonBump}
              bumpScale={0.006}
              color="#d8861e"
              metalness={0.32}
              roughness={0.28}
              transparent
              opacity={isGhost ? 0.06 : 0.9}
            />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
          {/* Black stripe indicator for the black-stripe wide ribbon */}
          {isBlackLatch && (
            <mesh position={[0, sy * 0.25, sz * 0.34]}>
              <boxGeometry args={[sx * 0.86, 0.015, sz * 0.18]} />
              <meshStandardMaterial color={accentStripe} roughness={0.6} />
            </mesh>
          )}
          {/* White/Cream ZIF connector housing body */}
          <mesh position={[0, sy * 0.55, -sz * 0.26]} castShadow={!isGhost}>
            <boxGeometry args={[sx * 1.02, sy * 1.15, sz * 0.42]} />
            <meshStandardMaterial
              color={bodyColor}
              roughness={0.36}
              metalness={0.08}
              transparent={isGhost}
              opacity={effectiveOpacity}
            />
          </mesh>
          {/* Animated flip-up ZIF latch bail */}
          <mesh
            ref={latchRef}
            position={[0, sy * 1.12, -sz * 0.36]}
          >
            <boxGeometry args={[sx * 0.94, sy * 0.55, sz * 0.26]} />
            <meshStandardMaterial
              color={latchColor}
              roughness={0.32}
              metalness={0.1}
              emissive={isActive ? '#38bdf8' : '#000000'}
              emissiveIntensity={isActive ? 0.22 : 0}
            />
          </mesh>
        </group>
      );
    }

    // L/R Shoulder Kapton Flex Ribbons with press-fit socket block
    if (part.kind === 'ribbon') {
      return (
        <group>
          <mesh castShadow={!isGhost}>
            <boxGeometry args={[sx, sy * 0.6, sz]} />
            <meshStandardMaterial
              map={textures.kaptonDiffuse}
              bumpMap={textures.kaptonBump}
              bumpScale={0.006}
              color="#d8861e"
              metalness={0.34}
              roughness={0.28}
              transparent
              opacity={isGhost ? 0.06 : 0.92}
            />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
          <mesh position={[0, sy * 0.9, 0]}>
            <boxGeometry args={[sx * 0.45, sy * 1.4, sz * 0.58]} />
            <meshStandardMaterial color="#1e2430" roughness={0.42} metalness={0.15} />
          </mesh>
        </group>
      );
    }

    // Default procedural part (rubber bumpers, corner trim brackets, imported guide placeholders)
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

  // Show 3D HTML badge ONLY for active-step or selected parts when showLabels is ON
  const showPartBadge =
    showLabels &&
    !isRemoved &&
    (isSelected ||
      (isActive &&
        (part.kind === 'zif' ||
          part.kind === 'ribbon' ||
          part.kind === 'digitizer' ||
          part.kind === 'battery' ||
          part.kind === 'module' ||
          part.id === 'part_lower_lcd')));

  const latchLocalized = translateLatchSide(part.latchSide, locale);

  const inner = (
    <group
      ref={groupRef}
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
      {part.meshUrl && !glbFailed ? (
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

      {/* Layered multi-material hardware details (PCB traces, shields, battery label, LCD glass, L/R buttons) */}
      <PartHardwareDetails
        part={part}
        textures={textures}
        isGhost={isGhost}
        opacity={effectiveOpacity}
        isolatedBenchView={activeStep.isolatedBenchView}
      />

      {/* Crisp directional lift arrow cue on active primary parts */}
      {isActive &&
        !isRemoved &&
        (part.kind === 'shell' ||
          part.kind === 'battery' ||
          part.kind === 'digitizer' ||
          part.kind === 'lcd' ||
          part.kind === 'pcb' ||
          part.id === 'part_circle_pad') && (
          <LiftArrowCue
            position={[0, part.size[1] * 0.5 + 0.65, 0]}
            color={reassemblyMode ? '#22c55e' : '#38bdf8'}
            invert={reassemblyMode}
            scale={part.kind === 'shell' || part.kind === 'pcb' ? 1.1 : 0.85}
          />
        )}

      {/* Compact dark translucent pill callout with thin vertical pointer line */}
      {showPartBadge && (
        <Html
          position={[
            part.id === 'ribbon_volume_board' ? -0.9 : 0,
            part.size[1] * 0.5 +
              (part.id === 'part_battery'
                ? 1.45
                : part.id === 'part_volume_board'
                  ? 1.25
                  : part.id === 'part_ir_board'
                    ? 0.55
                    : 0.9),
            part.id === 'part_battery' ? -0.9 : part.id === 'ribbon_volume_board' ? 0.55 : 0,
          ]}
          center
          distanceFactor={16}
        >
          <div className={`viewport-pill ${isSelected ? 'selected' : ''}`}>
            <span className="pill-dot" style={{ background: isSelected ? '#fbbf24' : '#38bdf8' }} />
            <span>
              {part.name}
              {latchLocalized ? ` (${latchLocalized})` : ''}
            </span>
          </div>
          <div className="pill-stem" />
        </Html>
      )}
    </group>
  );

  if (editMode && isSelected && groupRef.current && !isRemoved) {
    return (
      <>
        {inner}
        <TransformControls
          object={groupRef.current}
          mode="translate"
          size={0.65}
          onMouseDown={() => {
            if (controlsRef.current) controlsRef.current.enabled = false;
          }}
          onMouseUp={() => {
            if (controlsRef.current) controlsRef.current.enabled = true;
            if (groupRef.current) {
              const p = groupRef.current.position;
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

// Realistic metallic JIS #00 screw (slotted Phillips cross head + threaded shaft + color-coded collar ring)
const ScrewNode: React.FC<{
  screw: RepairScrew;
  screwIndex: number;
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
  screwIndex,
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

    // Gently rotate screw while actively backing out (CCW) or driving in (CW)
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
  // Stagger label elevation slightly for dense screw sets (e.g. 10 motherboard screws) to avoid overlap
  const labelHeight = 0.62 + (screwIndex % 3) * 0.22;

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
        {/* Metallic JIS #00 pan/dome screw head */}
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

        {/* Recessed Phillips / JIS #00 cross-slot detail on top of screw head */}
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

        {/* Color-coded magnetic-mat collar ring around screw head base */}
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

        {/* Threaded metallic shaft */}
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

      {/* Directional unscrew / drive arrow on active step screws */}
      {isActive && !ghost && (
        <LiftArrowCue
          position={[0, 0.42, 0]}
          color={reassemblyMode ? '#22c55e' : screw.color}
          invert={reassemblyMode}
          scale={0.52}
        />
      )}

      {/* Clean label ONLY for screws belonging to the current step (or explicitly selected) */}
      {showLabels && !ghost && (isActive || isSelected) && (
        <Html position={[0, labelHeight, 0]} center distanceFactor={15}>
          <div
            className={`viewport-pill screw ${isSelected ? 'selected' : ''}`}
            style={{ borderColor: screw.color }}
          >
            <span className="pill-dot" style={{ background: screw.color }} />
            <span>
              {screw.label} · {screw.lengthMm}mm
            </span>
          </div>
          <div className="pill-stem" />
        </Html>
      )}
    </group>
  );
};

// Draggable 3D Hotspot Pin — rendered ONLY when active for the current step (or in Edit Mode)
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
  const pinColor = hotspot.color ?? '#38bdf8';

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
          <sphereGeometry args={[isActiveStep || isSelected ? 0.19 : 0.14, 16, 16]} />
          <meshStandardMaterial
            color={pinColor}
            emissive={pinColor}
            emissiveIntensity={0.55}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[0, -0.28, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.48, 8]} />
          <meshStandardMaterial color={pinColor} opacity={0.75} transparent />
        </mesh>
        {showLabels && (isActiveStep || isSelected || editMode) && (
          <Html position={[0, 0.52, 0]} center distanceFactor={15}>
            <div
              className={`viewport-pill hotspot ${isSelected ? 'selected' : ''}`}
              style={{ borderColor: pinColor }}
            >
              <span className="pill-dot" style={{ background: pinColor }} />
              <span>{hotspot.label}</span>
            </div>
            <div className="pill-stem" />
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

// Optional user-imported custom mesh (.glb / .gltf / .stl / .obj) normalized to fit the workbench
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
  const [minDistance, setMinDistance] = useState<number>(8.5);

  const textures = useMemo(() => getProceduralTextures(), []);

  const removedSet = useMemo(() => new Set(activeStep.removedPartIds ?? []), [activeStep]);
  const targetSet = useMemo(() => new Set(activeStep.targetIds ?? []), [activeStep]);
  const stepScrewSet = useMemo(() => new Set(activeStep.screwIds ?? []), [activeStep]);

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

  const inspectedLabel = useMemo(() => {
    if (!selected) return null;
    if (selected.type === 'part') {
      const p = guide.parts.find((x) => x.id === selected.id);
      const latchText = translateLatchSide(p?.latchSide, locale);
      return p
        ? {
            title: p.name,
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
  }, [selected, guide, locale, t]);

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
        <ambientLight intensity={0.42} color="#dbe4f0" />
        <directionalLight
          position={[11, 19, 13]}
          intensity={1.35}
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
        <directionalLight position={[-12, 11, -10]} intensity={0.55} color="#a9ccf8" />
        <directionalLight position={[0, 7, -14]} intensity={0.45} color="#e2e8f0" />

        {/* Offline procedural studio softbox reflections (zero external HDRI fetch) */}
        <Environment resolution={256} frames={1}>
          <Lightformer
            form="rect"
            intensity={1.5}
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

        {/* Optional User Mesh */}
        {guide.customMesh?.objectUrl && (
          <ImportedCustomMesh config={guide.customMesh} xrayMode={xrayMode} />
        )}

        {/* Progressive Disassembly Hardware Parts */}
        {partStates.map(({ part, lifecycle }) => (
          <HybridPartNode
            key={part.id}
            part={part}
            lifecycle={lifecycle}
            activeStep={activeStep}
            explosion={explosion}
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
        {screwLifecycleList.map(({ screw, lifecycle }, idx) => (
          <ScrewNode
            key={screw.id}
            screw={screw}
            screwIndex={idx}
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
