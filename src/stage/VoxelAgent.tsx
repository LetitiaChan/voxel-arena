import { RefObject, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { AgentRenderState } from '../engine/types'

interface VoxelAgentProps {
  agent: AgentRenderState
  say?: string
  selected: boolean
  speaking: boolean
  onSelect: () => void
  overlayRef: RefObject<HTMLDivElement | null>
  showBubbles: boolean
}

export function VoxelAgent({
  agent,
  say,
  selected,
  speaking,
  onSelect,
  overlayRef,
  showBubbles,
}: VoxelAgentProps) {
  const groupRef = useRef<THREE.Group>(null)
  const labelRef = useRef<HTMLDivElement>(null)
  const leftArmRef = useRef<THREE.Mesh>(null)
  const rightArmRef = useRef<THREE.Mesh>(null)
  const leftLegRef = useRef<THREE.Mesh>(null)
  const rightLegRef = useRef<THREE.Mesh>(null)
  const phaseRef = useRef(0)

  const targetVec = useRef(new THREE.Vector3(...agent.position))
  const tmpCamDir = useRef(new THREE.Vector3())
  const tmpToAgent = useRef(new THREE.Vector3())
  targetVec.current.set(agent.position[0], agent.position[1], agent.position[2])

  useFrame((state, delta) => {
    phaseRef.current += delta
    const g = groupRef.current
    if (!g) return

    // 隐藏位于相机背后或贴近镜头的小人名牌，避免遮挡画面或穿模到对话框上
    if (labelRef.current) {
      state.camera.getWorldDirection(tmpCamDir.current)
      tmpToAgent.current.copy(g.position).sub(state.camera.position)
      const forwardDist = tmpToAgent.current.dot(tmpCamDir.current)
      const visible = forwardDist > 2.2 && agent.status !== 'fallen'
      labelRef.current.style.opacity = visible ? '1' : '0'
    }

    // Smoothly interpolate toward current logical position
    const lerpAlpha = 1 - Math.exp(-delta * 6.5)
    g.position.lerp(targetVec.current, lerpAlpha)

    const dist = g.position.distanceTo(targetVec.current)
    const isMoving = dist > 0.08
    const walkSwing = isMoving ? Math.sin(phaseRef.current * 14) * 0.7 : Math.sin(phaseRef.current * 2.4) * 0.06

    if (leftArmRef.current) leftArmRef.current.rotation.x = walkSwing
    if (rightArmRef.current) rightArmRef.current.rotation.x = -walkSwing
    if (leftLegRef.current) leftLegRef.current.rotation.x = -walkSwing * 0.85
    if (rightLegRef.current) rightLegRef.current.rotation.x = walkSwing * 0.85

    // Smooth yaw turn
    const diff = ((agent.rotationY - g.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI
    g.rotation.y += diff * Math.min(1, delta * 8)

    if (agent.status === 'fallen') {
      g.rotation.z += delta * 2.2
    } else {
      g.rotation.z *= Math.max(0, 1 - delta * 8)
    }
  })

  return (
    <group
      ref={groupRef}
      position={agent.position}
      onClick={(e) => {
        e.stopPropagation()
        onSelect()
      }}
    >
      {/* Selection / speaking halo */}
      {(selected || speaking) && (
        <mesh position={[0, -0.42, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.52, 0.72, 24]} />
          <meshStandardMaterial
            color={speaking ? '#34d399' : '#fde047'}
            emissive={speaking ? '#10b981' : '#facc15'}
            emissiveIntensity={speaking ? 2.1 : 1.6}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* Holder crown */}
      {agent.isHolder && (
        <mesh position={[0, 1.62, 0]}>
          <boxGeometry args={[0.46, 0.14, 0.46]} />
          <meshStandardMaterial color="#facc15" emissive="#f59e0b" emissiveIntensity={1.1} metalness={0.5} roughness={0.2} />
        </mesh>
      )}

      {/* Legs */}
      <mesh ref={leftLegRef} position={[-0.14, -0.1, 0]} castShadow>
        <boxGeometry args={[0.24, 0.62, 0.24]} />
        <meshStandardMaterial color="#1e293b" roughness={0.85} />
      </mesh>
      <mesh ref={rightLegRef} position={[0.14, -0.1, 0]} castShadow>
        <boxGeometry args={[0.24, 0.62, 0.24]} />
        <meshStandardMaterial color="#1e293b" roughness={0.85} />
      </mesh>

      {/* Torso (colored armor) */}
      <mesh position={[0, 0.56, 0]} castShadow>
        <boxGeometry args={[0.56, 0.72, 0.32]} />
        <meshStandardMaterial color={agent.color} roughness={0.6} />
      </mesh>

      {/* Arms */}
      <mesh ref={leftArmRef} position={[-0.4, 0.56, 0]} castShadow>
        <boxGeometry args={[0.22, 0.66, 0.22]} />
        <meshStandardMaterial color={agent.color} roughness={0.65} />
      </mesh>
      <mesh ref={rightArmRef} position={[0.4, 0.56, 0]} castShadow>
        <boxGeometry args={[0.22, 0.66, 0.22]} />
        <meshStandardMaterial color={agent.color} roughness={0.65} />
      </mesh>

      {/* Held item */}
      {agent.holdingItem === 'block' && (
        <mesh position={[0.48, 0.38, 0.24]} castShadow>
          <boxGeometry args={[0.28, 0.28, 0.28]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.9} />
        </mesh>
      )}
      {agent.holdingItem === 'gold' && (
        <mesh position={[0.48, 0.38, 0.24]} castShadow>
          <boxGeometry args={[0.26, 0.2, 0.26]} />
          <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.4} metalness={0.6} roughness={0.25} />
        </mesh>
      )}
      {agent.holdingItem === 'pickaxe' && (
        <mesh position={[0.44, 0.42, 0.22]} rotation={[0.5, 0, 0]} castShadow>
          <boxGeometry args={[0.08, 0.52, 0.08]} />
          <meshStandardMaterial color="#a16207" roughness={0.8} />
        </mesh>
      )}

      {/* Head + voxel helmet cap */}
      <mesh position={[0, 1.2, 0]} castShadow>
        <boxGeometry args={[0.52, 0.52, 0.52]} />
        <meshStandardMaterial color={agent.headColor} roughness={0.55} />
      </mesh>
      <mesh position={[0, 1.43, -0.02]} castShadow>
        <boxGeometry args={[0.58, 0.14, 0.58]} />
        <meshStandardMaterial color={agent.color} roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.24, -0.25]} castShadow>
        <boxGeometry args={[0.56, 0.44, 0.12]} />
        <meshStandardMaterial color={agent.color} roughness={0.55} />
      </mesh>

      {/* Eyes */}
      <mesh position={[-0.12, 1.2, 0.27]}>
        <boxGeometry args={[0.09, 0.09, 0.02]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.12, 1.2, 0.27]}>
        <boxGeometry args={[0.09, 0.09, 0.02]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>

      {/* Floating crisp voxel name label (reference style, fixed readable size so close agents never blow up) */}
      <Html
        portal={overlayRef as RefObject<HTMLElement>}
        position={[0, 1.92, 0]}
        center
        zIndexRange={[10, 0]}
        style={{ pointerEvents: 'none' }}
      >
        <div
          ref={labelRef}
          className="flex flex-col items-center gap-1 select-none whitespace-nowrap transition-opacity duration-150"
        >
          {showBubbles && say && (
            <div
              className={`max-w-[230px] whitespace-normal rounded-xl border-2 border-neutral-950 px-2.5 py-1 text-[11px] font-bold leading-snug shadow-[0_3px_0_#111] transition ${
                speaking
                  ? 'bg-[#fffef7] text-neutral-950 ring-2 ring-emerald-400'
                  : 'bg-white/95 text-neutral-900'
              }`}
            >
              {say}
            </div>
          )}
          <div
            className={`font-mono text-[14px] font-black tracking-wider transition-transform ${
              speaking ? 'scale-115' : ''
            }`}
            style={{
              color:
                agent.nameplateColor ??
                (agent.id === 'GPT'
                  ? '#4ade80'
                  : agent.id === 'Gemini'
                    ? '#60a5fa'
                    : agent.id === 'Claude'
                      ? '#fbbf24'
                      : agent.id === 'DeepSeek'
                        ? '#c084fc'
                        : agent.color),
              textShadow:
                '0 1.5px 0 #111, 0 -1.5px 0 #111, 1.5px 0 0 #111, -1.5px 0 0 #111, 1.5px 1.5px 0 #111, -1.5px 1.5px 0 #111',
            }}
          >
            {agent.name}
          </div>
        </div>
      </Html>
    </group>
  )
}
