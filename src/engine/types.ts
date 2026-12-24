import { z } from 'zod'

export type Vec3Tuple = [number, number, number]

export type AvatarPresetId =
  | 'claude'
  | 'gpt'
  | 'gemini'
  | 'deepseek'
  | 'qwen'
  | 'kimi'
  | 'doubao'
  | 'minimax'
  | 'grok'
  | 'llama'
  | 'robot'

export interface AgentAvatarConfig {
  type: 'preset' | 'emoji' | 'image'
  value: string // presetId / emoji 字符 / 图片 URL 或 DataURL
}

export interface AgentVoiceConfig {
  edgeVoice: string // 微软 Edge-TTS 神经音色名，如 zh-CN-YunjianNeural
  rate?: string // 如 '+4%' / '-6%' / '+0%'
  pitch?: number // 浏览器 Web Speech 兜底音调 (0.5 ~ 1.6)
  gender: 'male' | 'female' // 离线 SAPI / 浏览器兜底男女声偏好
}

export interface AgentProfile {
  id: string // 角色库唯一 ID（如 'claude', 'kimi', 'custom-xxx'）
  name: string // 显示名
  model: string // 默认 LLM 模型 ID
  color: string // 3D 盔甲主色
  headColor: string // 3D 头部底色
  accentColor: string // 强调色
  badgeColor: string // 底部对话框彩色描边徽章底色
  nameplateColor: string // 3D 头顶像素名牌字体色
  avatar: AgentAvatarConfig
  voice: AgentVoiceConfig
  persona?: string // 可选人设简介
  builtin?: boolean // 是否内置角色
}

export interface AgentMeta {
  id: string
  name: string
  model: string
  color: string
  headColor: string
  accentColor: string
  badgeColor?: string
  nameplateColor?: string
  avatar?: AgentAvatarConfig
  voice?: AgentVoiceConfig
  profileId?: string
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
  nameplateColor?: string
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
