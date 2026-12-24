import { ComponentRef, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Stars } from '@react-three/drei'
import * as THREE from 'three'
import { CameraPreset, ReplayFrame, Vec3Tuple } from '../engine/types'
import { VoxelAgent } from './VoxelAgent'
import { VoxelWorld } from './VoxelWorld'

interface StageCanvasProps {
  frame: ReplayFrame
  cameraPreset: CameraPreset | null
  autoFollow: boolean
  selectedAgentId: string | null
  speakingAgentId: string | null
  focusedAgentId?: string | null
  onSelectAgent: (id: string) => void
  showBubbles: boolean
}

function CameraRig({
  preset,
  focusPoint,
  cameraHint,
  speakerPos,
  autoFollow,
}: {
  preset: CameraPreset | null
  focusPoint: Vec3Tuple
  cameraHint?: { position: Vec3Tuple; target: Vec3Tuple }
  speakerPos?: Vec3Tuple | null
  autoFollow: boolean
}) {
  const { camera } = useThree()
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null)
  const desiredPos = useRef<THREE.Vector3 | null>(null)
  const desiredTarget = useRef<THREE.Vector3 | null>(null)
  const initializedRef = useRef(false)

  useEffect(() => {
    if (preset) {
      desiredPos.current = new THREE.Vector3(...preset.position)
      desiredTarget.current = new THREE.Vector3(...preset.target)
    }
  }, [preset])

  useEffect(() => {
    if (!autoFollow) return
    const basePos: Vec3Tuple = cameraHint?.position ?? [focusPoint[0] - 9, 5.8, 0.35]
    const baseTarget: Vec3Tuple = cameraHint?.target ?? [focusPoint[0] + 9, 1.3, 0]

    const target = new THREE.Vector3(...baseTarget)
    const pos = new THREE.Vector3(...basePos)

    // 发言人切换时做克制的纵深微调，保持桥道主构图稳定不晕镜
    if (speakerPos && speakerPos[1] > -3) {
      const sp = new THREE.Vector3(speakerPos[0], speakerPos[1] + 0.8, speakerPos[2])
      target.lerp(sp, 0.12)
      pos.z += THREE.MathUtils.clamp((speakerPos[2] - pos.z) * 0.14, -1.2, 1.2)
    }

    if (!initializedRef.current) {
      initializedRef.current = true
      camera.position.copy(pos)
      if (controlsRef.current) {
        controlsRef.current.target.copy(target)
        controlsRef.current.update()
      }
      desiredPos.current = null
      desiredTarget.current = null
      return
    }

    desiredPos.current = pos
    desiredTarget.current = target
  }, [autoFollow, focusPoint, cameraHint, speakerPos, camera])

  useFrame((_, delta) => {
    const ctrl = controlsRef.current
    if (!ctrl) return
    if (desiredPos.current && desiredTarget.current) {
      const k = 1 - Math.exp(-delta * 4.5)
      camera.position.lerp(desiredPos.current, k)
      ctrl.target.lerp(desiredTarget.current, k)
      if (
        camera.position.distanceTo(desiredPos.current) < 0.08 &&
        ctrl.target.distanceTo(desiredTarget.current) < 0.08
      ) {
        desiredPos.current = null
        desiredTarget.current = null
      }
      ctrl.update()
    }
  })

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      maxDistance={95}
      minDistance={4.5}
      maxPolarAngle={Math.PI / 2 - 0.03}
      onStart={() => {
        desiredPos.current = null
        desiredTarget.current = null
      }}
    />
  )
}

export function StageCanvas({
  frame,
  cameraPreset,
  autoFollow,
  selectedAgentId,
  speakingAgentId,
  focusedAgentId,
  onSelectAgent,
  showBubbles,
}: StageCanvasProps) {
  const overlayRef = useRef<HTMLDivElement>(null)
  const tod = frame.scene.timeOfDay

  // 参考图同款柔和暖粉薄雾高空氛围：近处桥与下一座岛清晰锐利，更远未到岛自然隐入云雾
  const isWideView = !autoFollow && (cameraPreset?.id === 'overview' || cameraPreset?.id === 'side')
  const bg = tod === 'night' ? '#252b42' : tod === 'dusk' ? '#dfd0cc' : '#e3d8e0'
  const fogNear = isWideView ? 68 : tod === 'night' ? 28 : 24
  const fogFar = isWideView ? 190 : tod === 'night' ? 58 : 44
  const sunColor = tod === 'night' ? '#c7d2fe' : tod === 'dusk' ? '#fed7aa' : '#fff8ec'
  const sunIntensity = tod === 'night' ? 1.35 : tod === 'dusk' ? 2.0 : 2.35
  const ambientIntensity = tod === 'night' ? 0.6 : tod === 'dusk' ? 0.72 : 0.78
  const hemiSky = tod === 'night' ? '#818cf8' : tod === 'dusk' ? '#fde6d2' : '#f7edf5'
  const hemiGround = tod === 'night' ? '#1e293b' : '#78716c'

  const activeSpeakerPos = useMemo(() => {
    const id = speakingAgentId ?? focusedAgentId
    if (!id) return null
    const found = frame.scene.agents.find((a) => a.id === id)
    return found ? found.position : null
  }, [frame.scene.agents, speakingAgentId, focusedAgentId])

  const initialPos = frame.scene.cameraHint?.position ?? [-8.5, 6.4, 0.55]

  return (
    <div className="relative h-full w-full overflow-hidden">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: initialPos, fov: 50, near: 0.2, far: 300 }}
      >
        <color attach="background" args={[bg]} />
        <fog attach="fog" args={[bg, fogNear, fogFar]} />

        <ambientLight intensity={ambientIntensity} color={tod === 'night' ? '#dbeafe' : '#fff7ed'} />
        <hemisphereLight args={[hemiSky, hemiGround, tod === 'night' ? 0.5 : 0.82]} />
        <directionalLight
          position={[32, 46, 22]}
          intensity={sunIntensity}
          color={sunColor}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-left={-45}
          shadow-camera-right={85}
          shadow-camera-top={32}
          shadow-camera-bottom={-32}
          shadow-camera-near={1}
          shadow-camera-far={150}
          shadow-bias={-0.0004}
        />

        {tod === 'night' && <Stars radius={85} depth={38} count={1100} factor={2.8} fade speed={0.35} />}

        <VoxelWorld
          blocks={frame.scene.blocks}
          effects={frame.scene.effects}
          whispers={showBubbles ? frame.scene.whispers : []}
          agents={frame.scene.agents}
          timeOfDay={tod}
        />

        {frame.scene.agents.map((agent) => (
          <VoxelAgent
            key={agent.id}
            agent={agent}
            say={frame.decisions[agent.id]?.say}
            selected={selectedAgentId === agent.id}
            speaking={speakingAgentId === agent.id}
            onSelect={() => onSelectAgent(agent.id)}
            overlayRef={overlayRef}
            showBubbles={showBubbles}
          />
        ))}

        <CameraRig
          preset={cameraPreset}
          focusPoint={frame.scene.focusPoint}
          cameraHint={frame.scene.cameraHint}
          speakerPos={activeSpeakerPos}
          autoFollow={autoFollow}
        />
      </Canvas>
      <div
        ref={overlayRef}
        className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      />
    </div>
  )
}
