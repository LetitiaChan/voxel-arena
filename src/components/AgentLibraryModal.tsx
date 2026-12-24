import { useRef, useState } from 'react'
import {
  Download,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Smile,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Volume2,
  X,
} from 'lucide-react'
import {
  AVATAR_PRESETS,
  BUILTIN_AGENT_LIBRARY,
  RosterSeatMap,
  THEME_COLOR_PALETTE,
  VOICE_PRESETS,
} from '../config/agents'
import { speakSingleLine } from '../engine/speech'
import { AgentMeta, AgentProfile } from '../engine/types'
import { getAgentBadgeColor, ModelAvatar } from './ModelAvatar'

interface AgentLibraryModalProps {
  open: boolean
  onClose: () => void
  slots: AgentMeta[]
  library: AgentProfile[]
  onChangeLibrary: (next: AgentProfile[]) => void
  rosterSeatMap: RosterSeatMap
  onChangeRosterSeatMap: (next: RosterSeatMap) => void
  onResetDefaults: () => void
}

const QUICK_EMOJIS = ['🦊', '🐱', '🐼', '🦁', '🐉', '🤖', '👾', '🧙', '👑', '⚡', '🔥', '🌙']
const RATE_OPTIONS = ['-10%', '-4%', '+0%', '+4%', '+8%', '+14%']

export function AgentLibraryModal({
  open,
  onClose,
  slots,
  library,
  onChangeLibrary,
  rosterSeatMap,
  onChangeRosterSeatMap,
  onResetDefaults,
}: AgentLibraryModalProps) {
  const [selectedProfileId, setSelectedProfileId] = useState<string>(library[0]?.id ?? 'Claude')
  const [testingVoice, setTestingVoice] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  if (!open) return null

  const activeProfile = library.find((p) => p.id === selectedProfileId) ?? library[0]

  const updateProfile = (patch: Partial<AgentProfile>) => {
    if (!activeProfile) return
    onChangeLibrary(library.map((p) => (p.id === activeProfile.id ? { ...p, ...patch } : p)))
  }

  const handleAddProfile = () => {
    const id = `custom-${Date.now().toString(36)}`
    const palette = THEME_COLOR_PALETTE[library.length % THEME_COLOR_PALETTE.length]
    const voicePreset = VOICE_PRESETS[library.length % VOICE_PRESETS.length]
    const next: AgentProfile = {
      id,
      name: `新角色${library.length + 1}`,
      model: 'openai/gpt-4.1',
      color: palette.color,
      headColor: palette.headColor,
      accentColor: palette.accentColor,
      badgeColor: palette.badgeColor,
      nameplateColor: palette.nameplateColor,
      avatar: { type: 'emoji', value: QUICK_EMOJIS[library.length % QUICK_EMOJIS.length] },
      voice: {
        edgeVoice: voicePreset.id,
        rate: voicePreset.defaultRate,
        pitch: voicePreset.defaultPitch,
        gender: voicePreset.gender,
      },
      persona: '自定义博弈选手',
      builtin: false,
    }
    onChangeLibrary([...library, next])
    setSelectedProfileId(id)
  }

  const handleDeleteProfile = (id: string) => {
    if (library.length <= 1) return
    const nextLib = library.filter((p) => p.id !== id)
    const fallbackId = nextLib[0].id
    // 若有席位正在使用该角色，自动切回首个角色
    const nextMap: RosterSeatMap = { ...rosterSeatMap }
    for (const key of Object.keys(nextMap)) {
      if (nextMap[key] === id) nextMap[key] = fallbackId
    }
    onChangeLibrary(nextLib)
    onChangeRosterSeatMap(nextMap)
    if (selectedProfileId === id) setSelectedProfileId(fallbackId)
  }

  const handleAvatarFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateProfile({ avatar: { type: 'image', value: reader.result } })
      }
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const handleTestVoice = () => {
    if (!activeProfile) return
    setTestingVoice(true)
    speakSingleLine(
      {
        agentId: activeProfile.id,
        agentName: activeProfile.name,
        text: `你好，我是${activeProfile.name}，准备好上岛博弈了吗？`,
        voice: activeProfile.voice,
      },
      1,
      () => setTestingVoice(true),
      () => setTestingVoice(false),
    )
  }

  const handleExportLibrary = () => {
    const payload = {
      version: 1,
      library,
      rosterSeatMap,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'voxel-arena-agents.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImportLibrary = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text()) as {
        library?: AgentProfile[]
        rosterSeatMap?: RosterSeatMap
      }
      if (Array.isArray(parsed.library) && parsed.library.length > 0) {
        onChangeLibrary(parsed.library)
        setSelectedProfileId(parsed.library[0].id)
      }
      if (parsed.rosterSeatMap && typeof parsed.rosterSeatMap === 'object') {
        onChangeRosterSeatMap(parsed.rosterSeatMap)
      }
    } catch {
      alert('无法解析 Agent 库 JSON 文件，请检查格式。')
    } finally {
      e.target.value = ''
    }
  }

  const applyQuickRoster = (ids: string[]) => {
    const next: RosterSeatMap = { ...rosterSeatMap }
    slots.forEach((slot, idx) => {
      const target = ids[idx]
      if (target && library.some((p) => p.id === target)) {
        next[slot.id] = target
      }
    })
    onChangeRosterSeatMap(next)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs sm:p-5">
      <div className="comic-dialog flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-[#fffef9] text-[#141414]">
        {/* 顶栏 */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-[2.5px] border-[#141414] bg-[#141414] px-5 py-3 text-white">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-[#d4f74a]" />
            <h3 className="text-base font-black tracking-wide">Agent 角色库与一键换角</h3>
            <span className="hidden rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-bold text-[#d4f74a] sm:inline">
              名字 · 头像 · 音色 · 模型 ID 实时生效
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleExportLibrary}
              title="导出角色库配置 JSON"
              className="flex cursor-pointer items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-bold text-white hover:bg-white/20"
            >
              <Download className="h-3.5 w-3.5" />
              导出
            </button>
            <label
              title="导入角色库配置 JSON"
              className="flex cursor-pointer items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-bold text-white hover:bg-white/20"
            >
              <Upload className="h-3.5 w-3.5" />
              导入
              <input type="file" accept=".json" onChange={handleImportLibrary} className="hidden" />
            </label>
            <button
              onClick={() => {
                onResetDefaults()
                setSelectedProfileId(BUILTIN_AGENT_LIBRARY[0].id)
              }}
              title="恢复默认角色库与阵容"
              className="flex cursor-pointer items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-bold text-white hover:bg-white/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              重置
            </button>
            <button
              onClick={onClose}
              className="ml-1 cursor-pointer rounded-lg p-1 text-neutral-300 hover:bg-white/15 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* ══════════ 区域 1：本局 4 席位一键换角 ══════════ */}
          <section className="rounded-2xl border-2 border-[#141414] bg-neutral-50 p-3.5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-black">本局出场阵容（替换席位立刻生效于 3D 舞台、对话框与语音）</div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => applyQuickRoster(['Claude', 'GPT', 'Gemini', 'DeepSeek'])}
                  className="cursor-pointer rounded-lg border-[1.5px] border-[#141414] bg-white px-2.5 py-1 text-[11px] font-black hover:bg-[#d4f74a]"
                >
                  经典四巨头
                </button>
                <button
                  onClick={() => applyQuickRoster(['Qwen', 'Kimi', 'Doubao', 'DeepSeek'])}
                  className="cursor-pointer rounded-lg border-[1.5px] border-[#141414] bg-white px-2.5 py-1 text-[11px] font-black hover:bg-[#d4f74a]"
                >
                  国产全明星
                </button>
                <button
                  onClick={() => applyQuickRoster(['Grok', 'Llama', 'Qwen', 'Kimi'])}
                  className="cursor-pointer rounded-lg border-[1.5px] border-[#141414] bg-white px-2.5 py-1 text-[11px] font-black hover:bg-[#d4f74a]"
                >
                  新锐大乱斗
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {slots.map((slot, idx) => {
                const currentProfileId = rosterSeatMap[slot.id] ?? slot.id
                const profile = library.find((p) => p.id === currentProfileId) ?? library[0]
                return (
                  <div
                    key={slot.id}
                    className="flex flex-col gap-2 rounded-xl border-2 border-[#141414] bg-white p-2.5 shadow-[0_3px_0_#141414]"
                  >
                    <div className="flex items-center gap-2.5">
                      <button
                        onClick={() => setSelectedProfileId(profile.id)}
                        title="点击在下方编辑此角色"
                        className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-[#141414] bg-white"
                      >
                        <ModelAvatar
                          agentId={profile.name}
                          avatar={profile.avatar}
                          color={profile.color}
                          className="h-8 w-8"
                        />
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-bold text-neutral-400">
                          席位 #{idx + 1}（原 {slot.id}）
                        </div>
                        <div className="truncate text-sm font-black">{profile.name}</div>
                      </div>
                    </div>
                    <select
                      value={currentProfileId}
                      onChange={(e) => {
                        const nextId = e.target.value
                        onChangeRosterSeatMap({ ...rosterSeatMap, [slot.id]: nextId })
                        setSelectedProfileId(nextId)
                      }}
                      className="w-full cursor-pointer rounded-lg border-2 border-[#141414] bg-[#fffef9] px-2 py-1 text-xs font-black outline-none focus:bg-[#f7fee7]"
                    >
                      {library.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}（{VOICE_PRESETS.find((v) => v.id === p.voice.edgeVoice)?.label.split(' · ')[0] ?? '语音'}）
                        </option>
                      ))}
                    </select>
                  </div>
                )
              })}
            </div>
          </section>

          {/* ══════════ 区域 2：Agent 角色库配置（列表 + 详细编辑） ══════════ */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-[240px_1fr]">
            {/* 左：角色库列表 */}
            <div className="flex flex-col rounded-2xl border-2 border-[#141414] bg-neutral-50 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-black text-neutral-600">角色库（{library.length}）</span>
                <button
                  onClick={handleAddProfile}
                  className="flex cursor-pointer items-center gap-1 rounded-lg border-2 border-[#141414] bg-[#d4f74a] px-2 py-0.5 text-[11px] font-black shadow-[0_2px_0_#141414] hover:brightness-105"
                >
                  <Plus className="h-3 w-3 stroke-[3]" />
                  新建
                </button>
              </div>

              <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1 lg:max-h-[420px]">
                {library.map((p) => {
                  const selected = p.id === activeProfile?.id
                  const inRoster = Object.values(rosterSeatMap).includes(p.id)
                  return (
                    <button
                      key={p.id}
                      onClick={() => setSelectedProfileId(p.id)}
                      className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl border-2 px-2.5 py-2 text-left transition ${
                        selected
                          ? 'border-[#141414] bg-[#fffef9] shadow-[0_2.5px_0_#141414]'
                          : 'border-transparent bg-white/70 hover:border-neutral-300'
                      }`}
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#141414] bg-white">
                        <ModelAvatar agentId={p.name} avatar={p.avatar} color={p.color} className="h-7 w-7" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <span className="truncate text-xs font-black">{p.name}</span>
                          {inRoster && (
                            <span className="shrink-0 rounded bg-[#141414] px-1 py-0.2 text-[9px] font-black text-[#d4f74a]">
                              上场
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[10px] text-neutral-500">
                          {VOICE_PRESETS.find((v) => v.id === p.voice.edgeVoice)?.label.split(' · ')[0] ??
                            p.voice.edgeVoice}
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 右：单个角色详细配置编辑器 */}
            {activeProfile && (
              <div className="space-y-4 rounded-2xl border-2 border-[#141414] bg-white p-4">
                {/* 头部预览卡 */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-neutral-100 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-15 w-15 items-center justify-center rounded-2xl border-[2.5px] border-[#141414] bg-white shadow-[0_3px_0_#141414]">
                      <ModelAvatar
                        agentId={activeProfile.name}
                        avatar={activeProfile.avatar}
                        color={activeProfile.color}
                        className="h-11 w-11"
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="rounded-lg border-2 border-[#141414] px-2.5 py-0.5 text-sm font-black"
                          style={{
                            backgroundColor: getAgentBadgeColor(
                              activeProfile.id,
                              activeProfile.color,
                              activeProfile.badgeColor,
                            ),
                          }}
                        >
                          {activeProfile.name}
                        </span>
                        {activeProfile.builtin && (
                          <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] font-bold text-neutral-500">
                            内置角色
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-neutral-500">
                        {activeProfile.persona || '配置好名字、头像、主题色和声音后自动保存'}
                      </p>
                    </div>
                  </div>

                  {!activeProfile.builtin && library.length > 1 && (
                    <button
                      onClick={() => handleDeleteProfile(activeProfile.id)}
                      className="flex cursor-pointer items-center gap-1 rounded-lg border-2 border-rose-600 bg-rose-50 px-2.5 py-1 text-xs font-black text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      删除角色
                    </button>
                  )}
                </div>

                {/* 基础字段：名字 + 模型 ID + 人设 */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-black text-neutral-600">角色名字</label>
                    <input
                      value={activeProfile.name}
                      onChange={(e) => updateProfile({ name: e.target.value })}
                      placeholder="例如：Kimi / 豆包 / 诸葛亮"
                      className="w-full rounded-xl border-2 border-[#141414] bg-[#fffef9] px-3 py-1.5 text-sm font-bold outline-none focus:bg-[#f7fee7]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-black text-neutral-600">默认 LLM 模型 ID</label>
                    <input
                      value={activeProfile.model}
                      onChange={(e) => updateProfile({ model: e.target.value })}
                      placeholder="例如：moonshotai/kimi-k2"
                      className="w-full rounded-xl border-2 border-neutral-300 bg-white px-3 py-1.5 font-mono text-xs outline-none focus:border-[#141414]"
                    />
                  </div>
                </div>

                {/* 头像配置：内置矢量 / Emoji / 图片上传或 URL */}
                <div className="rounded-xl border-2 border-neutral-200 bg-neutral-50/70 p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-black text-neutral-700">头像配置</span>
                    <div className="flex gap-1">
                      {(
                        [
                          ['preset', '内置图标', Sparkles],
                          ['emoji', 'Emoji', Smile],
                          ['image', '自定义图片', ImageIcon],
                        ] as const
                      ).map(([type, label, Icon]) => (
                        <button
                          key={type}
                          onClick={() =>
                            updateProfile({
                              avatar: {
                                type,
                                value:
                                  type === 'preset'
                                    ? 'robot'
                                    : type === 'emoji'
                                      ? activeProfile.avatar.type === 'emoji'
                                        ? activeProfile.avatar.value
                                        : '🦊'
                                      : activeProfile.avatar.type === 'image'
                                        ? activeProfile.avatar.value
                                        : '',
                              },
                            })
                          }
                          className={`flex cursor-pointer items-center gap-1 rounded-lg border-[1.5px] px-2 py-1 text-[11px] font-black transition ${
                            activeProfile.avatar.type === type
                              ? 'border-[#141414] bg-[#d4f74a] text-[#141414]'
                              : 'border-neutral-300 bg-white text-neutral-600 hover:border-[#141414]'
                          }`}
                        >
                          <Icon className="h-3 w-3" />
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {activeProfile.avatar.type === 'preset' && (
                    <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                      {AVATAR_PRESETS.map((item) => {
                        const active = activeProfile.avatar.value === item.id
                        return (
                          <button
                            key={item.id}
                            onClick={() => updateProfile({ avatar: { type: 'preset', value: item.id } })}
                            title={item.label}
                            className={`flex h-11 cursor-pointer items-center justify-center rounded-xl border-2 transition ${
                              active
                                ? 'border-[#141414] bg-[#d4f74a] shadow-[0_2px_0_#141414]'
                                : 'border-neutral-200 bg-white hover:border-[#141414]'
                            }`}
                          >
                            <ModelAvatar
                              agentId={item.label}
                              avatar={{ type: 'preset', value: item.id }}
                              color={activeProfile.color}
                              className="h-7 w-7"
                            />
                          </button>
                        )
                      })}
                    </div>
                  )}

                  {activeProfile.avatar.type === 'emoji' && (
                    <div className="space-y-2">
                      <input
                        value={activeProfile.avatar.value}
                        onChange={(e) => updateProfile({ avatar: { type: 'emoji', value: e.target.value } })}
                        placeholder="输入任意 Emoji（如 🦊）"
                        className="w-36 rounded-lg border-2 border-[#141414] bg-white px-2.5 py-1 text-base outline-none"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_EMOJIS.map((em) => (
                          <button
                            key={em}
                            onClick={() => updateProfile({ avatar: { type: 'emoji', value: em } })}
                            className="cursor-pointer rounded-lg border border-neutral-300 bg-white px-2 py-1 text-base hover:border-[#141414] hover:bg-[#d4f74a]"
                          >
                            {em}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeProfile.avatar.type === 'image' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        value={activeProfile.avatar.value.startsWith('data:') ? '' : activeProfile.avatar.value}
                        onChange={(e) => updateProfile({ avatar: { type: 'image', value: e.target.value } })}
                        placeholder="粘贴图片 URL（https://...），或右侧上传本地头像"
                        className="min-w-[200px] flex-1 rounded-lg border-2 border-neutral-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#141414]"
                      />
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="flex cursor-pointer items-center gap-1 rounded-lg border-2 border-[#141414] bg-white px-3 py-1.5 text-xs font-black hover:bg-[#d4f74a]"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        上传图片
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarFileUpload}
                        className="hidden"
                      />
                    </div>
                  )}
                </div>

                {/* 主题色 */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-black text-neutral-600">外观配色</span>
                  {THEME_COLOR_PALETTE.map((pal) => {
                    const selected = activeProfile.color.toLowerCase() === pal.color.toLowerCase()
                    return (
                      <button
                        key={pal.label}
                        title={pal.label}
                        onClick={() =>
                          updateProfile({
                            color: pal.color,
                            headColor: pal.headColor,
                            accentColor: pal.accentColor,
                            badgeColor: pal.badgeColor,
                            nameplateColor: pal.nameplateColor,
                          })
                        }
                        className={`h-7 w-7 cursor-pointer rounded-full border-2 transition ${
                          selected ? 'scale-115 border-[#141414] ring-2 ring-[#141414]/30' : 'border-neutral-400'
                        }`}
                        style={{ backgroundColor: pal.color }}
                      />
                    )
                  })}
                  <label className="ml-1 flex cursor-pointer items-center gap-1 rounded-lg border border-neutral-300 bg-neutral-50 px-2 py-1 text-[11px] font-bold text-neutral-600">
                    自选
                    <input
                      type="color"
                      value={activeProfile.color}
                      onChange={(e) =>
                        updateProfile({
                          color: e.target.value,
                          accentColor: e.target.value,
                          badgeColor: e.target.value,
                          nameplateColor: e.target.value,
                        })
                      }
                      className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                    />
                  </label>
                </div>

                {/* 声音配置 + 一键试听 */}
                <div className="rounded-xl border-2 border-[#141414] bg-[#f7fee7]/65 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-black text-[#141414]">声音配置（Edge-TTS 神经语音）</span>
                    <button
                      onClick={handleTestVoice}
                      className="flex cursor-pointer items-center gap-1.5 rounded-lg border-2 border-[#141414] bg-[#141414] px-3 py-1 text-xs font-black text-[#d4f74a] shadow-[0_2px_0_#141414] transition hover:brightness-110"
                    >
                      <Volume2 className={`h-3.5 w-3.5 ${testingVoice ? 'animate-pulse' : ''}`} />
                      {testingVoice ? '试听中...' : '试听声音'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-neutral-600">音色选择</label>
                      <select
                        value={activeProfile.voice.edgeVoice}
                        onChange={(e) => {
                          const preset = VOICE_PRESETS.find((v) => v.id === e.target.value)
                          updateProfile({
                            voice: {
                              ...activeProfile.voice,
                              edgeVoice: e.target.value,
                              gender: preset?.gender ?? activeProfile.voice.gender,
                              pitch: preset?.defaultPitch ?? activeProfile.voice.pitch,
                            },
                          })
                        }}
                        className="w-full cursor-pointer rounded-lg border-2 border-[#141414] bg-white px-2.5 py-1.5 text-xs font-bold outline-none"
                      >
                        {VOICE_PRESETS.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.label}（{v.style}）
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-neutral-600">语速调节</label>
                      <div className="flex flex-wrap gap-1">
                        {RATE_OPTIONS.map((r) => (
                          <button
                            key={r}
                            onClick={() =>
                              updateProfile({
                                voice: { ...activeProfile.voice, rate: r },
                              })
                            }
                            className={`cursor-pointer rounded-lg border-[1.5px] px-2 py-1 font-mono text-[11px] font-black transition ${
                              (activeProfile.voice.rate ?? '+4%') === r
                                ? 'border-[#141414] bg-[#141414] text-[#d4f74a]'
                                : 'border-neutral-300 bg-white text-neutral-700 hover:border-[#141414]'
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* 底栏 */}
        <div className="flex items-center justify-between border-t-2 border-neutral-200 bg-neutral-50 px-5 py-3">
          <span className="text-xs font-bold text-neutral-500">
            修改自动保存在本地浏览器，也可直接编辑 <code className="rounded bg-neutral-200 px-1 py-0.5 text-[#141414]">src/config/agents.ts</code> 永久扩充内置库
          </span>
          <button
            onClick={onClose}
            className="cursor-pointer rounded-xl border-2 border-[#141414] bg-[#141414] px-5 py-1.5 text-xs font-black text-[#d4f74a] shadow-[0_2px_0_#141414] hover:brightness-110"
          >
            完成并返回舞台
          </button>
        </div>
      </div>
    </div>
  )
}
