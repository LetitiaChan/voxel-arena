import { spawn } from 'node:child_process'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

interface TtsVoicePayload {
  edgeVoice?: string
  rate?: string
  gender?: 'male' | 'female'
}

interface TtsBody {
  agentId?: string
  text?: string
  speed?: number
  voice?: TtsVoicePayload
}

const VALID_EDGE_VOICE_RE = /^[a-zA-Z]{2,3}-[a-zA-Z]{2,4}(-[a-zA-Z]+)?-[a-zA-Z]+Neural$/
const VALID_RATE_RE = /^[+-]?\d{1,2}%$/

// 免费微软神经语音（Edge-TTS）：真人播音级质感
// Claude & DeepSeek 为两位风格迥异的真人男声，GPT & Gemini 为两位清晰女声
const NEURAL_VOICE_MAP: Record<string, { voice: string; rate?: string }> = {
  Claude: { voice: 'zh-CN-YunjianNeural', rate: '+4%' }, // 云健 · 低沉磁性男声
  DeepSeek: { voice: 'zh-CN-YunyangNeural', rate: '+8%' }, // 云扬 · 沉稳专业男声
  GPT: { voice: 'zh-CN-XiaoxiaoNeural', rate: '+4%' }, // 晓晓 · 活泼明快女声
  Gemini: { voice: 'zh-CN-XiaoyiNeural', rate: '+4%' }, // 晓伊 · 温和知性女声
}

// 断网时的 Windows 本机离线兜底音色
const SAPI_FALLBACK_MAP: Record<string, { preferred: string[]; rate: number }> = {
  Claude: { preferred: ['Microsoft Kangkang', 'Microsoft Huihui'], rate: 1 },
  DeepSeek: { preferred: ['Microsoft Kangkang', 'Microsoft Huihui'], rate: 2 },
  GPT: { preferred: ['Microsoft Huihui', 'Microsoft Huihui Desktop', 'Microsoft Yaoyao'], rate: 2 },
  Gemini: { preferred: ['Microsoft Yaoyao', 'Microsoft Huihui', 'Microsoft Huihui Desktop'], rate: 1 },
}

interface CachedAudio {
  buffer: Buffer
  contentType: string
  engine: string
  voice: string
}

const ttsCache = new Map<string, CachedAudio>()

async function synthesizeEdgeNeural(
  agentId: string,
  text: string,
  voiceOverride?: TtsVoicePayload,
): Promise<CachedAudio> {
  const fallback = NEURAL_VOICE_MAP[agentId] ?? NEURAL_VOICE_MAP.Claude
  const edgeVoice =
    voiceOverride?.edgeVoice && VALID_EDGE_VOICE_RE.test(voiceOverride.edgeVoice)
      ? voiceOverride.edgeVoice
      : fallback.voice
  const rate =
    voiceOverride?.rate && VALID_RATE_RE.test(voiceOverride.rate)
      ? voiceOverride.rate
      : fallback.rate

  const tts = new MsEdgeTTS()
  try {
    await tts.setMetadata(edgeVoice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3)
    const { audioStream } = tts.toStream(text, rate ? { rate } : undefined)
    const chunks: Buffer[] = []
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
    }
    const buffer = Buffer.concat(chunks)
    if (buffer.length < 256) {
      throw new Error('Empty Edge-TTS audio stream')
    }
    return {
      buffer,
      contentType: 'audio/mpeg',
      engine: 'edge-neural',
      voice: edgeVoice,
    }
  } finally {
    tts.close()
  }
}

function synthesizeWindowsWav(
  agentId: string,
  text: string,
  voiceOverride?: TtsVoicePayload,
): Promise<CachedAudio> {
  const fallback = SAPI_FALLBACK_MAP[agentId] ?? { preferred: ['Microsoft Huihui'], rate: 1 }
  const preferred =
    voiceOverride?.gender === 'male'
      ? ['Microsoft Kangkang', 'Microsoft Huihui']
      : voiceOverride?.gender === 'female'
        ? ['Microsoft Huihui', 'Microsoft Huihui Desktop', 'Microsoft Yaoyao']
        : fallback.preferred
  const cfg = { preferred, rate: fallback.rate }
  return new Promise((resolve, reject) => {
    if (process.platform !== 'win32') {
      reject(new Error('Windows SAPI TTS is only available on Windows'))
      return
    }
    const textB64 = Buffer.from(text, 'utf8').toString('base64')
    const preferredB64 = Buffer.from(JSON.stringify(cfg.preferred), 'utf8').toString('base64')
    const psScript = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$text = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String('${textB64}'))
$prefs = ([System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String('${preferredB64}'))) | ConvertFrom-Json
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$installed = $synth.GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name }
$chosen = ''
foreach ($p in $prefs) {
  if ($installed -contains $p) {
    $synth.SelectVoice($p)
    $chosen = $p
    break
  }
}
$synth.Rate = ${cfg.rate}
$ms = New-Object System.IO.MemoryStream
$synth.SetOutputToWaveStream($ms)
$synth.Speak($text)
$synth.Dispose()
[Console]::Out.Write([System.Convert]::ToBase64String($ms.ToArray()))
`
    const child = spawn('powershell', ['-NoProfile', '-NonInteractive', '-Command', psScript], {
      windowsHide: true,
    })
    const chunks: Buffer[] = []
    let errText = ''
    child.stdout.on('data', (d: Buffer) => chunks.push(d))
    child.stderr.on('data', (d: Buffer) => {
      errText += d.toString('utf8')
    })
    child.on('error', reject)
    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(errText || `PowerShell exited with code ${code}`))
        return
      }
      const b64 = Buffer.concat(chunks).toString('utf8').trim()
      if (!b64) {
        reject(new Error('Empty WAV output from SAPI'))
        return
      }
      resolve({
        buffer: Buffer.from(b64, 'base64'),
        contentType: 'audio/wav',
        engine: 'windows-sapi',
        voice: cfg.preferred[0],
      })
    })
  })
}

async function synthesizeBest(
  agentId: string,
  text: string,
  voiceOverride?: TtsVoicePayload,
): Promise<CachedAudio> {
  const voiceKey = `${voiceOverride?.edgeVoice ?? agentId}|${voiceOverride?.rate ?? ''}|${voiceOverride?.gender ?? ''}`
  const key = `${voiceKey}|${text}`
  const cached = ttsCache.get(key)
  if (cached) return cached

  let result: CachedAudio
  try {
    result = await synthesizeEdgeNeural(agentId, text, voiceOverride)
  } catch (err) {
    console.warn(`[TTS] Edge-TTS failed for ${agentId}, falling back to Windows SAPI:`, (err as Error).message)
    result = await synthesizeWindowsWav(agentId, text, voiceOverride)
  }

  if (ttsCache.size > 160) {
    const firstKey = ttsCache.keys().next().value
    if (firstKey) ttsCache.delete(firstKey)
  }
  ttsCache.set(key, result)
  return result
}

function readJsonBody(req: IncomingMessage): Promise<TtsBody> {
  return new Promise((resolve, reject) => {
    const parts: Buffer[] = []
    req.on('data', (chunk: Buffer) => parts.push(chunk))
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(parts).toString('utf8') || '{}') as TtsBody)
      } catch (e) {
        reject(e)
      }
    })
    req.on('error', reject)
  })
}

function freeNeuralTtsPlugin(): Plugin {
  const handler = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (req.url !== '/api/tts' || req.method !== 'POST') {
      next()
      return
    }
    try {
      const body = await readJsonBody(req)
      const text = String(body.text ?? '').trim().slice(0, 260)
      if (!text) {
        res.statusCode = 400
        res.end('Empty text')
        return
      }
      const audio = await synthesizeBest(String(body.agentId ?? 'Claude'), text, body.voice)
      res.statusCode = 200
      res.setHeader('Content-Type', audio.contentType)
      res.setHeader('X-TTS-Engine', audio.engine)
      res.setHeader('X-TTS-Voice', audio.voice)
      res.setHeader('Cache-Control', 'no-store')
      res.end(audio.buffer)
    } catch (err) {
      res.statusCode = 500
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }))
    }
  }

  return {
    name: 'free-neural-tts',
    configureServer(server) {
      server.middlewares.use(handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler)
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), freeNeuralTtsPlugin()],
  server: {
    port: 5173,
  },
})
