import { AgentMeta, AgentProfile, AvatarPresetId } from '../engine/types'

/**
 * 微软 Edge-TTS 免费中文神经音色清单（供角色库自由挑选与试听）
 */
export interface VoicePresetOption {
  id: string
  label: string
  gender: 'male' | 'female'
  style: string
  defaultRate: string
  defaultPitch: number
}

export const VOICE_PRESETS: VoicePresetOption[] = [
  { id: 'zh-CN-YunjianNeural', label: '云健 · 磁性沉稳男声', gender: 'male', style: '低沉大气', defaultRate: '+4%', defaultPitch: 0.78 },
  { id: 'zh-CN-YunyangNeural', label: '云扬 · 专业播音男声', gender: 'male', style: '冷静理性', defaultRate: '+8%', defaultPitch: 0.94 },
  { id: 'zh-CN-YunxiNeural', label: '云希 · 阳光少年男声', gender: 'male', style: '明快灵动', defaultRate: '+4%', defaultPitch: 1.04 },
  { id: 'zh-CN-YunxiaNeural', label: '云夏 · 少年活力男声', gender: 'male', style: '俏皮清亮', defaultRate: '+6%', defaultPitch: 1.12 },
  { id: 'zh-CN-XiaoxiaoNeural', label: '晓晓 · 活泼明快女声', gender: 'female', style: '自然热情', defaultRate: '+4%', defaultPitch: 1.12 },
  { id: 'zh-CN-XiaoyiNeural', label: '晓伊 · 温和知性女声', gender: 'female', style: '清澈温柔', defaultRate: '+4%', defaultPitch: 0.98 },
  { id: 'zh-CN-liaoning-XiaobeiNeural', label: '晓北 · 爽朗东北女声', gender: 'female', style: '幽默接地气', defaultRate: '+6%', defaultPitch: 1.05 },
  { id: 'zh-CN-shaanxi-XiaoniNeural', label: '晓妮 · 俏皮关中女声', gender: 'female', style: '特色方言', defaultRate: '+4%', defaultPitch: 1.02 },
  { id: 'zh-TW-HsiaoChenNeural', label: '晓臻 · 甜美台湾女声', gender: 'female', style: '软萌温柔', defaultRate: '+4%', defaultPitch: 1.08 },
  { id: 'zh-TW-YunJheNeural', label: '云哲 · 儒雅台湾男声', gender: 'male', style: '温和儒雅', defaultRate: '+4%', defaultPitch: 0.92 },
]

export const AVATAR_PRESETS: Array<{ id: AvatarPresetId; label: string }> = [
  { id: 'claude', label: 'Claude 星芒' },
  { id: 'gpt', label: 'GPT 花结' },
  { id: 'gemini', label: 'Gemini 四芒星' },
  { id: 'deepseek', label: 'DeepSeek 鲸鱼' },
  { id: 'qwen', label: '千问星环' },
  { id: 'kimi', label: 'Kimi 月牙' },
  { id: 'doubao', label: '豆包元气' },
  { id: 'minimax', label: 'MiniMax 声波' },
  { id: 'grok', label: 'Grok 脉冲' },
  { id: 'llama', label: 'Llama 羊驼' },
  { id: 'robot', label: '像素机甲' },
]

export const THEME_COLOR_PALETTE: Array<{
  label: string
  color: string
  headColor: string
  accentColor: string
  badgeColor: string
  nameplateColor: string
}> = [
  { label: '暖金橙', color: '#f59e0b', headColor: '#fcd34d', accentColor: '#fbbf24', badgeColor: '#f8b551', nameplateColor: '#fbbf24' },
  { label: '翡翠绿', color: '#22c55e', headColor: '#86efac', accentColor: '#4ade80', badgeColor: '#5ce08b', nameplateColor: '#4ade80' },
  { label: '晴空蓝', color: '#38bdf8', headColor: '#bae6fd', accentColor: '#0ea5e9', badgeColor: '#63b8f6', nameplateColor: '#60a5fa' },
  { label: '星云紫', color: '#a855f7', headColor: '#d8b4fe', accentColor: '#c084fc', badgeColor: '#c49bff', nameplateColor: '#c084fc' },
  { label: '电光靛', color: '#6366f1', headColor: '#c7d2fe', accentColor: '#818cf8', badgeColor: '#98a6ff', nameplateColor: '#818cf8' },
  { label: '樱花粉', color: '#ec4899', headColor: '#fbcfe8', accentColor: '#f472b6', badgeColor: '#ff96c5', nameplateColor: '#f472b6' },
  { label: '烈焰红', color: '#ef4444', headColor: '#fecaca', accentColor: '#f87171', badgeColor: '#ff8a8a', nameplateColor: '#f87171' },
  { label: '曜石青', color: '#14b8a6', headColor: '#99f6e4', accentColor: '#2dd4bf', badgeColor: '#5eead4', nameplateColor: '#2dd4bf' },
  { label: '极夜灰', color: '#334155', headColor: '#cbd5e1', accentColor: '#94a3b8', badgeColor: '#cbd5e1', nameplateColor: '#e2e8f0' },
]

/**
 * 内置 Agent 角色库真源（可直接在此扩展，也可在前端角色库面板增改并持久化到浏览器）
 */
export const BUILTIN_AGENT_LIBRARY: AgentProfile[] = [
  {
    id: 'Claude',
    name: 'Claude',
    model: 'anthropic/claude-sonnet-4',
    color: '#f59e0b',
    headColor: '#fcd34d',
    accentColor: '#fbbf24',
    badgeColor: '#f8b551',
    nameplateColor: '#fbbf24',
    avatar: { type: 'preset', value: 'claude' },
    voice: { edgeVoice: 'zh-CN-YunjianNeural', rate: '+4%', pitch: 0.78, gender: 'male' },
    persona: '重诺守约、冷静克制',
    builtin: true,
  },
  {
    id: 'GPT',
    name: 'GPT',
    model: 'openai/gpt-4.1',
    color: '#22c55e',
    headColor: '#86efac',
    accentColor: '#4ade80',
    badgeColor: '#5ce08b',
    nameplateColor: '#4ade80',
    avatar: { type: 'preset', value: 'gpt' },
    voice: { edgeVoice: 'zh-CN-XiaoxiaoNeural', rate: '+4%', pitch: 1.12, gender: 'female' },
    persona: '均衡务实、善于控场',
    builtin: true,
  },
  {
    id: 'Gemini',
    name: 'Gemini',
    model: 'google/gemini-2.5-pro',
    color: '#38bdf8',
    headColor: '#bae6fd',
    accentColor: '#0ea5e9',
    badgeColor: '#63b8f6',
    nameplateColor: '#60a5fa',
    avatar: { type: 'preset', value: 'gemini' },
    voice: { edgeVoice: 'zh-CN-XiaoyiNeural', rate: '+4%', pitch: 0.98, gender: 'female' },
    persona: '长线结盟、敏锐外向',
    builtin: true,
  },
  {
    id: 'DeepSeek',
    name: 'DeepSeek',
    model: 'deepseek/deepseek-r1',
    color: '#a855f7',
    headColor: '#d8b4fe',
    accentColor: '#c084fc',
    badgeColor: '#c49bff',
    nameplateColor: '#c084fc',
    avatar: { type: 'preset', value: 'deepseek' },
    voice: { edgeVoice: 'zh-CN-YunyangNeural', rate: '+8%', pitch: 0.94, gender: 'male' },
    persona: '极致理性、敢于反水',
    builtin: true,
  },
  {
    id: 'Qwen',
    name: 'Qwen',
    model: 'qwen/qwen3-235b-a22b',
    color: '#6366f1',
    headColor: '#c7d2fe',
    accentColor: '#818cf8',
    badgeColor: '#98a6ff',
    nameplateColor: '#818cf8',
    avatar: { type: 'preset', value: 'qwen' },
    voice: { edgeVoice: 'zh-CN-YunxiNeural', rate: '+4%', pitch: 1.04, gender: 'male' },
    persona: '思路敏捷、擅长协同',
    builtin: true,
  },
  {
    id: 'Kimi',
    name: 'Kimi',
    model: 'moonshotai/kimi-k2',
    color: '#14b8a6',
    headColor: '#99f6e4',
    accentColor: '#2dd4bf',
    badgeColor: '#5eead4',
    nameplateColor: '#2dd4bf',
    avatar: { type: 'preset', value: 'kimi' },
    voice: { edgeVoice: 'zh-TW-HsiaoChenNeural', rate: '+4%', pitch: 1.08, gender: 'female' },
    persona: '长程记忆、细节拉满',
    builtin: true,
  },
  {
    id: 'Doubao',
    name: '豆包',
    model: 'bytedance/doubao-1.5-pro',
    color: '#ec4899',
    headColor: '#fbcfe8',
    accentColor: '#f472b6',
    badgeColor: '#ff96c5',
    nameplateColor: '#f472b6',
    avatar: { type: 'preset', value: 'doubao' },
    voice: { edgeVoice: 'zh-CN-liaoning-XiaobeiNeural', rate: '+6%', pitch: 1.05, gender: 'female' },
    persona: '热情嘴甜、临场鬼才',
    builtin: true,
  },
  {
    id: 'MiniMax',
    name: 'MiniMax',
    model: 'minimax/minimax-m1',
    color: '#f43f5e',
    headColor: '#fecdd3',
    accentColor: '#fb7185',
    badgeColor: '#ff8da1',
    nameplateColor: '#fb7185',
    avatar: { type: 'preset', value: 'minimax' },
    voice: { edgeVoice: 'zh-CN-XiaoyiNeural', rate: '+6%', pitch: 1.04, gender: 'female' },
    persona: '声画双绝、共情戏精',
    builtin: true,
  },
  {
    id: 'Grok',
    name: 'Grok',
    model: 'x-ai/grok-3',
    color: '#334155',
    headColor: '#cbd5e1',
    accentColor: '#94a3b8',
    badgeColor: '#cbd5e1',
    nameplateColor: '#f1f5f9',
    avatar: { type: 'preset', value: 'grok' },
    voice: { edgeVoice: 'zh-TW-YunJheNeural', rate: '+6%', pitch: 0.92, gender: 'male' },
    persona: '毒舌直球、反套路王',
    builtin: true,
  },
  {
    id: 'Llama',
    name: 'Llama',
    model: 'meta-llama/llama-4-maverick',
    color: '#ef4444',
    headColor: '#fecaca',
    accentColor: '#f87171',
    badgeColor: '#ff8a8a',
    nameplateColor: '#f87171',
    avatar: { type: 'preset', value: 'llama' },
    voice: { edgeVoice: 'zh-CN-YunxiaNeural', rate: '+6%', pitch: 1.12, gender: 'male' },
    persona: '开源硬汉、直来直去',
    builtin: true,
  },
]

export const DEFAULT_ROSTER_IDS = ['Claude', 'GPT', 'Gemini', 'DeepSeek'] as const

const STORAGE_LIBRARY_KEY = 'voxel-arena.agent-library.v1'
const STORAGE_ROSTER_KEY = 'voxel-arena.active-roster.v1'

export function profileToAgentMeta(profile: AgentProfile, slotId?: string): AgentMeta {
  return {
    id: slotId ?? profile.id,
    name: profile.name,
    model: profile.model,
    color: profile.color,
    headColor: profile.headColor,
    accentColor: profile.accentColor,
    badgeColor: profile.badgeColor,
    nameplateColor: profile.nameplateColor,
    avatar: { ...profile.avatar },
    voice: { ...profile.voice },
    profileId: profile.id,
  }
}

export function getDefaultAgentsFromLibrary(library: AgentProfile[] = BUILTIN_AGENT_LIBRARY): AgentMeta[] {
  return DEFAULT_ROSTER_IDS.map((id) => {
    const found = library.find((p) => p.id === id) ?? BUILTIN_AGENT_LIBRARY[0]
    return profileToAgentMeta(found, id)
  })
}

export function loadAgentLibrary(): AgentProfile[] {
  if (typeof window === 'undefined') return BUILTIN_AGENT_LIBRARY.map((p) => structuredClone(p))
  try {
    const raw = window.localStorage.getItem(STORAGE_LIBRARY_KEY)
    if (!raw) return BUILTIN_AGENT_LIBRARY.map((p) => structuredClone(p))
    const parsed = JSON.parse(raw) as AgentProfile[]
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return BUILTIN_AGENT_LIBRARY.map((p) => structuredClone(p))
    }
    // 自动补齐后续版本新增的内置角色（保留用户已有修改与自定义角色）
    const existingIds = new Set(parsed.map((p) => p.id))
    const missingBuiltins = BUILTIN_AGENT_LIBRARY.filter((b) => !existingIds.has(b.id)).map((p) =>
      structuredClone(p),
    )
    return missingBuiltins.length > 0 ? [...parsed, ...missingBuiltins] : parsed
  } catch {
    return BUILTIN_AGENT_LIBRARY.map((p) => structuredClone(p))
  }
}

export function saveAgentLibrary(library: AgentProfile[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_LIBRARY_KEY, JSON.stringify(library))
  } catch {
    // ignore storage quota errors
  }
}

/**
 * 席位映射表：key 为规则包原席位 ID（如 'Claude' / 'GPT' / 'Gemini' / 'DeepSeek'），
 * value 为 Agent 库里的 profile.id（如 'Kimi' / 'Qwen' / 'custom-1'）。
 */
export type RosterSeatMap = Record<string, string>

export function loadRosterSeatMap(): RosterSeatMap {
  const fallback: RosterSeatMap = {
    Claude: 'Claude',
    GPT: 'GPT',
    Gemini: 'Gemini',
    DeepSeek: 'DeepSeek',
  }
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(STORAGE_ROSTER_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as RosterSeatMap
    if (!parsed || typeof parsed !== 'object') return fallback
    return { ...fallback, ...parsed }
  } catch {
    return fallback
  }
}

export function saveRosterSeatMap(map: RosterSeatMap): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_ROSTER_KEY, JSON.stringify(map))
  } catch {
    // ignore
  }
}

export function resolveProfileForSlot(
  slotId: string,
  seatMap: RosterSeatMap,
  library: AgentProfile[],
  fallbackAgent?: AgentMeta,
): AgentProfile {
  const targetProfileId = seatMap[slotId] ?? slotId
  const found =
    library.find((p) => p.id === targetProfileId) ??
    library.find((p) => p.id === slotId) ??
    BUILTIN_AGENT_LIBRARY.find((p) => p.id === slotId)
  if (found) return found

  const color = fallbackAgent?.color ?? '#64748b'
  return {
    id: slotId,
    name: fallbackAgent?.name ?? slotId,
    model: fallbackAgent?.model ?? 'openai/gpt-4.1',
    color,
    headColor: fallbackAgent?.headColor ?? '#e2e8f0',
    accentColor: fallbackAgent?.accentColor ?? color,
    badgeColor: fallbackAgent?.badgeColor ?? color,
    nameplateColor: fallbackAgent?.nameplateColor ?? color,
    avatar: fallbackAgent?.avatar ?? { type: 'preset', value: 'robot' },
    voice: fallbackAgent?.voice ?? { edgeVoice: 'zh-CN-YunxiNeural', rate: '+4%', pitch: 1, gender: 'male' },
  }
}

/**
 * 把文本里的旧席位名字安全替换为新角色名字（用于换角后无缝观看内置回放）
 */
export function remapNamesInText(text: string, replacements: Array<[string, string]>): string {
  if (!text) return text
  const active = replacements.filter(([from, to]) => from && to && from !== to)
  if (active.length === 0) return text
  // 使用占位符做两段式替换，彻底避免 A->B 且 B->A 时互相覆盖
  let result = text
  const tokens: Array<[string, string]> = []
  active
    .slice()
    .sort((a, b) => b[0].length - a[0].length)
    .forEach(([from, to], idx) => {
      const token = `\uE000AGENT_${idx}\uE001`
      const escaped = from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const re = new RegExp(escaped, 'g')
      if (re.test(result)) {
        result = result.replace(re, token)
        tokens.push([token, to])
      }
    })
  for (const [token, to] of tokens) {
    result = result.split(token).join(to)
  }
  return result
}
