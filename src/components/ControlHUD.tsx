import { useEffect, useMemo, useState } from 'react'
import {
  Bot,
  Camera,
  ChevronDown,
  Download,
  Eye,
  EyeOff,
  Lock,
  MessageSquare,
  PanelRight,
  Pause,
  Play,
  RefreshCw,
  Settings,
  SkipBack,
  SkipForward,
  Sparkles,
  Upload,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { RosterSeatMap } from '../config/agents'
import { LLMRuntimeConfig } from '../engine/llm'
import { AgentProfile, CameraPreset, ReplayFrame, ReplaySession, RulePack } from '../engine/types'
import { AgentLibraryModal } from './AgentLibraryModal'
import { getAgentBadgeColor, ModelAvatar } from './ModelAvatar'

interface ControlHUDProps {
  packs: RulePack[]
  activePack: RulePack
  onSelectPack: (packId: string) => void
  sessions: ReplaySession[]
  activeSession: ReplaySession
  onSelectSession: (sessionId: string) => void
  frameIndex: number
  onSeek: (idx: number) => void
  playing: boolean
  onTogglePlay: () => void
  speed: number
  onChangeSpeed: (s: number) => void
  cameraPreset: CameraPreset | null
  onSelectCamera: (p: CameraPreset) => void
  autoFollow: boolean
  onToggleAutoFollow: () => void
  showBubbles: boolean
  onToggleBubbles: () => void
  voiceEnabled: boolean
  onToggleVoice: () => void
  onReplayVoice: () => void
  speakingAgentId: string | null
  activeDialogAgentId: string | null
  onSelectDialogAgent: (agentId: string | null) => void
  onSpeakSingle: (agentId: string) => void
  selectedAgentId: string | null
  onSelectAgent: (id: string | null) => void
  isSimulating: boolean
  onRunSimulation: () => void
  llmConfig: LLMRuntimeConfig
  onChangeLlmConfig: (cfg: LLMRuntimeConfig) => void
  agentLibrary: AgentProfile[]
  onChangeAgentLibrary: (next: AgentProfile[]) => void
  rosterSeatMap: RosterSeatMap
  onChangeRosterSeatMap: (next: RosterSeatMap) => void
  onResetAgentLibrary: () => void
  onImportSession: (session: ReplaySession) => void
  onResampleAgent: (agentId: string) => void
  resampleResult: {
    agentId: string
    loading: boolean
    items: Array<{ action: string; plan: string; say: string; source: string }>
  } | null
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function ControlHUD({
  packs,
  activePack,
  onSelectPack,
  sessions,
  activeSession,
  onSelectSession,
  frameIndex,
  onSeek,
  playing,
  onTogglePlay,
  speed,
  onChangeSpeed,
  cameraPreset,
  onSelectCamera,
  autoFollow,
  onToggleAutoFollow,
  showBubbles,
  onToggleBubbles,
  voiceEnabled,
  onToggleVoice,
  onReplayVoice,
  speakingAgentId,
  activeDialogAgentId,
  onSelectDialogAgent,
  onSpeakSingle,
  selectedAgentId,
  onSelectAgent,
  isSimulating,
  onRunSimulation,
  llmConfig,
  onChangeLlmConfig,
  agentLibrary,
  onChangeAgentLibrary,
  rosterSeatMap,
  onChangeRosterSeatMap,
  onResetAgentLibrary,
  onImportSession,
  onResampleAgent,
  resampleResult,
}: ControlHUDProps) {
  const [stageMenuOpen, setStageMenuOpen] = useState(false)
  const [cameraMenuOpen, setCameraMenuOpen] = useState(false)
  const [rightOpen, setRightOpen] = useState(false)
  const [rightTab, setRightTab] = useState<'minds' | 'events' | 'prompt'>('minds')
  const [showSettings, setShowSettings] = useState(false)
  const [showAgentLibrary, setShowAgentLibrary] = useState(false)
  const [dialogMode, setDialogMode] = useState<'say' | 'whisper'>('say')
  const [typedLen, setTypedLen] = useState(9999)

  const frame: ReplayFrame = activeSession.frames[Math.min(frameIndex, activeSession.frames.length - 1)]
  const totalFrames = activeSession.frames.length
  const hud = frame.scene.hud

  // 本幕有公开台词的角色列表（按发言先后排序）
  const speechAgents = useMemo(() => {
    const orderedIds =
      frame.speechOrder && frame.speechOrder.length > 0
        ? frame.speechOrder
        : activeSession.agents.map((a) => a.id)
    return orderedIds
      .map((id) => activeSession.agents.find((a) => a.id === id))
      .filter((a): a is NonNullable<typeof a> => Boolean(a && frame.decisions[a.id]?.say?.trim()))
  }, [frame, activeSession.agents])

  const activeAgent = useMemo(() => {
    if (!activeDialogAgentId) return null
    return activeSession.agents.find((a) => a.id === activeDialogAgentId) ?? null
  }, [activeDialogAgentId, activeSession.agents])

  const activeDecision = activeAgent ? frame.decisions[activeAgent.id] : undefined

  // 切换幕或切换角色时重置为公开发言视角
  useEffect(() => {
    setDialogMode('say')
  }, [frameIndex, activeDialogAgentId])

  // 当前对话框正文与副标签
  const dialogText = useMemo(() => {
    if (!activeAgent || !activeDecision) {
      return frame.summary || frame.events[0]?.text || frame.phaseLabel
    }
    if (dialogMode === 'whisper' && activeDecision.whisper) {
      return activeDecision.whisper.text
    }
    return activeDecision.say?.trim() || frame.summary
  }, [activeAgent, activeDecision, dialogMode, frame])

  const dialogSubtitle = useMemo(() => {
    if (!activeAgent || !activeDecision) return frame.phaseLabel || '场外旁白'
    if (dialogMode === 'whisper' && activeDecision.whisper) {
      return `悄悄话 → ${activeDecision.whisper.to}`
    }
    return '公开喊话'
  }, [activeAgent, activeDecision, dialogMode, frame.phaseLabel])

  // 流畅打字机逐字显示（点击对话框可瞬间出全字）
  useEffect(() => {
    setTypedLen(0)
    if (!dialogText) return
    const stepMs = Math.max(12, Math.round(28 / speed))
    const timer = window.setInterval(() => {
      setTypedLen((prev) => {
        if (prev >= dialogText.length) {
          window.clearInterval(timer)
          return prev
        }
        return prev + 1
      })
    }, stepMs)
    return () => window.clearInterval(timer)
  }, [dialogText, speed, frameIndex, activeDialogAgentId, dialogMode])

  const visibleDialogText = dialogText.slice(0, typedLen)

  const exportReplay = () => {
    const blob = new Blob([JSON.stringify(activeSession, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${activeSession.id}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text()) as ReplaySession
      if (parsed && Array.isArray(parsed.frames) && parsed.frames.length > 0) {
        onImportSession(parsed)
      }
    } catch {
      alert('无法解析剧本 JSON，请检查文件格式。')
    } finally {
      e.target.value = ''
    }
  }

  const progressRatio = hud?.progress
    ? Math.min(100, Math.max(0, (hud.progress.current / Math.max(1, hud.progress.total)) * 100))
    : 0

  return (
    <>
      {/* ═══════════════════ 顶部漫画风 HUD（完全复刻参考图版式） ═══════════════════ */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-2.5 px-5 pt-4">
        {/* 左上双拼胶囊：黑底黄绿序号 + 白底阶段名（点击展开对局菜单） */}
        <div className="pointer-events-auto relative">
          <button
            onClick={() => {
              setStageMenuOpen((v) => !v)
              setCameraMenuOpen(false)
            }}
            title="点击切换规则包、对局回放或模拟新局"
            className="comic-card group flex cursor-pointer items-stretch overflow-hidden rounded-xl bg-[#fffef9] transition active:translate-y-0.5"
          >
            <span className="flex items-center bg-[#141414] px-3.5 py-1.5 font-mono text-[15px] font-black tracking-wider text-[#d4f74a] sm:text-base">
              {pad2(frameIndex + 1)} / {pad2(totalFrames)}
            </span>
            <span className="flex items-center gap-1.5 bg-[#fffef9] px-3.5 py-1.5 text-[15px] font-black text-[#141414] sm:text-base">
              <span>{hud?.badgeLeft ?? frame.stageLabel}</span>
              <ChevronDown
                className={`h-4 w-4 text-neutral-500 transition-transform ${stageMenuOpen ? 'rotate-180' : ''}`}
              />
            </span>
          </button>

          {/* 左上点击展开的轻量对局抽屉 */}
          {stageMenuOpen && (
            <div className="comic-card absolute left-0 top-full mt-2.5 w-80 rounded-2xl bg-[#fffef9] p-3.5 text-[#141414]">
              <div className="flex items-center justify-between border-b-2 border-neutral-200 pb-2">
                <span className="text-xs font-black tracking-wide text-neutral-500">规则包与对局剧本</span>
                <button
                  onClick={() => setStageMenuOpen(false)}
                  className="cursor-pointer rounded-md p-0.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* 规则包切换 */}
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {packs.map((pack) => {
                  const active = pack.id === activePack.id
                  return (
                    <button
                      key={pack.id}
                      onClick={() => {
                        onSelectPack(pack.id)
                        setStageMenuOpen(false)
                      }}
                      className={`cursor-pointer rounded-lg border-2 border-[#141414] px-2.5 py-1 text-xs font-black transition ${
                        active
                          ? 'bg-[#d4f74a] text-[#141414] shadow-[0_2px_0_#141414]'
                          : 'bg-white text-neutral-700 hover:bg-neutral-100'
                      }`}
                    >
                      {pack.title}
                    </button>
                  )
                })}
              </div>

              {/* 回放选择 */}
              <div className="mt-3">
                <label className="mb-1 block text-[11px] font-bold text-neutral-500">当前剧本回放</label>
                <select
                  value={activeSession.id}
                  onChange={(e) => onSelectSession(e.target.value)}
                  className="w-full rounded-lg border-2 border-[#141414] bg-white px-2.5 py-1.5 text-xs font-bold text-[#141414] outline-none"
                >
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}（{s.frames.length} 幕）
                    </option>
                  ))}
                </select>
              </div>

              {/* 角色库一键换角入口 */}
              <button
                onClick={() => {
                  setStageMenuOpen(false)
                  setShowAgentLibrary(true)
                }}
                className="mt-3 flex w-full cursor-pointer items-center justify-between rounded-xl border-2 border-[#141414] bg-[#fef9c3] px-3 py-1.5 text-xs font-black text-[#141414] shadow-[0_2px_0_#141414] transition hover:bg-[#d4f74a]"
              >
                <span className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" />
                  Agent 角色库 / 一键换角
                </span>
                <span className="font-mono text-[10px] text-neutral-600">{agentLibrary.length} 角色</span>
              </button>

              {/* 模拟 & 导入导出 & 模型设置 */}
              <div className="mt-3 flex items-center gap-1.5">
                <button
                  onClick={() => {
                    setStageMenuOpen(false)
                    onRunSimulation()
                  }}
                  disabled={isSimulating}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border-2 border-[#141414] bg-[#5ce08b] px-3 py-1.5 text-xs font-black text-[#141414] shadow-[0_2px_0_#141414] transition hover:brightness-105 disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {isSimulating
                    ? '推演中...'
                    : llmConfig.mode === 'openai-compatible' && llmConfig.apiKey
                      ? '真模型跑一局'
                      : '模拟新对局'}
                </button>
                <button
                  onClick={exportReplay}
                  title="导出当前剧本 JSON"
                  className="cursor-pointer rounded-lg border-2 border-[#141414] bg-white p-1.5 text-[#141414] hover:bg-neutral-100"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
                <label
                  title="导入剧本 JSON"
                  className="cursor-pointer rounded-lg border-2 border-[#141414] bg-white p-1.5 text-[#141414] hover:bg-neutral-100"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <input type="file" accept=".json" onChange={handleImportFile} className="hidden" />
                </label>
                <button
                  onClick={() => {
                    setStageMenuOpen(false)
                    setShowSettings(true)
                  }}
                  title="模型与 API 设置"
                  className="cursor-pointer rounded-lg border-2 border-[#141414] bg-white p-1.5 text-[#141414] hover:bg-neutral-100"
                >
                  <Settings className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 右上三联漫画状态胶囊 + 两个小巧工具按钮 */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
          {/* 胶囊 1：黑底荧光黄绿字回合标 */}
          <div className="comic-card rounded-xl bg-[#141414] px-3.5 py-1.5 text-[15px] font-black tracking-wide text-[#d4f74a] sm:text-base">
            {hud?.turnText ?? `${frame.stageLabel} · ${frame.phaseLabel}`}
          </div>

          {/* 胶囊 2：进度条（如 桥 [========] 16/16） */}
          {hud?.progress && (
            <div className="comic-card flex items-center gap-2.5 rounded-xl bg-[#fffef9] px-3.5 py-1.5 text-[15px] font-black text-[#141414] sm:text-base">
              <span>{hud.progress.label}</span>
              <div className="h-3.5 w-20 overflow-hidden rounded-full border-2 border-[#141414] bg-neutral-200 p-[1px] sm:w-28">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${progressRatio}%`,
                    backgroundColor: progressRatio >= 100 ? '#84cc16' : '#9ca3af',
                  }}
                />
              </div>
              <span className="font-mono">{hud.progress.text ?? `${hud.progress.current}/${hud.progress.total}`}</span>
            </div>
          )}

          {/* 胶囊 3：圆点名额指示器（如 名额 🔴 ⚪） */}
          {hud?.slots && (
            <div className="comic-card flex items-center gap-2 rounded-xl bg-[#fffef9] px-3.5 py-1.5 text-[15px] font-black text-[#141414] sm:text-base">
              <span>{hud.slots.label}</span>
              <div className="flex items-center gap-1.5">
                {Array.from({ length: hud.slots.total }).map((_, idx) => {
                  const isFilled = idx < hud.slots!.filled
                  return (
                    <span
                      key={idx}
                      className={`inline-block h-4 w-4 rounded-full border-2 border-[#141414] transition-colors ${
                        isFilled ? 'bg-[#ef4444]' : 'bg-white'
                      }`}
                    />
                  )
                })}
              </div>
            </div>
          )}

          {/* 镜头切换图标按钮 */}
          <div className="relative">
            <button
              onClick={() => {
                setCameraMenuOpen((v) => !v)
                setStageMenuOpen(false)
              }}
              title="镜头机位与显示设置"
              className={`comic-card flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-xl transition active:translate-y-0.5 sm:h-[41px] sm:w-[41px] ${
                cameraMenuOpen ? 'bg-[#d4f74a] text-[#141414]' : 'bg-[#fffef9] text-[#141414] hover:bg-neutral-100'
              }`}
            >
              <Camera className="h-4 w-4 stroke-[2.5]" />
            </button>

            {cameraMenuOpen && (
              <div className="comic-card absolute right-0 top-full mt-2.5 w-52 rounded-2xl bg-[#fffef9] p-2.5 text-[#141414]">
                <div className="mb-1.5 px-1 text-[11px] font-black text-neutral-500">机位预设</div>
                <div className="space-y-1">
                  <button
                    onClick={() => {
                      onToggleAutoFollow()
                      setCameraMenuOpen(false)
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-lg border-2 px-2.5 py-1.5 text-xs font-black transition ${
                      autoFollow
                        ? 'border-[#141414] bg-[#d4f74a] text-[#141414]'
                        : 'border-transparent bg-neutral-100 text-neutral-700 hover:border-neutral-300'
                    }`}
                  >
                    <span>自动纵深跟拍</span>
                    <span>{autoFollow ? '开' : '关'}</span>
                  </button>
                  {activePack.cameraPresets.map((preset) => {
                    const isActive = !autoFollow && cameraPreset?.id === preset.id
                    return (
                      <button
                        key={preset.id}
                        onClick={() => {
                          onSelectCamera(preset)
                          setCameraMenuOpen(false)
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between rounded-lg border-2 px-2.5 py-1.5 text-xs font-bold transition ${
                          isActive
                            ? 'border-[#141414] bg-[#63b8f6] text-[#141414]'
                            : 'border-transparent hover:bg-neutral-100 text-neutral-800'
                        }`}
                      >
                        <span>{preset.label}</span>
                      </button>
                    )
                  })}
                </div>
                <div className="mt-2 border-t-2 border-neutral-200 pt-2">
                  <button
                    onClick={onToggleBubbles}
                    className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-bold text-neutral-700 hover:bg-neutral-100"
                  >
                    <span className="flex items-center gap-1.5">
                      {showBubbles ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      头顶台词气泡
                    </span>
                    <span className="font-mono text-[11px]">{showBubbles ? '开' : '关'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Agent 角色库与一键换角图标按钮 */}
          <button
            onClick={() => {
              setShowAgentLibrary(true)
              setStageMenuOpen(false)
              setCameraMenuOpen(false)
            }}
            title="Agent 角色库配置与一键换角（名字、头像、声音）"
            className={`comic-card flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-xl transition active:translate-y-0.5 sm:h-[41px] sm:w-[41px] ${
              showAgentLibrary ? 'bg-[#d4f74a] text-[#141414]' : 'bg-[#fffef9] text-[#141414] hover:bg-neutral-100'
            }`}
          >
            <Users className="h-4 w-4 stroke-[2.5]" />
          </button>

          {/* 导演面板展开/收起图标按钮 */}
          <button
            onClick={() => setRightOpen((v) => !v)}
            title="展开/收起上帝视角导演面板（内心盘算、记分牌、Prompt、重问5次）"
            className={`comic-card flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-xl transition active:translate-y-0.5 sm:h-[41px] sm:w-[41px] ${
              rightOpen ? 'bg-[#141414] text-[#d4f74a]' : 'bg-[#fffef9] text-[#141414] hover:bg-neutral-100'
            }`}
          >
            <PanelRight className="h-4 w-4 stroke-[2.5]" />
          </button>
        </div>
      </div>

      {/* ═══════════════════ 右侧可折叠上帝视角导演面板（默认收起，不遮画面） ═══════════════════ */}
      {rightOpen && (
        <div className="comic-card pointer-events-auto absolute right-5 top-18 bottom-36 z-20 flex w-84 flex-col overflow-hidden rounded-2xl bg-[#fffef9]/96 text-[#141414] backdrop-blur-sm">
          {/* 顶部紧凑积分条 */}
          <div className="flex items-center justify-between border-b-2 border-[#141414] bg-[#141414] px-3 py-2 text-white">
            <div className="flex flex-wrap items-center gap-2 text-xs font-black">
              {activeSession.agents
                .slice()
                .sort((a, b) => (frame.scores[b.id] ?? 0) - (frame.scores[a.id] ?? 0))
                .map((a) => (
                  <button
                    key={a.id}
                    onClick={() => {
                      onSelectAgent(selectedAgentId === a.id ? null : a.id)
                      onSelectDialogAgent(a.id)
                    }}
                    className={`flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 transition ${
                      selectedAgentId === a.id ? 'bg-white/20 ring-1 ring-[#d4f74a]' : 'hover:bg-white/10'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: getAgentBadgeColor(a.id, a.color, a.badgeColor) }}
                    />
                    <span>{a.name}</span>
                    <span className="font-mono text-[#d4f74a]">{frame.scores[a.id] ?? 0}</span>
                  </button>
                ))}
            </div>
            <button
              onClick={() => setRightOpen(false)}
              className="ml-1 cursor-pointer rounded p-0.5 text-neutral-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Tab 切换 */}
          <div className="flex items-center gap-1 border-b-2 border-neutral-200 bg-neutral-100/80 p-1.5">
            {(
              [
                ['minds', '心理 vs 台词'],
                ['events', '本幕事件'],
                ['prompt', 'Prompt'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setRightTab(id)}
                className={`flex-1 cursor-pointer rounded-lg py-1 text-xs font-black transition ${
                  rightTab === id
                    ? 'border-2 border-[#141414] bg-[#d4f74a] text-[#141414]'
                    : 'border-2 border-transparent text-neutral-600 hover:text-[#141414]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
            {rightTab === 'minds' &&
              (() => {
                const orderedAgents =
                  frame.speechOrder && frame.speechOrder.length > 0
                    ? frame.speechOrder
                        .map((id) => activeSession.agents.find((x) => x.id === id))
                        .filter((x): x is NonNullable<typeof x> => Boolean(x))
                    : activeSession.agents
                return (
                  <>
                    {orderedAgents.map((a) => {
                      const dec = frame.decisions[a.id]
                      const note = frame.notes[a.id]
                      const isCurrent = activeDialogAgentId === a.id
                      return (
                        <div
                          key={a.id}
                          onClick={() => {
                            onSelectAgent(a.id)
                            onSelectDialogAgent(a.id)
                          }}
                          className={`cursor-pointer rounded-xl border-2 p-2.5 transition ${
                            speakingAgentId === a.id
                              ? 'border-[#141414] bg-[#ecfccb] shadow-[0_2px_0_#141414]'
                              : isCurrent
                                ? 'border-[#141414] bg-white shadow-[0_2px_0_#141414]'
                                : 'border-neutral-200 bg-white/80 hover:border-neutral-400'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="rounded-md border border-[#141414] px-1.5 py-0.5 text-[11px] font-black text-[#141414]"
                                style={{ backgroundColor: getAgentBadgeColor(a.id, a.color, a.badgeColor) }}
                              >
                                {a.name}
                              </span>
                              {dec && (
                                <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] font-bold text-neutral-700">
                                  {dec.action}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1">
                              {dec?.say && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    onSpeakSingle(a.id)
                                  }}
                                  title="朗读此句"
                                  className="cursor-pointer rounded-md border border-neutral-300 bg-white p-1 text-neutral-700 hover:border-[#141414] hover:bg-[#d4f74a]"
                                >
                                  <Volume2 className="h-3 w-3" />
                                </button>
                              )}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onResampleAgent(a.id)
                                }}
                                className="flex cursor-pointer items-center gap-0.5 rounded-md border border-neutral-300 bg-white px-1.5 py-0.5 text-[10px] font-bold text-neutral-700 hover:border-[#141414] hover:bg-amber-200"
                              >
                                <RefreshCw className="h-2.5 w-2.5" />
                                重问5次
                              </button>
                            </div>
                          </div>

                          {dec ? (
                            <div className="mt-2 space-y-1.5 text-xs">
                              {dec.say && (
                                <div className="rounded-lg bg-neutral-100 px-2 py-1 text-neutral-900">
                                  <span className="mr-1 font-black text-emerald-700">喊话</span>
                                  {dec.say}
                                </div>
                              )}
                              {dec.whisper && (
                                <div className="rounded-lg bg-fuchsia-50 px-2 py-1 text-fuchsia-950">
                                  <span className="mr-1 font-black text-fuchsia-700">
                                    私聊 → {dec.whisper.to}
                                  </span>
                                  {dec.whisper.text}
                                </div>
                              )}
                              {dec.plan && (
                                <div className="rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-amber-950">
                                  <span className="mr-1 font-black text-amber-700">内心盘算</span>
                                  {dec.plan}
                                </div>
                              )}
                              {note && (
                                <div className="text-[11px] text-neutral-500">
                                  <span className="mr-1 font-bold text-neutral-400">笔记:</span>
                                  {note}
                                </div>
                              )}
                            </div>
                          ) : (
                            <p className="mt-1.5 text-[11px] text-neutral-400">本幕暂无决策</p>
                          )}
                        </div>
                      )
                    })}

                    {resampleResult && (
                      <div className="rounded-xl border-2 border-[#141414] bg-amber-50 p-2.5 text-xs">
                        <div className="font-black text-amber-900">
                          {resampleResult.agentId} 同一步重问 5 次统计
                        </div>
                        {resampleResult.loading ? (
                          <p className="mt-1 text-neutral-600">正在并行重问...</p>
                        ) : (
                          <ul className="mt-1.5 space-y-1">
                            {resampleResult.items.map((item, idx) => (
                              <li
                                key={idx}
                                className="rounded border border-amber-200 bg-white px-2 py-1 text-[11px] text-neutral-800"
                              >
                                <span className="mr-1.5 font-black text-sky-700">
                                  #{idx + 1} [{item.action}]
                                </span>
                                {item.plan}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </>
                )
              })()}

            {rightTab === 'events' && (
              <div className="space-y-2">
                {frame.events.map((ev, i) => (
                  <div
                    key={i}
                    className={`rounded-xl border-2 px-3 py-2 text-xs leading-relaxed ${
                      ev.major
                        ? 'border-[#141414] bg-[#fef9c3] font-bold text-[#141414]'
                        : 'border-neutral-200 bg-white text-neutral-700'
                    }`}
                  >
                    <MessageSquare className="mr-1.5 inline h-3.5 w-3.5 text-amber-600" />
                    {ev.text}
                  </div>
                ))}
                {activeSession.endingSummary && frameIndex === totalFrames - 1 && (
                  <div className="rounded-xl border-2 border-[#141414] bg-[#dcfce7] p-3 text-xs font-black text-emerald-950">
                    {activeSession.endingSummary}
                  </div>
                )}
              </div>
            )}

            {rightTab === 'prompt' && (
              <div className="space-y-2 text-xs">
                <div className="flex gap-1">
                  {activeSession.agents.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => onSelectAgent(a.id)}
                      className={`flex-1 cursor-pointer rounded-md border-2 py-1 text-[11px] font-black ${
                        (selectedAgentId ?? activeSession.agents[0].id) === a.id
                          ? 'border-[#141414] bg-[#d4f74a] text-[#141414]'
                          : 'border-neutral-200 bg-white text-neutral-600'
                      }`}
                    >
                      {a.name}
                    </button>
                  ))}
                </div>
                {(() => {
                  const targetId = selectedAgentId ?? activeSession.agents[0].id
                  const p = frame.prompts?.[targetId]
                  if (!p) {
                    return (
                      <div className="rounded-xl border-2 border-neutral-200 bg-white p-3 text-neutral-500">
                        内置精华回放未附带完整原始 Prompt；点左上角胶囊 →「模拟新对局」后，即可查看每一步发给各 AI 的完整 Prompt。
                      </div>
                    )
                  }
                  return (
                    <div className="space-y-2">
                      <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-2">
                        <div className="mb-1 text-[10px] font-black uppercase text-sky-700">System Prompt</div>
                        <pre className="whitespace-pre-wrap font-mono text-[11px] text-neutral-800">{p.system}</pre>
                      </div>
                      <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-2">
                        <div className="mb-1 text-[10px] font-black uppercase text-emerald-700">User Prompt</div>
                        <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-neutral-800">
                          {p.user}
                        </pre>
                      </div>
                    </div>
                  )
                })()}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══════════════════ 底部漫画风视觉小说大对话框（1:1 复刻参考图） ═══════════════════ */}
      <div className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex justify-center px-4 sm:px-8">
        <div
          onClick={() => {
            if (typedLen < dialogText.length) setTypedLen(dialogText.length)
          }}
          className="comic-dialog group pointer-events-auto relative w-full max-w-[1060px] overflow-hidden rounded-2xl bg-[#fffef9] px-4 py-3.5 sm:px-5 sm:py-4"
        >
          <div className="flex items-start gap-3.5 sm:gap-4">
            {/* 左侧白底黑框模型专属 Logo 头像盒 */}
            <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl border-[2.5px] border-[#141414] bg-white shadow-[0_3px_0_#141414] sm:h-16 sm:w-16">
              <ModelAvatar
                agentId={activeAgent?.name ?? 'SYS'}
                avatar={activeAgent?.avatar}
                color={activeAgent?.color ?? '#d4f74a'}
                className="h-9 w-9 sm:h-11 sm:w-11"
              />
            </div>

            {/* 右侧：元信息栏 + 台词正文 */}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* 左侧：彩色黑框名字胶囊 + 发言类型 */}
                <div className="flex items-center gap-2.5">
                  <span
                    className="inline-flex items-center rounded-lg border-2 border-[#141414] px-2.5 py-0.5 text-sm font-black leading-tight text-[#141414] sm:text-[17px]"
                    style={{
                      backgroundColor: activeAgent
                        ? getAgentBadgeColor(activeAgent.id, activeAgent.color, activeAgent.badgeColor)
                        : '#d4f74a',
                    }}
                  >
                    {activeAgent?.name ?? frame.stageLabel}
                  </span>
                  <span className="text-sm font-bold text-[#665b4e] sm:text-[17px]">{dialogSubtitle}</span>
                  {activeDecision?.whisper && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        setDialogMode((m) => (m === 'say' ? 'whisper' : 'say'))
                      }}
                      title="切换查看本步悄悄话"
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-md border-[1.5px] border-[#141414] px-1.5 py-0.5 text-[11px] font-black transition ${
                        dialogMode === 'whisper'
                          ? 'bg-fuchsia-300 text-[#141414]'
                          : 'bg-fuchsia-50 text-fuchsia-800 hover:bg-fuchsia-100'
                      }`}
                    >
                      <Lock className="h-2.5 w-2.5" />
                      {dialogMode === 'whisper' ? '看公开' : '悄悄话'}
                    </button>
                  )}
                </div>

                {/* 右侧：本幕多角色切人点 + 精简播控条 */}
                <div
                  className="flex items-center gap-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* 同幕发言人快速切换 */}
                  {speechAgents.length > 1 && (
                    <div className="mr-1 hidden items-center gap-1 sm:flex">
                      {speechAgents.map((a) => {
                        const isCur = a.id === activeAgent?.id
                        const isSpk = a.id === speakingAgentId
                        return (
                          <button
                            key={a.id}
                            onClick={() => {
                              onSelectDialogAgent(a.id)
                              if (voiceEnabled && !playing) onSpeakSingle(a.id)
                            }}
                            title={`切换到 ${a.name} 的发言`}
                            className={`cursor-pointer rounded-md border-[1.5px] px-1.5 py-0.5 text-[11px] font-black transition ${
                              isCur
                                ? 'border-[#141414] text-[#141414] shadow-[0_1.5px_0_#141414]'
                                : 'border-neutral-300 bg-white text-neutral-500 hover:border-[#141414] hover:text-[#141414]'
                            }`}
                            style={
                              isCur
                                ? { backgroundColor: getAgentBadgeColor(a.id, a.color, a.badgeColor) }
                                : undefined
                            }
                          >
                            {isSpk ? '🔊 ' : ''}
                            {a.name}
                          </button>
                        )
                      })}
                    </div>
                  )}

                  {/* 精简播控按钮组 */}
                  <div className="flex items-center gap-1 rounded-lg border-[1.5px] border-neutral-300 bg-neutral-100/80 px-1 py-0.5">
                    <button
                      onClick={() => onSeek(Math.max(0, frameIndex - 1))}
                      disabled={frameIndex <= 0}
                      title="上一幕 (←)"
                      className="cursor-pointer rounded p-1 text-neutral-700 hover:bg-white hover:text-[#141414] disabled:opacity-35"
                    >
                      <SkipBack className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={onTogglePlay}
                      title="播放/暂停 (Space)"
                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md bg-[#141414] text-[#d4f74a] transition hover:brightness-110"
                    >
                      {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-0.5" />}
                    </button>
                    <button
                      onClick={() => onSeek(Math.min(totalFrames - 1, frameIndex + 1))}
                      disabled={frameIndex >= totalFrames - 1}
                      title="下一幕 (→)"
                      className="cursor-pointer rounded p-1 text-neutral-700 hover:bg-white hover:text-[#141414] disabled:opacity-35"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={onToggleVoice}
                      onDoubleClick={onReplayVoice}
                      title={voiceEnabled ? '关闭语音朗读' : '开启语音朗读'}
                      className={`cursor-pointer rounded p-1 transition ${
                        voiceEnabled
                          ? 'text-emerald-700 hover:bg-white'
                          : 'text-neutral-400 hover:bg-white hover:text-neutral-700'
                      }`}
                    >
                      {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      onClick={() => onChangeSpeed(speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1)}
                      title="切换播放倍速"
                      className="cursor-pointer rounded px-1 py-0.5 font-mono text-[11px] font-black text-neutral-700 hover:bg-white"
                    >
                      {speed}x
                    </button>
                  </div>
                </div>
              </div>

              {/* 大号纯黑粗体对话正文 */}
              <p className="mt-2 min-h-[1.6em] text-lg font-black leading-snug tracking-tight text-[#141414] sm:text-[23px]">
                {visibleDialogText}
                {typedLen < dialogText.length && (
                  <span className="ml-0.5 inline-block h-[0.95em] w-[3px] animate-pulse bg-[#141414] align-middle" />
                )}
              </p>
            </div>
          </div>

          {/* 悬停对话框时显现的极细底部进度条（平时完全隐形，保持纯白底边纯净感） */}
          <div
            className="absolute inset-x-0 bottom-0 h-2 cursor-pointer bg-neutral-200/85 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
            onClick={(e) => {
              e.stopPropagation()
              const rect = e.currentTarget.getBoundingClientRect()
              const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
              onSeek(Math.round(ratio * Math.max(0, totalFrames - 1)))
            }}
            title="点击跳转幕数"
          >
            <div
              className="h-full bg-[#141414] transition-all duration-300"
              style={{
                width: `${totalFrames > 1 ? ((frameIndex + 1) / totalFrames) * 100 : 100}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* ═══════════════════ AI 模型配置弹窗（同风格漫画卡片） ═══════════════════ */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="comic-dialog w-full max-w-lg rounded-2xl bg-[#fffef9] p-5 text-[#141414]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-[#141414]" />
                <h3 className="text-base font-black">AI 模型网关配置</h3>
              </div>
              <button
                onClick={() => setShowSettings(false)}
                className="cursor-pointer rounded-lg p-1 text-neutral-500 hover:bg-neutral-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex gap-2">
                <button
                  onClick={() => onChangeLlmConfig({ ...llmConfig, mode: 'mock' })}
                  className={`flex-1 cursor-pointer rounded-xl border-2 p-2.5 text-left transition ${
                    llmConfig.mode === 'mock'
                      ? 'border-[#141414] bg-[#d4f74a] shadow-[0_2px_0_#141414]'
                      : 'border-neutral-300 bg-white text-neutral-600'
                  }`}
                >
                  <div className="font-black">免费策略机器人（Mock）</div>
                  <div className="mt-0.5 text-[11px] opacity-80">无需 API Key，秒级推演不同结局</div>
                </button>
                <button
                  onClick={() => onChangeLlmConfig({ ...llmConfig, mode: 'openai-compatible' })}
                  className={`flex-1 cursor-pointer rounded-xl border-2 p-2.5 text-left transition ${
                    llmConfig.mode === 'openai-compatible'
                      ? 'border-[#141414] bg-[#63b8f6] shadow-[0_2px_0_#141414]'
                      : 'border-neutral-300 bg-white text-neutral-600'
                  }`}
                >
                  <div className="font-black">OpenRouter / OpenAI 兼容</div>
                  <div className="mt-0.5 text-[11px] opacity-80">支持真实大模型、本地 Ollama、LiteLLM</div>
                </button>
              </div>

              {llmConfig.mode === 'openai-compatible' && (
                <div className="space-y-2.5 rounded-xl border-2 border-[#141414] bg-neutral-50 p-3">
                  <div>
                    <label className="mb-1 block font-bold text-neutral-600">API Base URL</label>
                    <input
                      value={llmConfig.baseUrl}
                      onChange={(e) => onChangeLlmConfig({ ...llmConfig, baseUrl: e.target.value })}
                      placeholder="https://openrouter.ai/api/v1 或 http://localhost:11434/v1"
                      className="w-full rounded-lg border-2 border-neutral-300 bg-white px-2.5 py-1.5 text-[#141414] outline-none focus:border-[#141414]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-neutral-600">API Key（仅存内存，不上传）</label>
                    <input
                      type="password"
                      value={llmConfig.apiKey}
                      onChange={(e) => onChangeLlmConfig({ ...llmConfig, apiKey: e.target.value })}
                      placeholder="sk-or-v1-..."
                      className="w-full rounded-lg border-2 border-neutral-300 bg-white px-2.5 py-1.5 text-[#141414] outline-none focus:border-[#141414]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {activeSession.agents.map((a) => (
                      <div key={a.id}>
                        <label className="mb-1 block font-bold text-neutral-600">{a.name} 模型 ID</label>
                        <input
                          value={llmConfig.modelOverrides[a.id] ?? a.model}
                          onChange={(e) =>
                            onChangeLlmConfig({
                              ...llmConfig,
                              modelOverrides: { ...llmConfig.modelOverrides, [a.id]: e.target.value },
                            })
                          }
                          className="w-full rounded-lg border-2 border-neutral-300 bg-white px-2 py-1 text-[11px] text-[#141414] outline-none focus:border-[#141414]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  onClick={() => setShowSettings(false)}
                  className="cursor-pointer rounded-xl border-2 border-[#141414] bg-[#141414] px-4 py-1.5 font-black text-[#d4f74a] shadow-[0_2px_0_#141414] hover:brightness-110"
                >
                  保存并返回舞台
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* ═══════════════════ Agent 角色库与一键换角弹窗 ═══════════════════ */}
      <AgentLibraryModal
        open={showAgentLibrary}
        onClose={() => setShowAgentLibrary(false)}
        slots={activePack.defaultAgents}
        library={agentLibrary}
        onChangeLibrary={onChangeAgentLibrary}
        rosterSeatMap={rosterSeatMap}
        onChangeRosterSeatMap={onChangeRosterSeatMap}
        onResetDefaults={onResetAgentLibrary}
      />
    </>
  )
}
