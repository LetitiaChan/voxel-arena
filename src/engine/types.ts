import { z } from 'zod'

export type Vec3Tuple = [number, number, number]

export interface AgentMeta {
  id: string
  name: string
  model: string
  color: string
  headColor: string
  accentColor: string
  policy?: string
}

export const DecisionSchema = z.object({
  plan: z.string().default(''),
  say: z.string().default(''),
  whisper: z
    .object({
      to: z.string(),
      text: z.string(),
    })
    .nullable()
    .optional()
    .default(null),
  action: z.string().default('等待'),
  note: z.string().default(''),
})

export type AgentDecision = z.infer<typeof DecisionSchema>

export interface ResolvedDecision extends AgentDecision {
  rawAction?: string
  droppedReason?: string
  latencyMs?: number
  source: 'mock' | 'llm' | 'replay'
}

export interface VoxelBlock {
  x: number
  y: number
  z: number
  color: string
  kind?:
    | 'solid'
    | 'emissive'
    | 'glass'
    | 'plate'
    | 'button'
    | 'chest'
    | 'campfire'
    | 'water'
    | 'lava'
    | 'leaf'
}

export interface AgentRenderState {
  id: string
  name: string
  color: string
  headColor: string
  position: Vec3Tuple
  targetPosition: Vec3Tuple
  rotationY: number
  status: 'active' | 'safe' | 'fallen'
  carrying?: number
  badge?: string
  score: number
  isHolder?: boolean
  holdingItem?: 'pickaxe' | 'block' | 'gold' | 'none'
  activeAction?: string
}

export interface WhisperLink {
  from: string
  to: string
  text: string
}

export interface VisualEffect {
  id: string
  type: 'explosion' | 'teleport' | 'fall' | 'lock' | 'sparkle'
  position: Vec3Tuple
  color?: string
  count?: number
}

export interface SceneHudMeta {
  badgeLeft?: string
  turnText?: string
  progress?: {
    label: string
    current: number
    total: number
    text?: string
  }
  slots?: {
    label: string
    total: number
    filled: number
  }
}

export interface SceneSnapshot {
  blocks: VoxelBlock[]
  agents: AgentRenderState[]
  whispers: WhisperLink[]
  effects: VisualEffect[]
  timeOfDay: 'day' | 'dusk' | 'night'
  skyTint?: string
  focusPoint: Vec3Tuple
  cameraHint?: {
    position: Vec3Tuple
    target: Vec3Tuple
  }
  hud?: SceneHudMeta
  highlights?: Array<{
    label: string
    value: string
    tone?: 'neutral' | 'good' | 'warn' | 'danger'
  }>
}

export interface StageEvent {
  text: string
  major?: boolean
}

export interface ReplayFrame {
  stepIndex: number
  stageLabel: string
  phaseLabel: string
  summary: string
  decisions: Record<string, ResolvedDecision>
  speechOrder?: string[]
  events: StageEvent[]
  scene: SceneSnapshot
  prompts?: Record<string, { system: string; user: string }>
  notes: Record<string, string>
  scores: Record<string, number>
  stateSnapshot?: unknown
}

export interface ReplaySession {
  id: string
  packId: string
  title: string
  subtitle: string
  createdAt: string
  agents: AgentMeta[]
  frames: ReplayFrame[]
  endingSummary?: string
}

export interface CameraPreset {
  id: string
  label: string
  position: Vec3Tuple
  target: Vec3Tuple
}

export interface StepMeta {
  stepIndex: number
  stageLabel: string
  phaseLabel: string
  timeOfDay: 'day' | 'dusk' | 'night'
  summary: string
}

export interface RulePack<TState = unknown> {
  id: string
  title: string
  subtitle: string
  description: string
  tags: string[]
  defaultAgents: AgentMeta[]
  cameraPresets: CameraPreset[]
  createInitialState: (agents: AgentMeta[]) => TState
  isFinished: (state: TState) => boolean
  getStepMeta: (state: TState) => StepMeta
  getAllowedActions: (state: TState, agentId: string) => string[]
  buildPrompt: (state: TState, agentId: string) => { system: string; user: string }
  scriptedPolicy: (state: TState, agentId: string, rng: () => number) => AgentDecision
  step: (
    state: TState,
    decisions: Record<string, ResolvedDecision>,
    rng: () => number,
  ) => {
    nextState: TState
    events: StageEvent[]
    effects: VisualEffect[]
  }
  buildScene: (
    state: TState,
    whispers?: WhisperLink[],
    effects?: VisualEffect[],
    decisions?: Record<string, ResolvedDecision>,
  ) => SceneSnapshot
  getScores: (state: TState) => Record<string, number>
  getNotes: (state: TState) => Record<string, string>
  getEndingSummary: (state: TState) => string
  getBuiltinReplays?: () => ReplaySession[]
}
