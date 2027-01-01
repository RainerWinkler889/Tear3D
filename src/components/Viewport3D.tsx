import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { Grid, Html, OrbitControls, TransformControls } from '@react-three/drei';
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

export interface SelectedObject {
  type: 'part' | 'screw' | 'hotspot';
  id: string;
}

interface Viewport3DProps {
  guide: RepairGuide;
  activeStep: RepairStep;
  explosion: number;
  xrayMode: boolean;
  reassemblyMode: boolean;
  editMode: boolean;
  screwStates: Record<string, ScrewStatus>;
  selected: SelectedObject | null;
  cameraRequestNonce: number;
  onSelect: (sel: SelectedObject | null) => void;
  onMoveHotspot: (hotspotId: string, pos: Vec3) => void;
  onMovePart: (partId: string, pos: Vec3) => void;
  onExplosionChange: (v: number) => void;
  onToggleXray: () => void;
  onResetCamera: () => void;
  onImportMeshFile: (file: File) => void;
}

// Smoothly interpolates OrbitControls camera + target when activeStep or reset changes
const CameraRig: React.FC<{
  pose: { position: Vec3; target: Vec3 };
  nonce: number;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}> = ({ pose, nonce, controlsRef }) => {
  const { camera } = useThree();
  const goalPos = useRef(new THREE.Vector3(...pose.position));
  const goalTarget = useRef(new THREE.Vector3(...pose.target));
  const animating = useRef(false);

  useEffect(() => {
    goalPos.current.set(...pose.position);
    goalTarget.current.set(...pose.target);
    animating.current = true;
  }, [pose.position[0], pose.position[1], pose.position[2], pose.target[0], pose.target[1], pose.target[2], nonce]);

  useFrame((_, delta) => {
    if (!animating.current || !controlsRef.current) return;
    const t = Math.min(1, delta * 5.2);
    camera.position.lerp(goalPos.current, t);
    controlsRef.current.target.lerp(goalTarget.current, t);
    controlsRef.current.update();
    if (
      camera.position.distanceTo(goalPos.current) < 0.04 &&
      controlsRef.current.target.distanceTo(goalTarget.current) < 0.04
    ) {
      animating.current = false;
    }
  });

  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const onStart = () => {
      animating.current = false;
    };
    ctrl.addEventListener('start', onStart);
    return () => ctrl.removeEventListener('start', onStart);
  }, [controlsRef]);

  return null;
};

// Loads optional Sculta .glb schematic mesh with automatic procedural fallback if load fails
const SchematicGlbMesh: React.FC<{
  url: string;
  scale: number;
  color: string;
  isHighlighted: boolean;
  isGhost: boolean;
  isRemoved: boolean;
  opacity: number;
  metalness: number;
  roughness: number;
  onFallback: () => void;
}> = ({
  url,
  scale,
  color,
  isHighlighted,
  isGhost,
  isRemoved,
  opacity,
  metalness,
  roughness,
  onFallback,
}) => {
  const [sceneObj, setSceneObj] = useState<THREE.Group | null>(null);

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
    sceneObj.traverse((node) => {
      if ((node as THREE.Mesh).isMesh) {
        const mesh = node as THREE.Mesh;
        const mat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(color),
          metalness: isGhost ? 0.05 : metalness,
          roughness: isGhost ? 0.8 : roughness,
          transparent: isGhost || isRemoved || opacity < 1,
          opacity: isRemoved ? 0.14 : isGhost ? 0.16 : opacity,
          wireframe: isGhost && !isHighlighted,
          depthWrite: !(isGhost || isRemoved || opacity < 0.9),
          emissive: isHighlighted ? new THREE.Color('#f59e0b') : new THREE.Color('#000000'),
          emissiveIntensity: isHighlighted ? 0.42 : 0,
        });
        mesh.material = mat;
        mesh.castShadow = !isGhost && !isRemoved;
        mesh.receiveShadow = !isGhost && !isRemoved;
      }
    });
  }, [sceneObj, color, isHighlighted, isGhost, isRemoved, opacity, metalness, roughness]);

  if (!sceneObj) return null;
  return <primitive object={sceneObj} scale={[scale, scale, scale]} />;
};

// Renders a single hybrid repair part (Sculta GLB or procedural primitive) with smooth explosion lerp
const HybridPartNode: React.FC<{
  part: RepairPart;
  explosion: number;
  isTarget: boolean;
  isSelected: boolean;
  isRemoved: boolean;
  xrayMode: boolean;
  editMode: boolean;
  onSelect: () => void;
  onMove: (pos: Vec3) => void;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}> = ({
  part,
  explosion,
  isTarget,
  isSelected,
  isRemoved,
  xrayMode,
  editMode,
  onSelect,
  onMove,
  controlsRef,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const [glbFailed, setGlbFailed] = useState(false);

  const isHighlighted = isTarget || isSelected;
  const isGhost = xrayMode && !isHighlighted;
  const effectiveOpacity = part.opacity ?? 1;

  const targetVec = useMemo(() => {
    const extraLift = isRemoved ? 1.15 : 0;
    return new THREE.Vector3(
      part.position[0] + part.explodedOffset[0] * explosion,
      part.position[1] + part.explodedOffset[1] * explosion + extraLift * Math.max(explosion, 0.25),
      part.position[2] + part.explodedOffset[2] * explosion
    );
  }, [part.position, part.explodedOffset, explosion, isRemoved]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    if (!(editMode && isSelected)) {
      groupRef.current.position.lerp(targetVec, Math.min(1, delta * 7.5));
    }
    if (isHighlighted && part.kind === 'zif') {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 5) * 0.04;
      groupRef.current.scale.setScalar(pulse);
    } else {
      groupRef.current.scale.setScalar(1);
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect();
  };

  const renderProcedural = () => {
    const [sx, sy, sz] = part.size;
    if (part.kind === 'zif') {
      // Render ribbon strip + contrasting ZIF latch bar so latch side is visually obvious
      const latchColor = part.latchSide === 'black-side' ? '#111827' : '#f8fafc';
      return (
        <group>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[sx, sy, sz]} />
            <meshStandardMaterial
              color={part.color}
              metalness={0.25}
              roughness={0.35}
              transparent={isGhost || isRemoved}
              opacity={isRemoved ? 0.15 : isGhost ? 0.2 : 0.96}
              emissive={isHighlighted ? '#f59e0b' : '#000000'}
              emissiveIntensity={isHighlighted ? 0.55 : 0}
            />
          </mesh>
          <mesh position={[0, sy * 0.85, -sz * 0.28]}>
            <boxGeometry args={[sx * 0.92, sy * 0.95, sz * 0.34]} />
            <meshStandardMaterial
              color={latchColor}
              roughness={0.3}
              emissive={isHighlighted ? '#38bdf8' : '#000000'}
              emissiveIntensity={isHighlighted ? 0.35 : 0}
            />
          </mesh>
        </group>
      );
    }
    if (part.kind === 'ribbon') {
      return (
        <mesh castShadow>
          <boxGeometry args={[sx, sy, sz]} />
          <meshStandardMaterial
            color={part.color}
            metalness={0.35}
            roughness={0.32}
            transparent={isGhost || isRemoved}
            opacity={isRemoved ? 0.15 : isGhost ? 0.2 : 0.95}
            emissive={isHighlighted ? '#ef4444' : '#000000'}
            emissiveIntensity={isHighlighted ? 0.5 : 0}
          />
        </mesh>
      );
    }
    if (part.kind === 'module' && part.id === 'part_circle_pad') {
      return (
        <group>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[sx, sy * 0.65, sz]} />
            <meshStandardMaterial
              color={part.color}
              metalness={0.3}
              roughness={0.45}
              transparent={isGhost || isRemoved}
              opacity={isRemoved ? 0.15 : isGhost ? 0.18 : 1}
              emissive={isHighlighted ? '#f59e0b' : '#000000'}
              emissiveIntensity={isHighlighted ? 0.45 : 0}
            />
          </mesh>
          <mesh position={[0, sy * 0.42, 0]}>
            <cylinderGeometry args={[sx * 0.36, sx * 0.38, sy * 0.45, 24]} />
            <meshStandardMaterial
              color="#94a3b8"
              roughness={0.5}
              transparent={isGhost || isRemoved}
              opacity={isRemoved ? 0.15 : isGhost ? 0.18 : 1}
            />
          </mesh>
        </group>
      );
    }

    return (
      <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
        <boxGeometry args={[sx, sy, sz]} />
        <meshStandardMaterial
          color={part.color}
          metalness={isGhost ? 0.05 : part.metalness ?? 0.2}
          roughness={isGhost ? 0.8 : part.roughness ?? 0.45}
          transparent={isGhost || isRemoved || effectiveOpacity < 1}
          opacity={isRemoved ? 0.14 : isGhost ? 0.16 : effectiveOpacity}
          wireframe={isGhost && !isHighlighted}
          depthWrite={!(isGhost || isRemoved || effectiveOpacity < 0.9)}
          emissive={isHighlighted ? '#f59e0b' : '#000000'}
          emissiveIntensity={isHighlighted ? 0.42 : 0}
        />
      </mesh>
    );
  };

  const inner = (
    <group
      ref={groupRef}
      position={[
        part.position[0] + part.explodedOffset[0] * explosion,
        part.position[1] + part.explodedOffset[1] * explosion,
        part.position[2] + part.explodedOffset[2] * explosion,
      ]}
      rotation={part.rotation ? (part.rotation as [number, number, number]) : [0, 0, 0]}
      onClick={handleClick}
    >
      {part.meshUrl && !glbFailed ? (
        <Suspense fallback={renderProcedural()}>
          <SchematicGlbMesh
            url={part.meshUrl}
            scale={part.meshScale ?? 100}
            color={part.color}
            isHighlighted={isHighlighted}
            isGhost={isGhost}
            isRemoved={isRemoved}
            opacity={effectiveOpacity}
            metalness={part.metalness ?? 0.2}
            roughness={part.roughness ?? 0.5}
            onFallback={() => setGlbFailed(true)}
          />
        </Suspense>
      ) : (
        renderProcedural()
      )}

      {isSelected && (
        <Html position={[0, part.size[1] * 0.7 + 0.35, 0]} center distanceFactor={14}>
          <div className="viewport-tag selected">
            {part.name}
            {part.latchSide ? ` (${part.latchSide})` : ''}
          </div>
        </Html>
      )}
    </group>
  );

  if (editMode && isSelected && groupRef.current) {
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

// Color-coded 3D screw marker (scaled visually by lengthMm)
const ScrewNode: React.FC<{
  screw: RepairScrew;
  explosion: number;
  isActiveStepScrew: boolean;
  isSelected: boolean;
  status: ScrewStatus;
  onSelect: () => void;
}> = ({ screw, explosion, isActiveStepScrew, isSelected, status, onSelect }) => {
  const ref = useRef<THREE.Group>(null);
  const removedLift = status === 'removed' ? 1.1 : 0;
  const shankLen = Math.max(0.22, Math.min(0.85, screw.lengthMm * 0.1));

  const targetVec = useMemo(
    () =>
      new THREE.Vector3(
        screw.position[0] + screw.explodedOffset[0] * explosion,
        screw.position[1] + screw.explodedOffset[1] * explosion + removedLift,
        screw.position[2] + screw.explodedOffset[2] * explosion
      ),
    [screw.position, screw.explodedOffset, explosion, removedLift]
  );

  useFrame((state, delta) => {
    if (!ref.current) return;
    ref.current.position.lerp(targetVec, Math.min(1, delta * 8));
    if (isActiveStepScrew && status !== 'removed') {
      const s = 1 + Math.sin(state.clock.elapsedTime * 6) * 0.12;
      ref.current.scale.setScalar(s);
    } else {
      ref.current.scale.setScalar(1);
    }
  });

  const dimmed = status === 'removed';
  const highlighted = isActiveStepScrew || isSelected;

  return (
    <group
      ref={ref}
      position={[screw.position[0], screw.position[1], screw.position[2]]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Screw Head */}
      <mesh position={[0, 0.08, 0]} castShadow>
        <cylinderGeometry args={[0.21, 0.21, 0.11, 14]} />
        <meshStandardMaterial
          color={status === 'reinstalled' ? '#22c55e' : screw.color}
          metalness={0.75}
          roughness={0.25}
          transparent={dimmed}
          opacity={dimmed ? 0.28 : 1}
          emissive={highlighted ? screw.color : '#000000'}
          emissiveIntensity={highlighted ? 0.65 : 0}
        />
      </mesh>
      {/* Screw Shank */}
      <mesh position={[0, -shankLen * 0.5, 0]}>
        <cylinderGeometry args={[0.09, 0.08, shankLen, 10]} />
        <meshStandardMaterial
          color="#cbd5e1"
          metalness={0.85}
          roughness={0.25}
          transparent={dimmed}
          opacity={dimmed ? 0.2 : 0.95}
        />
      </mesh>
      {(isSelected || isActiveStepScrew) && (
        <Html position={[0, 0.38, 0]} center distanceFactor={13}>
          <div
            className={`viewport-tag screw ${isSelected ? 'selected' : ''}`}
            style={{ borderColor: screw.color }}
          >
            {screw.label} · {screw.lengthMm}mm
          </div>
        </Html>
      )}
    </group>
  );
};

// Draggable 3D Hotspot Pin anchored to steps (works over both schematic & imported custom meshes)
const HotspotNode: React.FC<{
  hotspot: HotspotPin;
  isActiveStep: boolean;
  isSelected: boolean;
  editMode: boolean;
  onSelect: () => void;
  onMove: (pos: Vec3) => void;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}> = ({ hotspot, isActiveStep, isSelected, editMode, onSelect, onMove, controlsRef }) => {
  const ref = useRef<THREE.Group>(null);
  const pinColor = hotspot.color ?? '#38bdf8';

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
          <sphereGeometry args={[isActiveStep || isSelected ? 0.24 : 0.16, 16, 16]} />
          <meshStandardMaterial
            color={pinColor}
            emissive={pinColor}
            emissiveIntensity={isActiveStep || isSelected ? 0.85 : 0.3}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[0, -0.32, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.55, 8]} />
          <meshStandardMaterial color={pinColor} opacity={0.7} transparent />
        </mesh>
        {(isActiveStep || isSelected || editMode) && (
          <Html position={[0, 0.45, 0]} center distanceFactor={14}>
            <div
              className={`viewport-tag hotspot ${isSelected ? 'selected' : ''}`}
              style={{ borderColor: pinColor }}
            >
              {hotspot.label}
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
  explosion,
  xrayMode,
  reassemblyMode,
  editMode,
  screwStates,
  selected,
  cameraRequestNonce,
  onSelect,
  onMoveHotspot,
  onMovePart,
  onExplosionChange,
  onToggleXray,
  onResetCamera,
  onImportMeshFile,
}) => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const meshInputRef = useRef<HTMLInputElement>(null);

  const removedSet = useMemo(() => new Set(activeStep.removedPartIds ?? []), [activeStep]);
  const targetSet = useMemo(() => new Set(activeStep.targetIds ?? []), [activeStep]);
  const stepScrewSet = useMemo(() => new Set(activeStep.screwIds ?? []), [activeStep]);

  const inspectedLabel = useMemo(() => {
    if (!selected) return null;
    if (selected.type === 'part') {
      const p = guide.parts.find((x) => x.id === selected.id);
      return p
        ? { title: p.name, sub: `${p.kind.toUpperCase()}${p.latchSide ? ` • Latch: ${p.latchSide}` : ''} • ${p.description ?? ''}` }
        : null;
    }
    if (selected.type === 'screw') {
      const s = guide.screws.find((x) => x.id === selected.id);
      return s
        ? {
            title: `Screw ${s.label} (${s.lengthMm} mm)`,
            sub: `${s.driver} • ${s.group}${s.hiddenUnder ? ` • Hidden under: ${s.hiddenUnder}` : ''}${s.notes ? ` • ${s.notes}` : ''}`,
          }
        : null;
    }
    const h = (guide.hotspots ?? []).find((x) => x.id === selected.id);
    return h ? { title: `Hotspot: ${h.label}`, sub: h.note ?? 'Anchored step pin' } : null;
  }, [selected, guide]);

  return (
    <div className="viewport-shell">
      {/* Top Overlay HUD */}
      <div className="viewport-hud-top">
        <div className="hud-pill-group">
          <span className="badge badge-schematic" title="Approximate visual assembly — not millimeter-exact CAD">
            {guide.geometryAccuracy === 'user-mesh' ? 'USER MESH + HOTSPOTS' : 'SCHEMATIC 3D GEOMETRY'}
          </span>
          <span className="badge badge-model">{guide.device.modelId}</span>
          {reassemblyMode && <span className="badge badge-reassembly">REASSEMBLY MODE</span>}
          {editMode && <span className="badge badge-edit">EDITOR ACTIVE — DRAG GIZMO</span>}
        </div>

        <div className="hud-actions">
          <button
            type="button"
            className={`hud-btn ${xrayMode ? 'active' : ''}`}
            onClick={onToggleXray}
            title="Toggle X-Ray / Ghost mode for inactive layers"
          >
            X-Ray {xrayMode ? 'ON' : 'OFF'}
          </button>
          <button type="button" className="hud-btn" onClick={onResetCamera} title="Fly camera to active step pose">
            Focus Step
          </button>
          <button
            type="button"
            className="hud-btn"
            onClick={() => meshInputRef.current?.click()}
            title="Import custom .glb, .gltf, .stl, or .obj mesh"
          >
            Import Mesh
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

      {/* 3D Canvas */}
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: activeStep.cameraPose.position, fov: 38, near: 0.1, far: 200 }}
        onPointerMissed={() => onSelect(null)}
      >
        <color attach="background" args={['#0d1117']} />
        <ambientLight intensity={0.62} />
        <directionalLight position={[12, 18, 12]} intensity={1.15} castShadow />
        <directionalLight position={[-10, 10, -10]} intensity={0.45} color="#93c5fd" />
        <pointLight position={[0, 8, 0]} intensity={0.35} color="#fde68a" />

        {/* Anti-static workbench mat grid */}
        <Grid
          position={[0, -2.2, 0]}
          args={[36, 36]}
          cellSize={1}
          cellThickness={0.5}
          cellColor="#1e293b"
          sectionSize={5}
          sectionThickness={1}
          sectionColor="#334155"
          fadeDistance={34}
          infiniteGrid
        />

        <CameraRig pose={activeStep.cameraPose} nonce={cameraRequestNonce} controlsRef={controlsRef} />
        <OrbitControls ref={controlsRef} makeDefault enableDamping dampingFactor={0.08} maxDistance={42} minDistance={3.5} />

        {/* Optional User Mesh */}
        {guide.customMesh?.objectUrl && (
          <ImportedCustomMesh config={guide.customMesh} xrayMode={xrayMode} />
        )}

        {/* Hybrid Schematic Parts (Sculta GLBs + procedural modules/ribbons/ZIFs) */}
        {guide.parts.map((part) => (
          <HybridPartNode
            key={part.id}
            part={part}
            explosion={explosion}
            isTarget={targetSet.has(part.id)}
            isSelected={selected?.type === 'part' && selected.id === part.id}
            isRemoved={removedSet.has(part.id)}
            xrayMode={xrayMode}
            editMode={editMode}
            onSelect={() => onSelect({ type: 'part', id: part.id })}
            onMove={(pos) => onMovePart(part.id, pos)}
            controlsRef={controlsRef}
          />
        ))}

        {/* Color-Coded Screws */}
        {guide.screws.map((screw) => (
          <ScrewNode
            key={screw.id}
            screw={screw}
            explosion={explosion}
            isActiveStepScrew={stepScrewSet.has(screw.id)}
            isSelected={selected?.type === 'screw' && selected.id === screw.id}
            status={screwStates[screw.id] ?? 'installed'}
            onSelect={() => onSelect({ type: 'screw', id: screw.id })}
          />
        ))}

        {/* Draggable 3D Hotspot Pins */}
        {(guide.hotspots ?? []).map((hs) => (
          <HotspotNode
            key={hs.id}
            hotspot={hs}
            isActiveStep={hs.stepId === activeStep.id}
            isSelected={selected?.type === 'hotspot' && selected.id === hs.id}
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
          <span>Exploded View</span>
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
          <div className="inspect-readout muted">
            Orbit: drag · Pan: right-drag · Zoom: scroll · Click any part, screw, or pin to inspect
          </div>
        )}
      </div>
    </div>
  );
};
