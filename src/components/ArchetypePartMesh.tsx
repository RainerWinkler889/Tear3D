import React from 'react';
import { Edges } from '@react-three/drei';
import { RepairPart, RepairStep } from '../types/repair';
import { ProceduralTexturePack } from '../utils/proceduralTextures';

interface ArchetypePartMeshProps {
  part: RepairPart;
  textures: ProceduralTexturePack;
  outlineColor: string | null;
  isGhost: boolean;
  effectiveOpacity: number;
  isActive?: boolean;
  activeStep?: RepairStep;
}

/**
 * Multi-layer PBR parametric 3D hardware renderer for all imported device archetypes
 * (laptop, smartphone, tablet, controller, handheld, console, generic_electronics).
 * Never uses 3DS textures or plain grey slabs.
 */
export const ArchetypePartMesh: React.FC<ArchetypePartMeshProps> = ({
  part,
  textures,
  outlineColor,
  isGhost,
  effectiveOpacity,
  isActive = false,
  activeStep,
}) => {
  const [sx, sy, sz] = part.size;
  const id = part.id;
  const transparent = isGhost || effectiveOpacity < 0.99;
  const stepText = activeStep
    ? `${activeStep.title} ${activeStep.instructions.join(' ')}`.toLowerCase()
    : '';
  const isClipPryStep =
    isActive &&
    /(rasten|schieberasten|clip|klips|plektrum|saugnapf|suction|opening\s+pick|öffne\s+das\s+untere)/i.test(
      stepText
    );
  const isAdhesivePeelStep =
    isActive &&
    /(klebestreifen|akkuklebestreifen|zuglasche|pull\s*tab|adhesive|isopropyl|kunststoffkarte|plastic\s+card)/i.test(
      stepText
    );

  // ===================== LAPTOP (e.g. MacBook Pro) =====================
  if (id === 'arch_laptop_bottom_plate') {
    const footX = sx * 0.41;
    const footZ = sz * 0.39;
    return (
      <group>
        {/* Brushed aluminum unibody bottom cover plate */}
        <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
          <boxGeometry args={[sx, sy, sz]} />
          <meshStandardMaterial
            color={part.color}
            metalness={isGhost ? 0.08 : 0.78}
            roughness={isGhost ? 0.85 : 0.25}
            bumpMap={!isGhost ? textures.metalBrushedBump : null}
            bumpScale={0.004}
            transparent={transparent}
            opacity={effectiveOpacity}
            depthWrite={!transparent}
          />
          {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
        </mesh>
        {/* 4 Circular Matte-Black Rubber Feet in corners */}
        {!isGhost &&
          [
            [-footX, -footZ],
            [footX, -footZ],
            [-footX, footZ],
            [footX, footZ],
          ].map(([fx, fz], i) => (
            <group key={i} position={[fx, sy * 0.52, fz]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.78, 0.82, 0.14, 24]} />
                <meshStandardMaterial color="#141820" roughness={0.9} metalness={0.05} />
              </mesh>
              <mesh position={[0, 0.06, 0]}>
                <cylinderGeometry args={[0.62, 0.64, 0.04, 20]} />
                <meshStandardMaterial color="#1f2532" roughness={0.82} />
              </mesh>
            </group>
          ))}
        {/* Subtle rear cooling intake groove & side edge retention clips (glowing during clip-prying steps!) */}
        {!isGhost && (
          <>
            <mesh position={[0, sy * 0.36, -sz * 0.47]}>
              <boxGeometry args={[sx * 0.62, 0.06, 0.22]} />
              <meshStandardMaterial color="#0d1118" roughness={0.88} />
            </mesh>
            {[-sx * 0.28, sx * 0.28].map((cx, i) => (
              <mesh key={i} position={[cx, -sy * 0.55, sz * 0.44]}>
                <boxGeometry args={[1.15, 0.1, 0.28]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.28} />
              </mesh>
            ))}
            {isClipPryStep && (
              <>
                {/* Glowing edge-clip markers along left, right & rear sliding-clip rim while bottom case stays visibly in place */}
                {[-sx * 0.495, sx * 0.495].map((ex, i) => (
                  <mesh key={`side-clip-${i}`} position={[ex, sy * 0.28, sz * 0.12]}>
                    <boxGeometry args={[0.16, 0.14, 1.55]} />
                    <meshStandardMaterial
                      color="#38bdf8"
                      emissive="#38bdf8"
                      emissiveIntensity={0.85}
                      roughness={0.25}
                    />
                  </mesh>
                ))}
                {[-sx * 0.32, sx * 0.32].map((rx, i) => (
                  <mesh key={`rear-clip-${i}`} position={[rx, sy * 0.32, -sz * 0.485]}>
                    <boxGeometry args={[1.45, 0.14, 0.16]} />
                    <meshStandardMaterial
                      color="#f59e0b"
                      emissive="#f59e0b"
                      emissiveIntensity={0.75}
                      roughness={0.25}
                    />
                  </mesh>
                ))}
                <mesh position={[0, sy * 0.34, sz * 0.485]}>
                  <boxGeometry args={[2.1, 0.12, 0.16]} />
                  <meshStandardMaterial
                    color="#38bdf8"
                    emissive="#38bdf8"
                    emissiveIntensity={0.7}
                    roughness={0.25}
                  />
                </mesh>
              </>
            )}
          </>
        )}
      </group>
    );
  }

  if (id === 'arch_laptop_chassis') {
    return (
      <group>
        {/* Main CNC aluminum unibody base tray */}
        <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
          <boxGeometry args={[sx, sy, sz]} />
          <meshStandardMaterial
            color={part.color}
            metalness={isGhost ? 0.08 : 0.72}
            roughness={isGhost ? 0.85 : 0.3}
            bumpMap={!isGhost ? textures.metalBrushedBump : null}
            bumpScale={0.004}
            transparent={transparent}
            opacity={effectiveOpacity}
            depthWrite={!transparent}
          />
          {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
        </mesh>
        {/* Dark anodized interior bay floor */}
        {!isGhost && (
          <>
            <mesh position={[0, sy * 0.505, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[sx * 0.94, sz * 0.92]} />
              <meshStandardMaterial color="#161b24" roughness={0.72} metalness={0.2} />
            </mesh>
            {/* Left-edge USB-C & MagSafe ports */}
            {[-2.2, -0.8, 0.5].map((pz, i) => (
              <mesh key={i} position={[-sx * 0.502, 0, pz]}>
                <boxGeometry args={[0.08, 0.16, 0.62]} />
                <meshStandardMaterial color="#0b0e14" roughness={0.85} />
              </mesh>
            ))}
            {/* Right-edge HDMI & SD card slot */}
            {[-1.8, 0.1].map((pz, i) => (
              <mesh key={i} position={[sx * 0.502, 0, pz]}>
                <boxGeometry args={[0.08, 0.18, 0.95]} />
                <meshStandardMaterial color="#0b0e14" roughness={0.85} />
              </mesh>
            ))}
          </>
        )}
      </group>
    );
  }

  if (id === 'arch_laptop_lid') {
    return (
      <group>
        <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
          <boxGeometry args={[sx, sy, sz]} />
          <meshStandardMaterial
            color={part.color}
            metalness={isGhost ? 0.08 : 0.76}
            roughness={isGhost ? 0.85 : 0.24}
            bumpMap={!isGhost ? textures.metalBrushedBump : null}
            bumpScale={0.004}
            transparent={transparent}
            opacity={effectiveOpacity}
            depthWrite={!transparent}
          />
          {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
        </mesh>
        {/* Black anodized display hinge clutch bar along rear edge (-Z) */}
        {!isGhost && (
          <mesh position={[0, sy * 0.55, -sz * 0.48]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.28, 0.28, sx * 0.68, 16]} />
            <meshStandardMaterial color="#10141c" roughness={0.42} metalness={0.3} />
          </mesh>
        )}
      </group>
    );
  }

  if (id === 'arch_laptop_battery') {
    // 6-cell segmented matte-black Li-Po battery pack with white stretch-release adhesive pull tabs!
    const cellW = sx * 0.3;
    const cellD = sz * 0.44;
    const cols = [-sx * 0.33, 0, sx * 0.33];
    const rows = [-sz * 0.24, sz * 0.24];
    return (
      <group>
        {/* Thin carrier frame */}
        <mesh position={[0, -sy * 0.34, 0]}>
          <boxGeometry args={[sx * 0.98, sy * 0.2, sz * 0.96]} />
          <meshStandardMaterial color="#10141c" roughness={0.75} transparent={transparent} opacity={effectiveOpacity} />
          {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
        </mesh>
        {/* 6 Matte-Black Li-Po Cells */}
        {cols.map((cx, ci) =>
          rows.map((cz, ri) => (
            <mesh key={`${ci}-${ri}`} position={[cx, 0.04, cz]} castShadow={!isGhost} receiveShadow={!isGhost}>
              <boxGeometry args={[cellW, sy * 0.85, cellD]} />
              <meshStandardMaterial
                color="#181d27"
                metalness={0.14}
                roughness={0.52}
                transparent={transparent}
                opacity={effectiveOpacity}
              />
              {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
            </mesh>
          ))
        )}
        {/* Stretch-release pull-tab adhesive strips protruding from under the battery cells + central BMU rail */}
        {!isGhost && (
          <>
            {[-sx * 0.36, -sx * 0.24, -sx * 0.08, sx * 0.08, sx * 0.24, sx * 0.36].map((tx, i) => (
              <group key={`pull-front-${i}`} position={[tx, -sy * 0.24, sz * 0.51]}>
                {/* White stretch-release strip */}
                <mesh>
                  <boxGeometry args={[0.42, 0.04, 0.58]} />
                  <meshStandardMaterial
                    color={isAdhesivePeelStep ? '#38bdf8' : '#e2e8f0'}
                    emissive={isAdhesivePeelStep ? '#0ea5e9' : '#000000'}
                    emissiveIntensity={isAdhesivePeelStep ? 0.75 : 0}
                    roughness={0.55}
                  />
                </mesh>
                {/* Black pull-tab grip tongue at the tip */}
                <mesh position={[0, 0.03, 0.24]}>
                  <boxGeometry args={[0.46, 0.05, 0.2]} />
                  <meshStandardMaterial
                    color={isAdhesivePeelStep ? '#f59e0b' : '#0f172a'}
                    emissive={isAdhesivePeelStep ? '#f59e0b' : '#000000'}
                    emissiveIntensity={isAdhesivePeelStep ? 0.85 : 0}
                    roughness={0.45}
                  />
                </mesh>
              </group>
            ))}
            {/* Trackpad-cavity inner pull-tabs */}
            {[-sx * 0.14, 0, sx * 0.14].map((tx, i) => (
              <mesh key={`pull-inner-${i}`} position={[tx, sy * 0.48, sz * 0.02]}>
                <boxGeometry args={[0.52, 0.035, 0.34]} />
                <meshStandardMaterial
                  color={isAdhesivePeelStep ? '#f59e0b' : '#f1f5f9'}
                  emissive={isAdhesivePeelStep ? '#f59e0b' : '#000000'}
                  emissiveIntensity={isAdhesivePeelStep ? 0.8 : 0}
                  roughness={0.55}
                />
              </mesh>
            ))}
            <mesh position={[0, sy * 0.46, -sz * 0.48]}>
              <boxGeometry args={[3.4, 0.08, 0.55]} />
              <meshStandardMaterial color="#0d1118" roughness={0.44} metalness={0.2} />
            </mesh>
          </>
        )}
      </group>
    );
  }

  if (id === 'arch_laptop_battery_bracket') {
    return (
      <group>
        {/* BMU daughterboard & battery power connector housing */}
        <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
          <boxGeometry args={[sx, sy, sz]} />
          <meshStandardMaterial
            color="#1c2432"
            metalness={0.55}
            roughness={0.32}
            transparent={transparent}
            opacity={effectiveOpacity}
          />
          {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
        </mesh>
        {!isGhost && (
          <>
            {/* Gold-plated screw boss & hinged power contact clip */}
            <mesh position={[0, sy * 0.58, 0]}>
              <cylinderGeometry args={[0.24, 0.26, 0.07, 16]} />
              <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.22} />
            </mesh>
            <mesh position={[-sx * 0.28, sy * 0.55, 0.14]}>
              <boxGeometry args={[0.62, 0.06, 0.42]} />
              <meshStandardMaterial color="#d97706" metalness={0.4} roughness={0.35} />
            </mesh>
          </>
        )}
      </group>
    );
  }

  if (id === 'arch_laptop_trackpad_bracket') {
    return (
      <group>
        {/* Machined brushed-steel retainer bracket over trackpad flex connector */}
        <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
          <boxGeometry args={[sx, sy, sz]} />
          <meshStandardMaterial
            color="#94a3b8"
            metalness={0.86}
            roughness={0.24}
            transparent={transparent}
            opacity={effectiveOpacity}
          />
          {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
        </mesh>
        {!isGhost && (
          <>
            {/* Two recessed Torx T3 screw eyelets */}
            {[-sx * 0.34, sx * 0.34].map((ex, i) => (
              <mesh key={i} position={[ex, sy * 0.56, 0]}>
                <cylinderGeometry args={[0.14, 0.14, 0.04, 14]} />
                <meshStandardMaterial color="#0f172a" roughness={0.7} />
              </mesh>
            ))}
          </>
        )}
      </group>
    );
  }

  if (id === 'arch_laptop_pcb') {
    return (
      <group>
        {/* Matte-black Apple/modern laptop logic board PCB */}
        <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
          <boxGeometry args={[sx, sy, sz]} />
          <meshStandardMaterial
            color="#11161f"
            metalness={0.22}
            roughness={0.34}
            transparent={transparent}
            opacity={effectiveOpacity}
          />
          {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
        </mesh>
        {!isGhost && (
          <>
            {/* Central SoC / CPU heatsink block */}
            <mesh position={[0, sy * 0.72, -0.1]} castShadow>
              <boxGeometry args={[3.6, 0.2, 2.3]} />
              <meshStandardMaterial color="#202734" metalness={0.65} roughness={0.3} />
            </mesh>
            {/* Copper thermal heatpipe spanning to left & right fans */}
            <mesh position={[0, sy * 0.85, -0.55]} castShadow>
              <boxGeometry args={[sx * 0.68, 0.14, 0.52]} />
              <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.24} />
            </mesh>
            {/* Brushed metal EMI shields & gold SMD capacitor banks */}
            {[-4.2, 4.2].map((x, i) => (
              <mesh key={i} position={[x, sy * 0.65, 0.55]}>
                <boxGeometry args={[1.9, 0.14, 1.35]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.26} />
              </mesh>
            ))}
            {[-2.4, -1.6, 1.6, 2.4].map((x, i) => (
              <mesh key={i} position={[x, sy * 0.6, 1.1]}>
                <boxGeometry args={[0.42, 0.08, 0.32]} />
                <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.2} />
              </mesh>
            ))}
          </>
        )}
      </group>
    );
  }

  if (id === 'arch_laptop_fans') {
    // Dual radial cooling fans with curved turbine blades & copper exhaust fins
    return (
      <group>
        {[-sx * 0.38, sx * 0.38].map((fx, fi) => (
          <group key={fi} position={[fx, 0, 0]}>
            {/* Matte dark metal fan housing */}
            <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
              <boxGeometry args={[3.15, sy, 2.95]} />
              <meshStandardMaterial
                color="#1c222e"
                metalness={0.45}
                roughness={0.36}
                transparent={transparent}
                opacity={effectiveOpacity}
              />
              {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
            </mesh>
            {!isGhost && (
              <>
                {/* Recessed turbine impeller ring + hub */}
                <mesh position={[0, sy * 0.52, 0.05]}>
                  <cylinderGeometry args={[1.22, 1.24, 0.08, 24]} />
                  <meshStandardMaterial color="#0b0f16" roughness={0.7} />
                </mesh>
                <mesh position={[0, sy * 0.56, 0.05]}>
                  <cylinderGeometry args={[0.46, 0.48, 0.1, 18]} />
                  <meshStandardMaterial color="#94a3b8" metalness={0.82} roughness={0.25} />
                </mesh>
                {/* Radial impeller blades */}
                {Array.from({ length: 8 }).map((_, bi) => (
                  <mesh
                    key={bi}
                    position={[0, sy * 0.54, 0.05]}
                    rotation={[0, (bi / 8) * Math.PI * 2, 0]}
                  >
                    <boxGeometry args={[2.18, 0.04, 0.12]} />
                    <meshStandardMaterial color="#334155" metalness={0.35} roughness={0.45} />
                  </mesh>
                ))}
                {/* Copper exhaust fin stack along rear hinge edge */}
                <mesh position={[0, 0, -1.58]}>
                  <boxGeometry args={[2.95, sy * 0.85, 0.28]} />
                  <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.28} />
                </mesh>
              </>
            )}
          </group>
        ))}
      </group>
    );
  }

  if (id === 'arch_laptop_trackpad') {
    return (
      <group>
        <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
          <boxGeometry args={[sx, sy, sz]} />
          <meshStandardMaterial
            color="#263042"
            metalness={0.38}
            roughness={0.12}
            transparent={transparent}
            opacity={effectiveOpacity}
          />
          {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
        </mesh>
        {!isGhost && (
          <mesh position={[0, sy * 0.52, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[sx * 0.88, sz * 0.86]} />
            <meshStandardMaterial color="#1a2230" metalness={0.5} roughness={0.1} />
          </mesh>
        )}
      </group>
    );
  }

  if (id === 'arch_laptop_speakers') {
    return (
      <group>
        {[-sx * 0.45, sx * 0.45].map((x, i) => (
          <group key={i} position={[x, 0, 0]}>
            <mesh castShadow={!isGhost}>
              <boxGeometry args={[1.45, sy, sz]} />
              <meshStandardMaterial
                color="#1b212c"
                metalness={0.2}
                roughness={0.56}
                transparent={transparent}
                opacity={effectiveOpacity}
              />
              {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
            </mesh>
            {!isGhost && (
              <mesh position={[0, sy * 0.52, 0]}>
                <boxGeometry args={[1.05, 0.04, sz * 0.78]} />
                <meshStandardMaterial color="#334155" metalness={0.62} roughness={0.38} />
              </mesh>
            )}
          </group>
        ))}
      </group>
    );
  }

  // ===================== SMARTPHONE =====================
  if (id === 'arch_phone_back_glass') {
    return (
      <group>
        <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
          <boxGeometry args={[sx, sy, sz]} />
          <meshStandardMaterial
            color={part.color}
            metalness={isGhost ? 0.05 : 0.48}
            roughness={isGhost ? 0.85 : 0.16}
            transparent={transparent}
            opacity={effectiveOpacity}
          />
          {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
        </mesh>
        {!isGhost && (
          <>
            {/* Raised Triple-Lens Camera Island Plateau */}
            <group position={[-sx * 0.24, sy * 0.72, -sz * 0.34]}>
              <mesh castShadow>
                <boxGeometry args={[sx * 0.4, 0.18, sx * 0.4]} />
                <meshStandardMaterial color="#1f2736" metalness={0.55} roughness={0.22} />
              </mesh>
              {[
                [-0.62, -0.62],
                [-0.62, 0.62],
                [0.62, 0],
              ].map(([lx, lz], i) => (
                <mesh key={i} position={[lx, 0.12, lz]}>
                  <cylinderGeometry args={[0.42, 0.44, 0.14, 20]} />
                  <meshStandardMaterial color="#090d14" metalness={0.85} roughness={0.1} />
                </mesh>
              ))}
            </group>
            {/* MagSafe / Qi Wireless Charging Coil Ring */}
            <mesh position={[0, sy * 0.52, 0.4]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[1.65, 2.05, 32]} />
              <meshStandardMaterial color="#64748b" metalness={0.7} roughness={0.3} />
            </mesh>
          </>
        )}
      </group>
    );
  }

  if (id === 'arch_phone_battery' || id === 'arch_tablet_battery' || id === 'arch_hh_battery' || id === 'arch_ctrl_battery' || id === 'arch_gen_battery') {
    return (
      <group>
        <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
          <boxGeometry args={[sx, sy, sz]} />
          <meshStandardMaterial
            color="#171c26"
            metalness={0.14}
            roughness={0.5}
            transparent={transparent}
            opacity={effectiveOpacity}
          />
          {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
        </mesh>
        {!isGhost && (
          <>
            {/* Neutral minimalist Li-ion stripe & white pull tabs (no 3DS label!) */}
            <mesh position={[0, sy * 0.51, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[sx * 0.72, sz * 0.18]} />
              <meshStandardMaterial color="#38bdf8" roughness={0.42} metalness={0.2} />
            </mesh>
            {[-sx * 0.28, sx * 0.28].map((x, i) => (
              <mesh key={i} position={[x, sy * 0.48, sz * 0.48]}>
                <boxGeometry args={[0.55, 0.03, 0.35]} />
                <meshStandardMaterial color="#f1f5f9" roughness={0.65} />
              </mesh>
            ))}
          </>
        )}
      </group>
    );
  }

  if (id === 'arch_phone_pcb' || id === 'arch_tablet_pcb' || id === 'arch_ctrl_pcb' || id === 'arch_hh_pcb' || id === 'arch_con_pcb' || id === 'arch_gen_pcb') {
    return (
      <group>
        <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
          <boxGeometry args={[sx, sy, sz]} />
          <meshStandardMaterial
            color={part.color}
            metalness={0.22}
            roughness={0.35}
            transparent={transparent}
            opacity={effectiveOpacity}
          />
          {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
        </mesh>
        {!isGhost && (
          <>
            {/* Brushed RF shield can + main SoC IC + gold test pads */}
            <mesh position={[-sx * 0.18, sy * 0.72, -sz * 0.12]} castShadow>
              <boxGeometry args={[sx * 0.34, 0.16, sz * 0.36]} />
              <meshStandardMaterial color="#b4bfcc" metalness={0.85} roughness={0.26} />
            </mesh>
            <mesh position={[sx * 0.2, sy * 0.68, sz * 0.14]} castShadow>
              <boxGeometry args={[sx * 0.24, 0.14, sz * 0.26]} />
              <meshStandardMaterial color="#141923" metalness={0.18} roughness={0.44} />
            </mesh>
            <mesh position={[0, sy * 0.6, -sz * 0.36]}>
              <boxGeometry args={[sx * 0.45, 0.08, 0.24]} />
              <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.22} />
            </mesh>
          </>
        )}
      </group>
    );
  }

  // ===================== CONTROLLER =====================
  if (id === 'arch_ctrl_front_shell' || id === 'arch_ctrl_back_shell') {
    return (
      <group>
        {/* Central ergonomic bridge */}
        <mesh position={[0, 0, -sz * 0.12]} castShadow={!isGhost} receiveShadow={!isGhost}>
          <boxGeometry args={[sx * 0.78, sy, sz * 0.66]} />
          <meshStandardMaterial
            color={part.color}
            metalness={0.14}
            roughness={0.44}
            transparent={transparent}
            opacity={effectiveOpacity}
          />
          {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
        </mesh>
        {/* Left & Right ergonomic handle grips */}
        {[-sx * 0.36, sx * 0.36].map((gx, i) => (
          <mesh
            key={i}
            position={[gx, -0.02, sz * 0.18]}
            rotation={[0, i === 0 ? 0.22 : -0.22, 0]}
            castShadow={!isGhost}
          >
            <boxGeometry args={[sx * 0.26, sy * 0.94, sz * 0.64]} />
            <meshStandardMaterial
              color={part.color}
              metalness={0.14}
              roughness={0.46}
              transparent={transparent}
              opacity={effectiveOpacity}
            />
            {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
          </mesh>
        ))}
      </group>
    );
  }

  if (id === 'arch_ctrl_rumble') {
    return (
      <group>
        {[-sx * 0.42, sx * 0.42].map((rx, i) => (
          <group key={i} position={[rx, 0, 0]} rotation={[0.15, i === 0 ? 0.22 : -0.22, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow={!isGhost}>
              <cylinderGeometry args={[0.58, 0.58, 1.55, 18]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.82} roughness={0.26} transparent={transparent} opacity={effectiveOpacity} />
            </mesh>
            {!isGhost && (
              <mesh position={[0, 0, 1.05]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.66, 0.66, 0.55, 16, 1, false, 0, Math.PI]} />
                <meshStandardMaterial color="#ca8a04" metalness={0.88} roughness={0.24} />
              </mesh>
            )}
          </group>
        ))}
      </group>
    );
  }

  // ===================== CONSOLE / HANDHELD COOLING =====================
  if (id === 'arch_con_fan' || id === 'arch_hh_cooling') {
    return (
      <group>
        <mesh castShadow={!isGhost}>
          <boxGeometry args={[sx, sy, sz]} />
          <meshStandardMaterial color="#1e2430" metalness={0.5} roughness={0.34} transparent={transparent} opacity={effectiveOpacity} />
          {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
        </mesh>
        {!isGhost && (
          <>
            <mesh position={[-sx * 0.14, sy * 0.52, 0]}>
              <cylinderGeometry args={[Math.min(sx, sz) * 0.36, Math.min(sx, sz) * 0.36, 0.12, 24]} />
              <meshStandardMaterial color="#0b0f16" roughness={0.65} />
            </mesh>
            <mesh position={[sx * 0.22, sy * 0.45, -sz * 0.18]}>
              <boxGeometry args={[sx * 0.42, 0.16, 0.45]} />
              <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.24} />
            </mesh>
          </>
        )}
      </group>
    );
  }

  // ===================== DISPLAYS (Tablet / Phone / Handheld / Generic) =====================
  if (part.kind === 'lcd') {
    return (
      <group>
        <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
          <boxGeometry args={[sx, sy, sz]} />
          <meshStandardMaterial
            color={part.color}
            metalness={0.35}
            roughness={0.22}
            transparent={transparent}
            opacity={effectiveOpacity}
          />
          {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
        </mesh>
        {!isGhost && (
          <mesh position={[0, sy * 0.51, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[sx * 0.92, sz * 0.9]} />
            <meshStandardMaterial map={textures.lcdGlassDiffuse} metalness={0.24} roughness={0.07} />
          </mesh>
        )}
      </group>
    );
  }

  // Fallback detailed beveled enclosure / module
  return (
    <mesh castShadow={!isGhost} receiveShadow={!isGhost}>
      <boxGeometry args={[sx, sy, sz]} />
      <meshStandardMaterial
        color={part.color}
        metalness={isGhost ? 0.05 : part.metalness ?? 0.32}
        roughness={isGhost ? 0.85 : part.roughness ?? 0.42}
        bumpMap={!isGhost && part.kind === 'shell' ? textures.metalBrushedBump : null}
        bumpScale={0.003}
        transparent={transparent}
        opacity={effectiveOpacity}
        depthWrite={!transparent}
      />
      {outlineColor && !isGhost && <Edges threshold={15} color={outlineColor} />}
    </mesh>
  );
};
