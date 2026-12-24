import fs from 'node:fs'
import path from 'node:path'
import { DEFAULT_LLM_CONFIG, LLMRuntimeConfig } from '../src/engine/llm'
import { runMatch } from '../src/engine/runner'
import { getRulePack, RULE_PACKS } from '../src/packs'

function getArg(flag: string, fallback = ''): string {
  const idx = process.argv.indexOf(`--${flag}`)
  if (idx < 0 || idx + 1 >= process.argv.length) return fallback
  return process.argv[idx + 1]
}

async function main() {
  const packId = getArg('pack', RULE_PACKS[0].id)
  const seed = Number(getArg('seed', String(Date.now() % 100000)))
  const apiKey = process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY || ''
  const baseUrl = process.env.LLM_BASE_URL || DEFAULT_LLM_CONFIG.baseUrl
  const mode = getArg('mode', apiKey ? 'openai-compatible' : 'mock') as LLMRuntimeConfig['mode']

  const pack = getRulePack(packId)
  console.log(`\n[Voxel Arena CLI] 规则包：${pack.title} (${pack.id}) | 模式：${mode} | seed=${seed}\n`)

  const session = await runMatch(pack, {
    seed,
    llmConfig: {
      ...DEFAULT_LLM_CONFIG,
      mode,
      baseUrl,
      apiKey,
    },
    onFrame: (frame) => {
      console.log(`── 第 ${frame.stepIndex} 幕 · ${frame.stageLabel} / ${frame.phaseLabel}`)
      for (const [id, dec] of Object.entries(frame.decisions)) {
        console.log(
          `   ${id} [${dec.action}] 说：${dec.say || '（沉默）'}${dec.whisper ? ` | 悄悄话→${dec.whisper.to}：${dec.whisper.text}` : ''}`,
        )
        if (dec.plan) console.log(`      ↳ 内心：${dec.plan}`)
      }
      for (const ev of frame.events) {
        console.log(`   · ${ev.text}`)
      }
    },
  })

  const outDir = path.resolve(process.cwd(), 'runs')
  fs.mkdirSync(outDir, { recursive: true })
  const outFile = path.join(outDir, `${session.id}.json`)
  fs.writeFileSync(outFile, JSON.stringify(session, null, 2), 'utf-8')

  console.log(`\n${session.endingSummary}`)
  console.log(`已保存完整剧本：${outFile}`)
  console.log('打开网页点击右上角「导入剧本 JSON」即可在 3D 舞台中直接观看演出。\n')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
