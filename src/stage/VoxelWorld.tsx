import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { AgentRenderState, VisualEffect, VoxelBlock, WhisperLink } from '../engine/types'

interface VoxelWorldProps {
  blocks: VoxelBlock[]
  effects: VisualEffect[]
  whispers: WhisperLink[]
  agents: AgentRenderState[]
  timeOfDay?: 'day' | 'dusk' | 'night'
}

const dummy = new THREE.Object3D()
const tmpColor = new THREE.Color()

function InstancedBlockGroup({
  blocks,
  roughness = 0.85,
  metalness = 0.05,
  emissiveIntensity = 0,
  transparent = false,
  opacity = 1,
  scale = [1, 1, 1] as [number, number, number],
  yOffset = 0,
  castShadow = true,
  receiveShadow = true,
}: {
  blocks: VoxelBlock[]
  roughness?: number
  metalness?: number
  emissiveIntensity?: number
  transparent?: boolean
  opacity?: number
  scale?: [number, number, number]
  yOffset?: number
  castShadow?: boolean
  receiveShadow?: boolean
}) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const capacity = Math.max(1, blocks.length)

  useEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    mesh.count = blocks.length
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i]
      dummy.position.set(b.x, b.y + yOffset, b.z)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(scale[0], scale[1], scale[2])
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      tmpColor.set(b.color)
      mesh.setColorAt(i, tmpColor)
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [blocks, scale, yOffset])

  if (blocks.length === 0) return null

  return (
    <instancedMesh
      key={capacity}
      ref={ref}
      args={[undefined, undefined, capacity]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial
        roughness={roughness}
        metalness={metalness}
        emissive={emissiveIntensity > 0 ? '#ffffff' : '#000000'}
        emissiveIntensity={emissiveIntensity}
        transparent={transparent}
        opacity={opacity}
      />
    </instancedMesh>
  )
}

function CampfireNode({ x, y, z }: { x: number; y: number; z: number }) {
  const flameRef = useRef<THREE.Mesh>(null)
  const timeRef = useRef(0)

  useFrame((_, delta) => {
    timeRef.current += delta
    if (flameRef.current) {
      const s = 0.85 + Math.sin(timeRef.current * 9) * 0.18
      flameRef.current.scale.set(0.45 * s, 0.7 * s, 0.45 * s)
      flameRef.current.position.y = y + 0.15 + Math.sin(timeRef.current * 6) * 0.06
    }
  })

  return (
    <group>
      <mesh position={[x, y - 0.35, z]} castShadow receiveShadow>
        <boxGeometry args={[0.8, 0.25, 0.8]} />
        <meshStandardMaterial color="#5c3a21" roughness={0.95} />
      </mesh>
      <mesh ref={flameRef} position={[x, y + 0.15, z]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={2.2} roughness={0.3} />
      </mesh>
      <pointLight position={[x, y + 0.9, z]} color="#fb923c" intensity={18} distance={10} decay={2} />
    </group>
  )
}

function EffectBurst({ effect }: { effect: VisualEffect }) {
  const groupRef = useRef<THREE.Group>(null)
  const ageRef = useRef(0)

  const seeds = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => {
        const angle = (i / 18) * Math.PI * 2 + (i % 3) * 0.4
        const speed = 1.4 + (i % 5) * 0.55
        const vy = 1.2 + (i % 4) * 0.7
        return { vx: Math.cos(angle) * speed, vy, vz: Math.sin(angle) * speed }
      }),
    [],
  )

  useFrame((_, delta) => {
    ageRef.current = (ageRef.current + delta) % 2.4
    const t = ageRef.current
    const g = groupRef.current
    if (!g) return
    g.children.forEach((child, idx) => {
      const s = seeds[idx]
      if (!s) return
      if (effect.type === 'explosion' || effect.type === 'fall') {
        child.position.set(s.vx * t, Math.max(-4, s.vy * t - 2.6 * t * t), s.vz * t)
        child.rotation.set(t * 4, t * 3, 0)
        const sc = Math.max(0.05, 0.35 * (1 - t / 2.4))
        child.scale.setScalar(sc)
      } else {
        const angle = t * 2.2 + (idx / seeds.length) * Math.PI * 2
        const r = 0.8 + Math.sin(t * 3 + idx) * 0.35
        child.position.set(Math.cos(angle) * r, (t * 1.4 + (idx % 4) * 0.35) % 2.8, Math.sin(angle) * r)
        child.scale.setScalar(0.18 + Math.sin(t * 6 + idx) * 0.05)
      }
    })
  })

  return (
    <group ref={groupRef} position={effect.position}>
      {seeds.map((_, i) => (
        <mesh key={i}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial
            color={effect.color ?? '#facc15'}
            emissive={effect.color ?? '#facc15'}
            emissiveIntensity={1.6}
          />
        </mesh>
      ))}
    </group>
  )
}

function WhisperArc({ fromPos, toPos }: { fromPos: [number, number, number]; toPos: [number, number, number] }) {
  const geom = useMemo(() => {
    const start = new THREE.Vector3(fromPos[0], fromPos[1] + 2.0, fromPos[2])
    const end = new THREE.Vector3(toPos[0], toPos[1] + 2.0, toPos[2])
    const mid = start.clone().lerp(end, 0.5)
    mid.y += Math.max(1.8, start.distanceTo(end) * 0.18)
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end)
    return new THREE.TubeGeometry(curve, 24, 0.028, 6, false)
  }, [fromPos, toPos])

  useEffect(() => () => geom.dispose(), [geom])

  return (
    <mesh geometry={geom}>
      <meshStandardMaterial
        color="#f0abfc"
        emissive="#d946ef"
        emissiveIntensity={1.1}
        transparent
        opacity={0.38}
      />
    </mesh>
  )
}

function FloatingClouds({ timeOfDay = 'day' }: { timeOfDay?: 'day' | 'dusk' | 'night' }) {
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const groupRef = useRef<THREE.Group>(null)

  // 参考图同款高空 Minecraft 体素云毯（y=9.5..11.5，落在纵深镜头的上半天际），单 InstancedMesh 绘制
  const clouds = useMemo(() => {
    const list: Array<{ pos: [number, number, number]; scale: [number, number, number] }> = []
    for (let ix = 0; ix <= 14; ix++) {
      for (let iz = -6; iz <= 6; iz++) {
        const seed = Math.abs(Math.sin(ix * 12.9898 + iz * 78.233) * 43758.5453) % 1
        if (seed < 0.28) continue
        const w = 3.2 + ((seed * 19) % 4.5)
        const d = 2.6 + ((seed * 29) % 3.5)
        const y = 9.8 + (seed > 0.72 ? 0.9 : 0)
        list.push({
          pos: [ix * 6.8 + (seed - 0.5) * 3, y, iz * 5.2 + ((seed * 13) % 2.4) - 1.2],
          scale: [w, 0.45, d],
        })
      }
    }
    return list
  }, [])

  useEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    mesh.count = clouds.length
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i]
      dummy.position.set(c.pos[0], c.pos[1], c.pos[2])
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(c.scale[0], c.scale[1], c.scale[2])
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [clouds])

  useFrame((_, delta) => {
    if (!groupRef.current) return
    groupRef.current.position.z = ((groupRef.current.position.z + delta * 0.16 + 12) % 24) - 12
  })

  const cloudColor = timeOfDay === 'night' ? '#475569' : timeOfDay === 'dusk' ? '#f7eae5' : '#ffffff'
  const cloudOpacity = timeOfDay === 'night' ? 0.2 : 0.36

  return (
    <group ref={groupRef}>
      <instancedMesh ref={meshRef} args={[undefined, undefined, Math.max(1, clouds.length)]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color={cloudColor} transparent opacity={cloudOpacity} depthWrite={false} fog={false} />
      </instancedMesh>
    </group>
  )
}

export function VoxelWorld({ blocks, effects, whispers, agents, timeOfDay = 'day' }: VoxelWorldProps) {
  const buckets = useMemo(() => {
    const solid: VoxelBlock[] = []
    const leaf: VoxelBlock[] = []
    const emissive: VoxelBlock[] = []
    const glass: VoxelBlock[] = []
    const water: VoxelBlock[] = []
    const lava: VoxelBlock[] = []
    const button: VoxelBlock[] = []
    const plate: VoxelBlock[] = []
    const chest: VoxelBlock[] = []
    const campfires: VoxelBlock[] = []

    for (const b of blocks) {
      switch (b.kind) {
        case 'leaf':
          leaf.push(b)
          break
        case 'emissive':
          emissive.push(b)
          break
        case 'glass':
          glass.push(b)
          break
        case 'water':
          water.push(b)
          break
        case 'lava':
          lava.push(b)
          break
        case 'button':
          button.push(b)
          break
        case 'plate':
          plate.push(b)
          break
        case 'chest':
          chest.push(b)
          break
        case 'campfire':
          campfires.push(b)
          break
        default:
          solid.push(b)
      }
    }
    return { solid, leaf, emissive, glass, water, lava, button, plate, chest, campfires }
  }, [blocks])

  const agentPosMap = useMemo(() => {
    const map: Record<string, [number, number, number]> = {}
    for (const a of agents) map[a.id] = a.position
    return map
  }, [agents])

  return (
    <group>
      <InstancedBlockGroup blocks={buckets.solid} roughness={0.86} />
      <InstancedBlockGroup blocks={buckets.leaf} roughness={0.92} scale={[0.98, 0.98, 0.98]} />
      <InstancedBlockGroup
        blocks={buckets.emissive}
        roughness={0.25}
        emissiveIntensity={0.85}
        castShadow={false}
      />
      <InstancedBlockGroup
        blocks={buckets.glass}
        roughness={0.15}
        transparent
        opacity={0.48}
        castShadow={false}
      />
      <InstancedBlockGroup
        blocks={buckets.water}
        roughness={0.12}
        transparent
        opacity={0.78}
        scale={[1, 0.85, 1]}
        yOffset={-0.07}
        castShadow={false}
      />
      <InstancedBlockGroup
        blocks={buckets.lava}
        roughness={0.3}
        emissiveIntensity={1.2}
        scale={[1, 0.85, 1]}
        yOffset={-0.07}
        castShadow={false}
      />
      <InstancedBlockGroup
        blocks={buckets.button}
        roughness={0.4}
        scale={[0.42, 0.16, 0.42]}
        yOffset={-0.42}
      />
      <InstancedBlockGroup
        blocks={buckets.plate}
        roughness={0.3}
        metalness={0.4}
        scale={[0.85, 0.12, 0.85]}
        yOffset={-0.44}
      />
      <InstancedBlockGroup
        blocks={buckets.chest}
        roughness={0.45}
        metalness={0.35}
        scale={[0.86, 0.86, 0.86]}
        yOffset={-0.07}
      />
      {buckets.campfires.map((cf, i) => (
        <CampfireNode key={`${cf.x}-${cf.z}-${i}`} x={cf.x} y={cf.y} z={cf.z} />
      ))}
      {effects.map((ef) => (
        <EffectBurst key={ef.id} effect={ef} />
      ))}
      {whispers.map((w, idx) => {
        const fp = agentPosMap[w.from]
        const tp = agentPosMap[w.to]
        if (!fp || !tp) return null
        return <WhisperArc key={`${w.from}-${w.to}-${idx}`} fromPos={fp} toPos={tp} />
      })}
      <FloatingClouds timeOfDay={timeOfDay} />
    </group>
  )
}
