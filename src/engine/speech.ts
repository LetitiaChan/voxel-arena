// 免费真人级神经语音朗读器（零 API Key、零费用）
// 优先级：
// 1. 本地 Vite /api/tts（微软免费 Edge-TTS 神经语音：Claude=云健男声 / DeepSeek=云扬男声 / GPT=晓晓女声 / Gemini=晓伊女声；断网自动回退 Windows SAPI 康康男声）
// 2. 纯静态托管无后端时自动降级浏览器 Web Speech API

import { AgentVoiceConfig } from './types'

export interface SpeechLine {
  agentId: string
  agentName: string
  text: string
  voice?: AgentVoiceConfig
}

interface FallbackProfile {
  pitch: number
  rate: number
  preferMale: boolean
}

const FALLBACK_PROFILES: Record<string, FallbackProfile> = {
  Claude: { pitch: 0.76, rate: 1.0, preferMale: true },
  DeepSeek: { pitch: 0.94, rate: 1.08, preferMale: true },
  GPT: { pitch: 1.14, rate: 1.04, preferMale: false },
  Gemini: { pitch: 0.96, rate: 1.0, preferMale: false },
}

let activeRunId = 0
let activeAudio: HTMLAudioElement | null = null
let activeAbort: AbortController | null = null
let localApiHealthy: boolean | null = null
const failedVoiceURIs = new Set<string>()
const blobUrlCache = new Map<string, string>()

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && (typeof Audio !== 'undefined' || 'speechSynthesis' in window)
}

export function stopSpeaking(): void {
  activeRunId++
  if (activeAbort) {
    activeAbort.abort()
    activeAbort = null
  }
  if (activeAudio) {
    try {
      activeAudio.onended = null
      activeAudio.onerror = null
      activeAudio.pause()
      activeAudio.currentTime = 0
    } catch {
      // ignore
    }
    activeAudio = null
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel()
    } catch {
      // ignore
    }
  }
}

async function fetchNeuralAudioUrl(line: SpeechLine, signal?: AbortSignal): Promise<string | null> {
  if (localApiHealthy === false) return null
  const voiceSig = line.voice
    ? `${line.voice.edgeVoice}|${line.voice.rate ?? ''}|${line.voice.gender}`
    : line.agentId
  const key = `${voiceSig}|${line.text}`
  const cached = blobUrlCache.get(key)
  if (cached) return cached

  try {
    const res = await fetch('/api/tts', {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agentId: line.agentId,
        text: line.text,
        voice: line.voice
          ? {
              edgeVoice: line.voice.edgeVoice,
              rate: line.voice.rate,
              gender: line.voice.gender,
            }
          : undefined,
      }),
    })
    if (!res.ok) {
      if (res.status === 404) localApiHealthy = false
      return null
    }
    localApiHealthy = true
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    if (blobUrlCache.size > 120) {
      const firstKey = blobUrlCache.keys().next().value
      if (firstKey) {
        const oldUrl = blobUrlCache.get(firstKey)
        if (oldUrl) URL.revokeObjectURL(oldUrl)
        blobUrlCache.delete(firstKey)
      }
    }
    blobUrlCache.set(key, url)
    return url
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') return null
    return null
  }
}

async function playWithNeuralApi(
  line: SpeechLine,
  speed: number,
  runId: number,
  onStart: () => void,
  onDone: () => void,
): Promise<'ok' | 'blocked' | 'unavailable'> {
  const abort = new AbortController()
  activeAbort = abort
  const url = await fetchNeuralAudioUrl(line, abort.signal)
  if (runId !== activeRunId) return 'ok'
  if (!url) return 'unavailable'

  const audio = new Audio(url)
  audio.playbackRate = Math.min(2.0, Math.max(0.6, speed))
  audio.preservesPitch = true
  activeAudio = audio

  return new Promise((resolve) => {
    let settled = false
    const finish = (status: 'ok' | 'blocked' | 'unavailable') => {
      if (settled) return
      settled = true
      if (activeAudio === audio) activeAudio = null
      resolve(status)
    }

    audio.onended = () => {
      finish('ok')
      if (runId === activeRunId) onDone()
    }
    audio.onerror = () => {
      finish('unavailable')
    }

    audio
      .play()
      .then(() => {
        if (runId === activeRunId) onStart()
      })
      .catch((err: unknown) => {
        const name = (err as Error)?.name || ''
        if (name === 'NotAllowedError') {
          // 浏览器首次自动播放被策略拦截时，不降级成机械女声，静默结束等待用户点击交互
          finish('blocked')
          if (runId === activeRunId) onDone()
        } else {
          finish('unavailable')
        }
      })
  })
}

// ── 浏览器原生 Web Speech 兜底（仅在无本地服务时启用）
function parseRateMultiplier(rate?: string): number {
  if (!rate) return 1
  const m = rate.match(/^([+-]?\d+)%$/)
  if (!m) return 1
  return Math.max(0.65, Math.min(1.6, 1 + Number(m[1]) / 100))
}

function pickBrowserVoice(line: SpeechLine, allowCustomVoice: boolean) {
  const fallback = FALLBACK_PROFILES[line.agentId] ?? { pitch: 1, rate: 1, preferMale: false }
  const profile: FallbackProfile = line.voice
    ? {
        pitch: line.voice.pitch ?? fallback.pitch,
        rate: parseRateMultiplier(line.voice.rate),
        preferMale: line.voice.gender === 'male',
      }
    : fallback

  if (!allowCustomVoice || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { voice: null, pitch: profile.pitch, rate: profile.rate }
  }
  const all = window.speechSynthesis.getVoices()
  const zh = all
    .filter(
      (v) =>
        !failedVoiceURIs.has(v.voiceURI) &&
        (/^zh/i.test(v.lang) || /cmn|chinese|中文|普通话|huihui|kangkang|yaoyao|xiaoxiao|yunxi/i.test(v.name)),
    )
    .sort((a, b) => Number(b.localService) - Number(a.localService))

  if (zh.length === 0) return { voice: null, pitch: profile.pitch, rate: profile.rate }
  const maleRegex = /kangkang|yunxi|yunyang|yunjian|male|男/i
  const femaleRegex = /huihui|yaoyao|xiaoxiao|xiaoyi|female|女/i
  const preferred = zh.filter((v) => (profile.preferMale ? maleRegex.test(v.name) : femaleRegex.test(v.name)))
  return { voice: preferred[0] ?? zh[0], pitch: profile.pitch, rate: profile.rate }
}

function playWithBrowserSpeech(
  line: SpeechLine,
  speed: number,
  runId: number,
  allowCustomVoice: boolean,
  onStart: () => void,
  onDone: () => void,
): void {
  if (runId !== activeRunId || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onDone()
    return
  }

  const { voice, pitch, rate } = pickBrowserVoice(line, allowCustomVoice)
  const utter = new SpeechSynthesisUtterance(line.text)
  utter.lang = voice?.lang || 'zh-CN'
  if (voice) utter.voice = voice
  utter.pitch = Math.min(1.6, Math.max(0.5, pitch))
  utter.rate = Math.min(2.0, Math.max(0.65, rate * speed))
  utter.volume = 1

  let settled = false
  let started = false
  const guard = window.setTimeout(() => {
    if (settled || started || runId !== activeRunId) return
    settled = true
    if (voice) failedVoiceURIs.add(voice.voiceURI)
    window.speechSynthesis.cancel()
    if (allowCustomVoice) {
      playWithBrowserSpeech(line, speed, runId, false, onStart, onDone)
    } else {
      onDone()
    }
  }, 1800)

  utter.onstart = () => {
    if (runId !== activeRunId) return
    started = true
    window.clearTimeout(guard)
    onStart()
  }
  utter.onend = () => {
    if (settled || runId !== activeRunId) return
    settled = true
    window.clearTimeout(guard)
    onDone()
  }
  utter.onerror = (ev) => {
    if (settled || runId !== activeRunId) return
    settled = true
    window.clearTimeout(guard)
    if (ev.error === 'interrupted' || ev.error === 'canceled') return
    if (voice) failedVoiceURIs.add(voice.voiceURI)
    if (allowCustomVoice) {
      playWithBrowserSpeech(line, speed, runId, false, onStart, onDone)
    } else {
      onDone()
    }
  }

  if (window.speechSynthesis.paused) window.speechSynthesis.resume()
  window.speechSynthesis.speak(utter)
}

async function speakOneLineInternal(
  line: SpeechLine,
  speed: number,
  runId: number,
  onStart: () => void,
  onDone: () => void,
): Promise<void> {
  const status = await playWithNeuralApi(line, speed, runId, onStart, onDone)
  if (status === 'unavailable' && runId === activeRunId) {
    playWithBrowserSpeech(line, speed, runId, true, onStart, onDone)
  }
}

export function speakSingleLine(
  line: SpeechLine,
  speed = 1,
  onStart?: () => void,
  onEnd?: () => void,
): void {
  if (!isSpeechSupported() || !line.text.trim()) {
    onEnd?.()
    return
  }
  stopSpeaking()
  const runId = activeRunId
  void speakOneLineInternal(
    line,
    speed,
    runId,
    () => onStart?.(),
    () => onEnd?.(),
  )
}

export function speakSequence(
  lines: SpeechLine[],
  options: {
    speed?: number
    onSpeakerChange?: (agentId: string | null) => void
    onComplete?: () => void
  } = {},
): () => void {
  stopSpeaking()
  const runId = activeRunId
  const valid = lines.filter((l) => l.text.trim().length > 0)

  if (!isSpeechSupported() || valid.length === 0) {
    options.onSpeakerChange?.(null)
    options.onComplete?.()
    return () => {}
  }

  const speed = options.speed ?? 1
  let pauseTimer: number | null = null

  const playNext = (i: number) => {
    if (runId !== activeRunId) return
    if (i >= valid.length) {
      options.onSpeakerChange?.(null)
      options.onComplete?.()
      return
    }
    const line = valid[i]
    // 提前并发预拉取下一句的 MP3，切换角色零等待
    if (i + 1 < valid.length) {
      void fetchNeuralAudioUrl(valid[i + 1])
    }

    void speakOneLineInternal(
      line,
      speed,
      runId,
      () => options.onSpeakerChange?.(line.agentId),
      () => {
        if (runId !== activeRunId) return
        pauseTimer = window.setTimeout(() => playNext(i + 1), Math.round(200 / speed))
      },
    )
  }

  pauseTimer = window.setTimeout(() => playNext(0), 40)

  return () => {
    if (pauseTimer !== null) window.clearTimeout(pauseTimer)
    if (runId === activeRunId) {
      stopSpeaking()
      options.onSpeakerChange?.(null)
    }
  }
}
