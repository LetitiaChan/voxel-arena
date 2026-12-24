import { callOpenAICompatible, LLMRuntimeConfig, normalizeDecision } from './llm'
import {
  AgentDecision,
  AgentMeta,
  ReplayFrame,
  ReplaySession,
  ResolvedDecision,
  RulePack,
  WhisperLink,
} from './types'

export function createRng(seed = 2026) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

export interface RunMatchOptions {
  agents?: AgentMeta[]
  llmConfig: LLMRuntimeConfig
  seed?: number
  maxSteps?: number
  signal?: AbortSignal
  onFrame?: (frame: ReplayFrame) => void
}

export async function runMatch<TState>(
  pack: RulePack<TState>,
  options: RunMatchOptions,
): Promise<ReplaySession> {
  const agents = options.agents ?? pack.defaultAgents
  const rng = createRng(options.seed ?? Math.floor(Math.random() * 100000))
  const peerIds = agents.map((a) => a.id)
  let state = pack.createInitialState(agents)
  const frames: ReplayFrame[] = []
  const maxSteps = options.maxSteps ?? 40

  // Step 0: opening showcase frame
  const initMeta = pack.getStepMeta(state)
  const openingFrame: ReplayFrame = {
    stepIndex: 0,
    stageLabel: initMeta.stageLabel,
    phaseLabel: '开局就位',
    summary: initMeta.summary,
    decisions: {},
    events: [{ text: `《${pack.title}》开局，${agents.map((a) => a.name).join('、')}已就位。`, major: true }],
    scene: pack.buildScene(state, [], []),
    notes: pack.getNotes(state),
    scores: pack.getScores(state),
    stateSnapshot: structuredClone(state),
  }
  frames.push(openingFrame)
  options.onFrame?.(openingFrame)

  let guard = 0
  while (!pack.isFinished(state) && guard < maxSteps) {
    if (options.signal?.aborted) break
    guard++
    const meta = pack.getStepMeta(state)
    const prevNotes = pack.getNotes(state)
    const prompts: Record<string, { system: string; user: string }> = {}
    const decisions: Record<string, ResolvedDecision> = {}

    await Promise.all(
      agents.map(async (agent) => {
        const prompt = pack.buildPrompt(state, agent.id)
        prompts[agent.id] = prompt
        const allowed = pack.getAllowedActions(state, agent.id)

        if (options.llmConfig.mode === 'openai-compatible' && options.llmConfig.apiKey) {
          const res = await callOpenAICompatible(agent, prompt, options.llmConfig, options.signal)
          if (res.ok && res.decision) {
            decisions[agent.id] = normalizeDecision(
              res.decision,
              allowed,
              peerIds,
              agent.id,
              prevNotes[agent.id] ?? '',
              'llm',
              res.latencyMs,
            )
            return
          }
          const fallback = pack.scriptedPolicy(state, agent.id, rng)
          decisions[agent.id] = normalizeDecision(
            {
              ...fallback,
              plan: `[模型调用回退: ${res.error ?? '未知错误'}] ${fallback.plan}`,
            },
            allowed,
            peerIds,
            agent.id,
            prevNotes[agent.id] ?? '',
            'mock',
            res.latencyMs,
          )
          return
        }

        const scripted = pack.scriptedPolicy(state, agent.id, rng)
        decisions[agent.id] = normalizeDecision(
          scripted,
          allowed,
          peerIds,
          agent.id,
          prevNotes[agent.id] ?? '',
          'mock',
          12,
        )
      }),
    )

    const whispers: WhisperLink[] = []
    for (const agent of agents) {
      const w = decisions[agent.id]?.whisper
      if (w) whispers.push({ from: agent.id, to: w.to, text: w.text })
    }

    // 仿照原版 game.js：每步公开发言顺序随机打乱（有台词者按随机先后排在前面，沉默者排在后面）
    const speakers = agents
      .filter((a) => (decisions[a.id]?.say?.trim().length ?? 0) > 0)
      .map((a) => a.id)
    for (let i = speakers.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[speakers[i], speakers[j]] = [speakers[j], speakers[i]]
    }
    const silent = agents.filter((a) => !speakers.includes(a.id)).map((a) => a.id)
    const speechOrder = [...speakers, ...silent]

    const { nextState, events, effects } = pack.step(state, decisions, rng)
    state = nextState

    const frame: ReplayFrame = {
      stepIndex: frames.length,
      stageLabel: meta.stageLabel,
      phaseLabel: meta.phaseLabel,
      summary: meta.summary,
      decisions,
      speechOrder,
      events,
      scene: pack.buildScene(state, whispers, effects, decisions),
      prompts,
      notes: pack.getNotes(state),
      scores: pack.getScores(state),
      stateSnapshot: structuredClone(state),
    }

    frames.push(frame)
    options.onFrame?.(frame)
  }

  return {
    id: `${pack.id}-${Date.now()}`,
    packId: pack.id,
    title: `${pack.title} · 新模拟局`,
    subtitle:
      options.llmConfig.mode === 'openai-compatible' && options.llmConfig.apiKey
        ? '真实大模型实跑'
        : '内置博弈策略机器人快跑',
    createdAt: new Date().toISOString(),
    agents,
    frames,
    endingSummary: pack.getEndingSummary(state),
  }
}

export async function resampleAgent<TState>(
  pack: RulePack<TState>,
  frame: ReplayFrame,
  agent: AgentMeta,
  count: number,
  llmConfig: LLMRuntimeConfig,
): Promise<Array<{ action: string; plan: string; say: string; source: 'mock' | 'llm' }>> {
  const prompt = frame.prompts?.[agent.id]
  const state = frame.stateSnapshot as TState | undefined
  const results: Array<{ action: string; plan: string; say: string; source: 'mock' | 'llm' }> = []
  const rng = createRng(Date.now() % 99999)

  for (let i = 0; i < count; i++) {
    if (llmConfig.mode === 'openai-compatible' && llmConfig.apiKey && prompt) {
      const r = await callOpenAICompatible(agent, prompt, llmConfig)
      if (r.ok && r.decision) {
        results.push({
          action: r.decision.action,
          plan: r.decision.plan,
          say: r.decision.say,
          source: 'llm',
        })
        continue
      }
    }
    if (state) {
      const d: AgentDecision = pack.scriptedPolicy(state, agent.id, rng)
      results.push({
        action: d.action,
        plan: d.plan,
        say: d.say,
        source: 'mock',
      })
    }
  }
  return results
}
