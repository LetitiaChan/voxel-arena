import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  BUILTIN_AGENT_LIBRARY,
  loadAgentLibrary,
  loadRosterSeatMap,
  profileToAgentMeta,
  remapNamesInText,
  resolveProfileForSlot,
  RosterSeatMap,
  saveAgentLibrary,
  saveRosterSeatMap,
} from './config/agents'
import { DEFAULT_LLM_CONFIG, LLMRuntimeConfig } from './engine/llm'
import { resampleAgent, runMatch } from './engine/runner'
import { speakSequence, speakSingleLine, SpeechLine, stopSpeaking } from './engine/speech'
import { AgentMeta, AgentProfile, CameraPreset, ReplayFrame, ReplaySession, ResolvedDecision } from './engine/types'
import { getRulePack, RULE_PACKS } from './packs'
import { ControlHUD } from './components/ControlHUD'
import { StageCanvas } from './stage/StageCanvas'

function buildInitialSessions(): Record<string, ReplaySession[]> {
  const map: Record<string, ReplaySession[]> = {}
  for (const pack of RULE_PACKS) {
    const builtins = pack.getBuiltinReplays?.() ?? []
    if (builtins.length > 0) {
      map[pack.id] = builtins
    }
  }
  return map
}

export default function App() {
  const [packId, setPackId] = useState(RULE_PACKS[0].id)
  const [sessionsByPack, setSessionsByPack] = useState<Record<string, ReplaySession[]>>(buildInitialSessions)
  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    const first = RULE_PACKS[0].getBuiltinReplays?.()?.[0]
    return first?.id ?? ''
  })
  const [frameIndex, setFrameIndex] = useState(1)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [autoFollow, setAutoFollow] = useState(true)
  const [cameraPreset, setCameraPreset] = useState<CameraPreset | null>(null)
  const [showBubbles, setShowBubbles] = useState(false)
  const [voiceEnabled, setVoiceEnabled] = useState(true)
  const [speakingAgentId, setSpeakingAgentId] = useState<string | null>(null)
  const [manualDialogAgentId, setManualDialogAgentId] = useState<string | null>(null)
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null)
  const [isSimulating, setIsSimulating] = useState(false)
  const [llmConfig, setLlmConfig] = useState<LLMRuntimeConfig>(DEFAULT_LLM_CONFIG)
  const [agentLibrary, setAgentLibrary] = useState<AgentProfile[]>(() => loadAgentLibrary())
  const [rosterSeatMap, setRosterSeatMap] = useState<RosterSeatMap>(() => loadRosterSeatMap())
  const [resampleResult, setResampleResult] = useState<{
    agentId: string
    loading: boolean
    items: Array<{ action: string; plan: string; say: string; source: string }>
  } | null>(null)

  const handleChangeAgentLibrary = useCallback((next: AgentProfile[]) => {
    setAgentLibrary(next)
    saveAgentLibrary(next)
  }, [])

  const handleChangeRosterSeatMap = useCallback((next: RosterSeatMap) => {
    setRosterSeatMap(next)
    saveRosterSeatMap(next)
  }, [])

  const handleResetAgentLibrary = useCallback(() => {
    const freshLib = BUILTIN_AGENT_LIBRARY.map((p) => structuredClone(p))
    const freshMap: RosterSeatMap = {
      Claude: 'Claude',
      GPT: 'GPT',
      Gemini: 'Gemini',
      DeepSeek: 'DeepSeek',
    }
    setAgentLibrary(freshLib)
    setRosterSeatMap(freshMap)
    saveAgentLibrary(freshLib)
    saveRosterSeatMap(freshMap)
  }, [])

  const activePack = useMemo(() => getRulePack(packId), [packId])
  const sessions = sessionsByPack[packId] ?? []
  const rawActiveSession = sessions.find((s) => s.id === activeSessionId) ?? sessions[0]

  // 根据当前 Agent 角色库与席位映射，动态派生当前出场阵容与展示会话（内置回放也能实时一键换角）
  const mappedPackAgents = useMemo<AgentMeta[]>(() => {
    return activePack.defaultAgents.map((slot) => {
      const profile = resolveProfileForSlot(slot.id, rosterSeatMap, agentLibrary, slot)
      return profileToAgentMeta(profile, slot.id)
    })
  }, [activePack.defaultAgents, rosterSeatMap, agentLibrary])

  const activeSession = useMemo<ReplaySession | undefined>(() => {
    if (!rawActiveSession) return undefined
    const mappedAgents = rawActiveSession.agents.map((slot) => {
      const profile = resolveProfileForSlot(slot.id, rosterSeatMap, agentLibrary, slot)
      return profileToAgentMeta(profile, slot.id)
    })
    const agentById = new Map(mappedAgents.map((a) => [a.id, a]))
    const namePairs: Array<[string, string]> = rawActiveSession.agents.map((slot) => {
      const next = agentById.get(slot.id)
      return [slot.name, next?.name ?? slot.name]
    })
    const hasNameChange = namePairs.some(([from, to]) => from !== to)
    const tr = (text: string) => (hasNameChange ? remapNamesInText(text, namePairs) : text)

    const frames: ReplayFrame[] = rawActiveSession.frames.map((frame) => {
      const nextDecisions: Record<string, ResolvedDecision> = {}
      for (const [id, dec] of Object.entries(frame.decisions)) {
        nextDecisions[id] = {
          ...dec,
          say: tr(dec.say),
          plan: tr(dec.plan),
          note: tr(dec.note),
          whisper: dec.whisper
            ? {
                to: agentById.get(dec.whisper.to)?.name ?? tr(dec.whisper.to),
                text: tr(dec.whisper.text),
              }
            : null,
        }
      }
      const nextNotes: Record<string, string> = {}
      for (const [id, n] of Object.entries(frame.notes)) {
        nextNotes[id] = tr(n)
      }
      return {
        ...frame,
        phaseLabel: tr(frame.phaseLabel),
        summary: tr(frame.summary),
        decisions: nextDecisions,
        notes: nextNotes,
        events: frame.events.map((ev) => ({ ...ev, text: tr(ev.text) })),
        scene: {
          ...frame.scene,
          agents: frame.scene.agents.map((ra) => {
            const meta = agentById.get(ra.id)
            if (!meta) return ra
            return {
              ...ra,
              name: meta.name,
              color: meta.color,
              headColor: meta.headColor,
              nameplateColor: meta.nameplateColor ?? meta.accentColor ?? meta.color,
            }
          }),
          highlights: frame.scene.highlights?.map((h) => ({ ...h, value: tr(h.value) })),
        },
      }
    })

    return {
      ...rawActiveSession,
      agents: mappedAgents,
      frames,
      endingSummary: rawActiveSession.endingSummary ? tr(rawActiveSession.endingSummary) : undefined,
    }
  }, [rawActiveSession, rosterSeatMap, agentLibrary])

  // Auto-generate a quick mock session if a rule pack has no builtin replay yet
  useEffect(() => {
    if (sessions.length > 0) {
      if (!sessions.some((s) => s.id === activeSessionId)) {
        setActiveSessionId(sessions[0].id)
        setFrameIndex(0)
      }
      return
    }
    let cancelled = false
    setIsSimulating(true)
    runMatch(activePack, {
      agents: mappedPackAgents,
      llmConfig: { ...DEFAULT_LLM_CONFIG, mode: 'mock' },
      seed: 2026,
    }).then((session) => {
      if (cancelled) return
      setSessionsByPack((prev) => ({ ...prev, [activePack.id]: [session] }))
      setActiveSessionId(session.id)
      setFrameIndex(0)
      setIsSimulating(false)
    })
    return () => {
      cancelled = true
    }
  }, [activePack, sessions, activeSessionId])

  const buildSpeechLines = useCallback(
    (frame: ReplayFrame | undefined, session: ReplaySession | undefined): SpeechLine[] => {
      if (!frame || !session) return []
      const agentMap = new Map(session.agents.map((a) => [a.id, a]))
      const orderedIds =
        frame.speechOrder && frame.speechOrder.length > 0
          ? frame.speechOrder
          : session.agents.map((a) => a.id)

      return orderedIds
        .map<SpeechLine | null>((id) => {
          const a = agentMap.get(id)
          if (!a) return null
          return {
            agentId: a.id,
            agentName: a.name,
            text: frame.decisions[a.id]?.say?.trim() ?? '',
            voice: a.voice,
          }
        })
        .filter((l): l is SpeechLine => l !== null && l.text.length > 0)
    },
    [],
  )

  const speakCurrentFrame = useCallback(
    (onDone?: () => void) => {
      if (!activeSession) return () => {}
      const frame = activeSession.frames[Math.min(frameIndex, activeSession.frames.length - 1)]
      const lines = buildSpeechLines(frame, activeSession)
      if (lines.length === 0) {
        setSpeakingAgentId(null)
        onDone?.()
        return () => {}
      }
      return speakSequence(lines, {
        speed,
        onSpeakerChange: setSpeakingAgentId,
        onComplete: onDone,
      })
    },
    [activeSession, frameIndex, speed, buildSpeechLines],
  )

  // Cleanup speech on unmount
  useEffect(() => () => stopSpeaking(), [])

  // Reset manual speaker choice when switching frames or sessions
  useEffect(() => {
    setManualDialogAgentId(null)
  }, [frameIndex, activeSessionId])

  // Keyboard shortcuts: Space play/pause, Left/Right seek frames
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return
      }
      if (!activeSession) return
      if (e.code === 'Space') {
        e.preventDefault()
        setPlaying((p) => {
          if (!p && frameIndex >= activeSession.frames.length - 1) setFrameIndex(0)
          return !p
        })
      } else if (e.code === 'ArrowRight') {
        e.preventDefault()
        setFrameIndex((i) => Math.min(activeSession.frames.length - 1, i + 1))
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault()
        setFrameIndex((i) => Math.max(0, i - 1))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeSession, frameIndex])

  // Auto-playback + synced voice narration
  useEffect(() => {
    if (!activeSession) return

    if (!playing) {
      // 手动翻幕时，如果开启语音且不是第 0 幕开局，自动播报本幕台词
      if (voiceEnabled && frameIndex > 0) {
        const cancel = speakCurrentFrame()
        return () => cancel()
      }
      stopSpeaking()
      setSpeakingAgentId(null)
      return
    }

    let nextTimer: number | null = null
    const advance = () => {
      setFrameIndex((prev) => {
        if (prev >= activeSession.frames.length - 1) {
          setPlaying(false)
          return prev
        }
        return prev + 1
      })
    }

    if (voiceEnabled) {
      const frame = activeSession.frames[Math.min(frameIndex, activeSession.frames.length - 1)]
      const lines = buildSpeechLines(frame, activeSession)
      if (lines.length > 0) {
        const cancel = speakSequence(lines, {
          speed,
          onSpeakerChange: setSpeakingAgentId,
          onComplete: () => {
            nextTimer = window.setTimeout(advance, Math.round(650 / speed))
          },
        })
        return () => {
          cancel()
          if (nextTimer !== null) window.clearTimeout(nextTimer)
        }
      }
    }

    stopSpeaking()
    setSpeakingAgentId(null)
    nextTimer = window.setTimeout(advance, Math.round(2400 / speed))
    return () => {
      if (nextTimer !== null) window.clearTimeout(nextTimer)
    }
  }, [playing, speed, activeSession, frameIndex, voiceEnabled, speakCurrentFrame, buildSpeechLines])

  const handleSelectPack = (nextId: string) => {
    setPackId(nextId)
    setPlaying(false)
    setFrameIndex(0)
    setSelectedAgentId(null)
    setResampleResult(null)
    setAutoFollow(true)
    setCameraPreset(null)
  }

  const handleRunSimulation = async () => {
    setIsSimulating(true)
    setPlaying(false)
    setResampleResult(null)
    try {
      const liveId = `${activePack.id}-live-${Date.now()}`
      const effectiveModelOverrides: Record<string, string> = { ...llmConfig.modelOverrides }
      for (const a of mappedPackAgents) {
        effectiveModelOverrides[a.id] = a.model
      }
      const session = await runMatch(activePack, {
        agents: mappedPackAgents,
        llmConfig: { ...llmConfig, modelOverrides: effectiveModelOverrides },
        seed: Math.floor(Math.random() * 100000),
        onFrame: (frame) => {
          setSessionsByPack((prev) => {
            const list = prev[activePack.id] ?? []
            const existing = list.find((s) => s.id === liveId)
            const updated: ReplaySession = existing
              ? { ...existing, frames: [...existing.frames, frame] }
              : {
                  id: liveId,
                  packId: activePack.id,
                  title: `${activePack.title} · 实时推演`,
                  subtitle: llmConfig.mode === 'openai-compatible' && llmConfig.apiKey ? '真模型' : '策略Mock',
                  createdAt: new Date().toISOString(),
                  agents: mappedPackAgents,
                  frames: [frame],
                }
            const nextList = existing ? list.map((s) => (s.id === liveId ? updated : s)) : [updated, ...list]
            return { ...prev, [activePack.id]: nextList }
          })
          setActiveSessionId(liveId)
          setFrameIndex(frame.stepIndex)
        },
      })
      setSessionsByPack((prev) => ({
        ...prev,
        [activePack.id]: (prev[activePack.id] ?? []).map((s) =>
          s.id === liveId ? { ...session, id: liveId } : s,
        ),
      }))
    } finally {
      setIsSimulating(false)
    }
  }

  const handleResampleAgent = async (agentId: string) => {
    if (!activeSession) return
    const frame = activeSession.frames[frameIndex]
    const agent = activeSession.agents.find((a) => a.id === agentId)
    if (!frame || !agent) return
    setResampleResult({ agentId, loading: true, items: [] })
    const items = await resampleAgent(activePack, frame, agent, 5, llmConfig)
    setResampleResult({ agentId, loading: false, items })
  }

  if (!activeSession) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-950 text-sm text-slate-300">
        正在构建体素空岛舞台...
      </div>
    )
  }

  const currentFrame = activeSession.frames[Math.min(frameIndex, activeSession.frames.length - 1)]
  const frameSpeakers = useMemo(() => {
    const ordered =
      currentFrame.speechOrder && currentFrame.speechOrder.length > 0
        ? currentFrame.speechOrder
        : activeSession.agents.map((a) => a.id)
    return ordered.filter((id) => (currentFrame.decisions[id]?.say?.trim().length ?? 0) > 0)
  }, [currentFrame, activeSession.agents])

  const activeDialogAgentId = useMemo(() => {
    if (speakingAgentId && currentFrame.decisions[speakingAgentId]) return speakingAgentId
    if (manualDialogAgentId && currentFrame.decisions[manualDialogAgentId]) return manualDialogAgentId
    return frameSpeakers[0] ?? null
  }, [speakingAgentId, manualDialogAgentId, currentFrame, frameSpeakers])

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#e3d8e0]">
      <StageCanvas
        frame={currentFrame}
        cameraPreset={cameraPreset}
        autoFollow={autoFollow}
        selectedAgentId={selectedAgentId}
        speakingAgentId={speakingAgentId}
        focusedAgentId={activeDialogAgentId}
        onSelectAgent={(id) => {
          setSelectedAgentId(id)
          setManualDialogAgentId(id)
        }}
        showBubbles={showBubbles}
      />
      <ControlHUD
        packs={RULE_PACKS}
        activePack={activePack}
        onSelectPack={handleSelectPack}
        sessions={sessions}
        activeSession={activeSession}
        onSelectSession={(id) => {
          setActiveSessionId(id)
          setFrameIndex(0)
          setPlaying(false)
          setResampleResult(null)
        }}
        frameIndex={frameIndex}
        onSeek={(idx) => {
          setFrameIndex(idx)
          setResampleResult(null)
        }}
        playing={playing}
        onTogglePlay={() => {
          if (frameIndex >= activeSession.frames.length - 1) setFrameIndex(0)
          setPlaying((p) => !p)
        }}
        speed={speed}
        onChangeSpeed={setSpeed}
        cameraPreset={cameraPreset}
        onSelectCamera={(preset) => {
          setAutoFollow(false)
          setCameraPreset(preset)
        }}
        autoFollow={autoFollow}
        onToggleAutoFollow={() => setAutoFollow((v) => !v)}
        showBubbles={showBubbles}
        onToggleBubbles={() => setShowBubbles((v) => !v)}
        voiceEnabled={voiceEnabled}
        onToggleVoice={() => {
          setVoiceEnabled((prev) => {
            if (prev) {
              stopSpeaking()
              setSpeakingAgentId(null)
            }
            return !prev
          })
        }}
        onReplayVoice={() => {
          setVoiceEnabled(true)
          speakCurrentFrame()
        }}
        speakingAgentId={speakingAgentId}
        activeDialogAgentId={activeDialogAgentId}
        onSelectDialogAgent={(id) => setManualDialogAgentId(id)}
        onSpeakSingle={(agentId) => {
          const text = currentFrame.decisions[agentId]?.say?.trim()
          const agent = activeSession.agents.find((a) => a.id === agentId)
          if (!text || !agent) return
          setManualDialogAgentId(agentId)
          speakSingleLine(
            { agentId: agent.id, agentName: agent.name, text, voice: agent.voice },
            speed,
            () => setSpeakingAgentId(agent.id),
            () => setSpeakingAgentId(null),
          )
        }}
        selectedAgentId={selectedAgentId}
        onSelectAgent={setSelectedAgentId}
        isSimulating={isSimulating}
        onRunSimulation={handleRunSimulation}
        llmConfig={llmConfig}
        onChangeLlmConfig={setLlmConfig}
        agentLibrary={agentLibrary}
        onChangeAgentLibrary={handleChangeAgentLibrary}
        rosterSeatMap={rosterSeatMap}
        onChangeRosterSeatMap={handleChangeRosterSeatMap}
        onResetAgentLibrary={handleResetAgentLibrary}
        onImportSession={(imported) => {
          const targetPack = imported.packId || activePack.id
          setPackId(targetPack)
          setSessionsByPack((prev) => ({
            ...prev,
            [targetPack]: [imported, ...(prev[targetPack] ?? [])],
          }))
          setActiveSessionId(imported.id)
          setFrameIndex(0)
          setPlaying(false)
        }}
        onResampleAgent={handleResampleAgent}
        resampleResult={resampleResult}
      />
    </div>
  )
}
