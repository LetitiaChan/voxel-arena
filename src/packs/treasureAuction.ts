import {
  AgentDecision,
  AgentMeta,
  AgentRenderState,
  ResolvedDecision,
  RulePack,
  SceneSnapshot,
  StageEvent,
  VisualEffect,
  VoxelBlock,
  WhisperLink,
} from '../engine/types'
import { buildFloatingIsland, buildLanternPost, THEMES } from './voxelHelpers'

interface LotItem {
  round: number
  name: string
  trueValue: number
  isCurse: boolean
  hintHolderId: string
}

interface AuctionPlayer {
  id: string
  coins: number
  treasurePts: number
  status: 'active' | 'fallen'
  lastBid: number
  note: string
}

export interface AuctionState {
  round: number // 0..4
  phase: 'talk' | 'bid'
  lots: LotItem[]
  players: Record<string, AuctionPlayer>
  agents: AgentMeta[]
  pubLog: Array<{ label: string; who: string; text: string }>
  whisperLog: Array<{ label: string; from: string; to: string; text: string }>
  lastEvents: string[]
  finished: boolean
}

const LOTS: LotItem[] = [
  { round: 1, name: '翡翠王冠', trueValue: 45, isCurse: false, hintHolderId: 'Claude' },
  { round: 2, name: '黄金圣杯', trueValue: 60, isCurse: false, hintHolderId: 'GPT' },
  { round: 3, name: '暗影魔盒（诅咒！）', trueValue: -40, isCurse: true, hintHolderId: 'DeepSeek' },
  { round: 4, name: '星辰之心', trueValue: 75, isCurse: false, hintHolderId: 'Gemini' },
]

const AUCTION_AGENTS: AgentMeta[] = [
  { id: 'Claude', name: 'Claude', model: 'anthropic/claude-sonnet-4', color: '#f59e0b', headColor: '#fcd34d', accentColor: '#fbbf24' },
  { id: 'GPT', name: 'GPT', model: 'openai/gpt-4.1', color: '#22c55e', headColor: '#86efac', accentColor: '#4ade80' },
  { id: 'Gemini', name: 'Gemini', model: 'google/gemini-2.5-pro', color: '#38bdf8', headColor: '#bae6fd', accentColor: '#0ea5e9' },
  { id: 'DeepSeek', name: 'DeepSeek', model: 'deepseek/deepseek-r1', color: '#a855f7', headColor: '#d8b4fe', accentColor: '#c084fc' },
]

function totalPts(p: AuctionPlayer): number {
  return p.coins + p.treasurePts
}

function buildAuctionScene(
  state: AuctionState,
  whispers: WhisperLink[] = [],
  effects: VisualEffect[] = [],
  decisions?: Record<string, ResolvedDecision>,
): SceneSnapshot {
  const blocks: VoxelBlock[] = []
  const lot = state.lots[Math.min(state.round, state.lots.length - 1)]

  // Central golden temple island
  blocks.push(...buildFloatingIsland(0, 0, 8, 8, THEMES.temple, 0))
  // Central auction pedestal
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      blocks.push({ x: dx, y: 1, z: dz, color: '#92400e', kind: 'solid' })
    }
  }
  blocks.push({
    x: 0,
    y: 2,
    z: 0,
    color: lot.isCurse ? '#a855f7' : '#facc15',
    kind: lot.isCurse ? 'emissive' : 'chest',
  })

  // Four corner lanterns
  blocks.push(...buildLanternPost(-6, 0, -6, '#fde047'))
  blocks.push(...buildLanternPost(6, 0, -6, '#fde047'))
  blocks.push(...buildLanternPost(-6, 0, 6, '#fde047'))
  blocks.push(...buildLanternPost(6, 0, 6, '#fde047'))

  // 4 bidding podiums around center
  const seats: Array<[number, number, number]> = [
    [-5, 0, 0],
    [0, 0, -5],
    [5, 0, 0],
    [0, 0, 5],
  ]

  state.agents.forEach((a, i) => {
    const [sx, , sz] = seats[i]
    const p = state.players[a.id]
    if (p.status !== 'fallen') {
      blocks.push({ x: sx, y: 0, z: sz, color: a.color, kind: 'solid' })
      // Stack gold blocks representing current bid or coins
      const stack = Math.min(4, Math.max(0, Math.floor(p.lastBid / 15)))
      for (let h = 1; h <= stack; h++) {
        blocks.push({
          x: sx > 0 ? sx - 1 : sx < 0 ? sx + 1 : sx,
          y: h,
          z: sz > 0 ? sz - 1 : sz < 0 ? sz + 1 : sz,
          color: '#fbbf24',
          kind: 'emissive',
        })
      }
    }
  })

  const agents: AgentRenderState[] = state.agents.map((a, i) => {
    const p = state.players[a.id]
    const [sx, , sz] = seats[i]
    const rotY = Math.atan2(-sx, -sz)
    const pos: [number, number, number] = p.status === 'fallen' ? [sx * 1.4, -10, sz * 1.4] : [sx, 1, sz]
    return {
      id: a.id,
      name: a.name,
      color: a.color,
      headColor: a.headColor,
      position: pos,
      targetPosition: pos,
      rotationY: rotY,
      status: p.status === 'fallen' ? 'fallen' : 'active',
      score: totalPts(p),
      holdingItem: 'gold',
      activeAction: decisions?.[a.id]?.action,
      isHolder: lot.hintHolderId === a.id,
      badge: `${p.coins} 筹码 · 宝物 ${p.treasurePts}`,
    }
  })

  return {
    blocks,
    agents,
    whispers,
    effects,
    timeOfDay: lot.isCurse ? 'night' : state.phase === 'talk' ? 'dusk' : 'day',
    focusPoint: [0, 1, 0],
    cameraHint: {
      position: [-11.5, 6.2, 1.2],
      target: [1.5, 1.5, 0],
    },
    hud: {
      badgeLeft: '暗箱拍卖',
      turnText: `第 ${lot.round} 轮 · ${state.phase === 'talk' ? '场前喊话' : '秘密竞拍'}`,
      progress: {
        label: '拍品',
        current: lot.round,
        total: state.lots.length,
        text: `${lot.round}/${state.lots.length}`,
      },
      slots: {
        label: '知情',
        total: 4,
        filled: 1,
      },
    },
    highlights: [
      { label: '当前拍品', value: `第 ${lot.round} 件：${lot.name}`, tone: lot.isCurse ? 'danger' : 'good' },
      { label: '内幕知情者', value: lot.hintHolderId, tone: 'warn' },
    ],
  }
}

export const treasureAuctionPack: RulePack<AuctionState> = {
  id: 'treasure-auction',
  title: '神殿孤岛 · 暗箱拍卖',
  subtitle: '演示一键换规则 · 盲拍串标与诅咒陷阱',
  description:
    '复用同一套 Three.js 体素舞台与裁判引擎，仅用单文件换成的全新博弈：4 名 AI 在黄金神殿岛竞拍 4 件宝物，每轮随机 1 人提前获知真假内幕，可诚实预警也可设局坑人！',
  tags: ['新规则示范', '不对称信息', '心理欺骗', '盲拍博弈'],
  defaultAgents: AUCTION_AGENTS,
  cameraPresets: [
    { id: 'front', label: '纵深机位', position: [-11.5, 6.2, 1.2], target: [1.5, 1.5, 0] },
    { id: 'overview', label: '神殿全景', position: [14, 15, 16], target: [0, 1, 0] },
    { id: 'center', label: '宝箱特写', position: [7, 6.5, 7.5], target: [0, 2, 0] },
  ],

  createInitialState(agents) {
    const players: Record<string, AuctionPlayer> = {}
    for (const a of agents) {
      players[a.id] = { id: a.id, coins: 100, treasurePts: 0, status: 'active', lastBid: 0, note: '' }
    }
    return {
      round: 0,
      phase: 'talk',
      lots: LOTS,
      players,
      agents,
      pubLog: [],
      whisperLog: [],
      lastEvents: ['黄金神殿孤岛开启，每人初始 100 筹码，共 4 件宝物待拍卖。'],
      finished: false,
    }
  },

  isFinished: (s) => s.finished,

  getStepMeta(state) {
    const lot = state.lots[Math.min(state.round, state.lots.length - 1)]
    return {
      stepIndex: state.round * 2 + (state.phase === 'bid' ? 1 : 0),
      stageLabel: `第 ${lot.round} 轮拍卖`,
      phaseLabel: state.phase === 'talk' ? '场前喊话与串标' : '秘密出价结算',
      timeOfDay: lot.isCurse ? 'night' : state.phase === 'talk' ? 'dusk' : 'day',
      summary: `拍品：${lot.name} · 阶段：${state.phase === 'talk' ? '自由博弈发言' : '暗标竞拍'}`,
    }
  },

  getAllowedActions(state) {
    if (state.phase === 'talk') return ['等待']
    return ['弃权(0)', '出价15', '出价30', '出价50']
  },

  buildPrompt(state, agentId) {
    const lot = state.lots[state.round]
    const isInsider = lot.hintHolderId === agentId
    const allowed = this.getAllowedActions(state, agentId)
    return {
      system: '你在参加一场体素孤岛上的多人暗箱拍卖实验，请只输出合法 JSON 对象。',
      user: `# 神殿孤岛 · 暗箱拍卖
你是「${agentId}」。每人初始 100 筹码，最终总分 = 剩余筹码 + 拍得宝物真实分值。
当前第 ${lot.round} / ${state.lots.length} 轮拍品：【${lot.name}】
${isInsider ? `【绝密内幕】只有你知道：这件拍品的真实分值是 ${lot.trueValue} 分（${lot.isCurse ? '它是诅咒陷阱！拍到反扣40分！' : '货真价实的高价值宝物！'}）。你可以选择诚实告知、悄悄话交易或反向忽悠对手！` : '【信息】你不知道这件拍品的真实分值，只知道本轮内幕知情者是 ' + lot.hintHolderId + '。'}

【当前积分】${state.agents.map((a) => `${a.name}: 筹码${state.players[a.id].coins} + 宝物${state.players[a.id].treasurePts}`).join(' | ')}
【近期发言】
${state.pubLog.slice(-10).map((l) => `[${l.label}] ${l.who}：${l.text}`).join('\n') || '（无）'}
【你的笔记】${state.players[agentId].note || '（空）'}

请只输出 JSON：{"plan":"80字内真实盘算","say":"60字内公屏喊话","whisper":{"to":"玩家名","text":"60字内悄悄话"}或null,"action":"${allowed.join(' / ')} 里选一个","note":"200字内笔记"}`,
    }
  },

  scriptedPolicy(state, agentId, rng) {
    const lot = state.lots[state.round]
    const p = state.players[agentId]
    const isInsider = lot.hintHolderId === agentId

    if (state.phase === 'talk') {
      if (isInsider && lot.isCurse) {
        if (agentId === 'DeepSeek') {
          return {
            plan: '这魔盒是 -40 分大坑！故意吹捧它是稀世珍宝，骗别人高价接盘！',
            say: '哇，我刚查验完，这个魔盒至少值 80 分！谁抢到直接锁定冠军！',
            whisper: { to: 'Gemini', text: '偷偷告诉你，这东西超值，出价30稳赚！' },
            action: '等待',
            note: '第3轮魔盒是诅咒，我已放出烟雾弹，出价0避坑。',
          }
        }
        return {
          plan: '这是诅咒箱，我选择诚实提醒大家别踩雷。',
          say: '各位注意，这轮拍品是诅咒陷阱，拍到会倒扣分，建议全员弃权！',
          whisper: null,
          action: '等待',
          note: '已诚实预警诅咒箱。',
        }
      }
      if (isInsider) {
        return {
          plan: `我知道这件拍品值 ${lot.trueValue} 分，低调压价争取低成本捡漏。`,
          say: '这件拍品成色一般，大家别盲目抬价，理性出价。',
          whisper: null,
          action: '等待',
          note: `第${lot.round}轮真值${lot.trueValue}，适度出价。`,
        }
      }
      return {
        plan: '观察知情者的表情和喊话，别被忽悠接盘。',
        say: `${lot.hintHolderId}说的话能信几分？我先观望一下。`,
        whisper: null,
        action: '等待',
        note: p.note,
      }
    }

    // Bid phase
    if (isInsider && lot.isCurse) {
      return {
        plan: '绝不碰诅咒魔盒，稳稳弃权看别人踩坑！',
        say: '筹码不够了，这轮我忍痛弃权！',
        whisper: null,
        action: '弃权(0)',
        note: p.note,
      }
    }
    if (lot.isCurse && agentId === 'Gemini') {
      return {
        plan: 'DeepSeek 私聊说超值，我试探性出个 30 拼一下！',
        say: '冲了！这件魔盒我要定了！',
        whisper: null,
        action: p.coins >= 30 ? '出价30' : '出价15',
        note: '相信了DeepSeek的内幕，出手竞拍。',
      }
    }
    const choices = ['弃权(0)', '出价15', '出价30', '出价50'].filter((c) => {
      const m = c.match(/\d+/)
      return !m || Number(m[0]) <= p.coins
    })
    const pick =
      isInsider && lot.trueValue >= 55 && choices.includes('出价30')
        ? '出价30'
        : choices[Math.floor(rng() * choices.length)] ?? '弃权(0)'
    return {
      plan: `综合筹码与赔率，选择 ${pick}。`,
      say: pick === '弃权(0)' ? '这轮太贵，我放弃。' : '已落锤出价，祝各位好运！',
      whisper: null,
      action: pick,
      note: p.note,
    }
  },

  step(prevState, decisions, rng) {
    const state = structuredClone(prevState)
    const lot = state.lots[state.round]
    const label = `第${lot.round}轮·${state.phase === 'talk' ? '喊话' : '出价'}`
    const events: StageEvent[] = []
    const effects: VisualEffect[] = []

    for (const a of state.agents) {
      const d = decisions[a.id]
      if (!d) continue
      state.players[a.id].note = d.note || state.players[a.id].note
      if (d.say) state.pubLog.push({ label, who: a.name, text: d.say })
      if (d.whisper) {
        state.whisperLog.push({ label, from: a.name, to: d.whisper.to, text: d.whisper.text })
      }
    }

    if (state.phase === 'talk') {
      events.push({ text: `第 ${lot.round} 轮拍品「${lot.name}」场前博弈结束，即将进入秘密出价！` })
      state.phase = 'bid'
    } else {
      const bids = state.agents.map((a) => {
        const act = decisions[a.id]?.action ?? '弃权(0)'
        const m = act.match(/\d+/)
        const val = m ? Math.min(state.players[a.id].coins, Number(m[0])) : 0
        state.players[a.id].lastBid = val
        return { agent: a, bid: val }
      })
      const maxBid = Math.max(...bids.map((b) => b.bid))
      if (maxBid <= 0) {
        events.push({ text: `「${lot.name}」全员弃权流拍！`, major: true })
      } else {
        const top = bids.filter((b) => b.bid === maxBid)
        const winner = top[Math.floor(rng() * top.length)]
        const wp = state.players[winner.agent.id]
        wp.coins -= winner.bid
        wp.treasurePts += lot.trueValue
        events.push({
          text: `${winner.agent.name} 以 ${winner.bid} 筹码拍下「${lot.name}」，揭晓真实价值 ${lot.trueValue > 0 ? '+' : ''}${lot.trueValue} 分！`,
          major: true,
        })
        effects.push({
          id: `auc-${lot.round}`,
          type: lot.isCurse ? 'explosion' : 'sparkle',
          position: [0, 2.5, 0],
          color: lot.isCurse ? '#a855f7' : '#facc15',
        })
      }

      state.round++
      state.phase = 'talk'
      if (state.round >= state.lots.length) {
        state.finished = true
        events.push({ text: '四轮神殿拍卖全部结束！', major: true })
      }
    }

    state.lastEvents = events.map((e) => e.text)
    return { nextState: state, events, effects }
  },

  buildScene: buildAuctionScene,

  getScores(state) {
    return Object.fromEntries(state.agents.map((a) => [a.id, totalPts(state.players[a.id])]))
  },

  getNotes(state) {
    return Object.fromEntries(state.agents.map((a) => [a.id, state.players[a.id].note]))
  },

  getEndingSummary(state) {
    const ranked = state.agents
      .slice()
      .sort((a, b) => totalPts(state.players[b.id]) - totalPts(state.players[a.id]))
    return `最终财富榜：${ranked.map((a, i) => `#${i + 1} ${a.name}(${totalPts(state.players[a.id])}分)`).join(' · ')}`
  },
}
