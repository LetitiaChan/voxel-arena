import { AgentDecision, AgentMeta, DecisionSchema, ResolvedDecision } from './types'

export interface LLMRuntimeConfig {
  mode: 'mock' | 'openai-compatible'
  baseUrl: string
  apiKey: string
  modelOverrides: Record<string, string>
  maxTokens: number
  temperature: number
}

export const DEFAULT_LLM_CONFIG: LLMRuntimeConfig = {
  mode: 'mock',
  baseUrl: 'https://openrouter.ai/api/v1',
  apiKey: '',
  modelOverrides: {
    Claude: 'anthropic/claude-sonnet-4',
    GPT: 'openai/gpt-4.1',
    Gemini: 'google/gemini-2.5-pro',
    DeepSeek: 'deepseek/deepseek-r1',
  },
  maxTokens: 4096,
  temperature: 0.7,
}

export function extractJsonObject(text: string): unknown | null {
  if (!text) return null
  const cleaned = text.replace(/```json\s*/gi, '').replace(/```/g, '').trim()
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    return JSON.parse(cleaned.slice(start, end + 1))
  } catch {
    return null
  }
}

export function normalizeDecision(
  raw: AgentDecision,
  allowedActions: string[],
  validPeerIds: string[],
  selfId: string,
  prevNote: string,
  source: 'mock' | 'llm' | 'replay',
  latencyMs?: number,
): ResolvedDecision {
  const parsed = DecisionSchema.safeParse(raw)
  const base: AgentDecision = parsed.success
    ? parsed.data
    : { plan: '', say: '', whisper: null, action: '等待', note: prevNote }

  let action = (base.action || '等待').trim()
  let droppedReason: string | undefined

  if (!allowedActions.includes(action)) {
    const fuzzy = allowedActions.find((candidate) => action.includes(candidate))
    if (fuzzy) {
      action = fuzzy
    } else if (action !== '等待') {
      droppedReason = `非法动作「${action}」已自动回退为「等待」`
      action = '等待'
    }
  }

  let whisper = base.whisper ?? null
  if (whisper) {
    const target = validPeerIds.find(
      (id) => id !== selfId && whisper!.to.toLowerCase().includes(id.toLowerCase()),
    )
    if (!target || !whisper.text.trim()) {
      whisper = null
    } else {
      whisper = { to: target, text: whisper.text.trim().slice(0, 110) }
    }
  }

  return {
    plan: base.plan.trim().slice(0, 240),
    say: base.say.trim().slice(0, 120),
    whisper,
    action,
    rawAction: base.action,
    droppedReason,
    note: base.note.trim().slice(0, 400) || prevNote,
    source,
    latencyMs,
  }
}

export async function callOpenAICompatible(
  agent: AgentMeta,
  prompt: { system: string; user: string },
  config: LLMRuntimeConfig,
  signal?: AbortSignal,
): Promise<{ ok: boolean; decision?: AgentDecision; rawText?: string; error?: string; latencyMs: number }> {
  const t0 = performance.now()
  const endpoint = config.baseUrl.replace(/\/+$/, '') + '/chat/completions'
  const model = config.modelOverrides[agent.id] || agent.model

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        signal,
        headers: {
          'Content-Type': 'application/json',
          ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
        },
        body: JSON.stringify({
          model,
          temperature: config.temperature,
          max_tokens: config.maxTokens,
          messages: [
            { role: 'system', content: prompt.system },
            { role: 'user', content: prompt.user },
          ],
        }),
      })

      const json = (await res.json()) as {
        error?: { message?: string }
        choices?: Array<{ message?: { content?: string } }>
      }

      if (!res.ok) {
        if (attempt === 3) {
          return {
            ok: false,
            error: json.error?.message || `HTTP ${res.status}`,
            latencyMs: Math.round(performance.now() - t0),
          }
        }
        continue
      }

      const content = json.choices?.[0]?.message?.content ?? ''
      const extracted = extractJsonObject(content)
      if (extracted) {
        const parsed = DecisionSchema.safeParse(extracted)
        if (parsed.success) {
          return {
            ok: true,
            decision: parsed.data,
            rawText: content,
            latencyMs: Math.round(performance.now() - t0),
          }
        }
      }

      if (attempt === 3) {
        return {
          ok: false,
          rawText: content,
          error: '返回内容无法解析为约定 JSON 格式',
          latencyMs: Math.round(performance.now() - t0),
        }
      }
    } catch (err) {
      if (attempt === 3) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
          latencyMs: Math.round(performance.now() - t0),
        }
      }
    }
  }

  return {
    ok: false,
    error: '请求重试次数用尽',
    latencyMs: Math.round(performance.now() - t0),
  }
}
