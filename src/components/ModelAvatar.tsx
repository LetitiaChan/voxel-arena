import { AgentAvatarConfig } from '../engine/types'

interface ModelAvatarProps {
  agentId: string
  avatar?: AgentAvatarConfig
  color?: string
  className?: string
}

export const AGENT_BADGE_COLORS: Record<string, string> = {
  Gemini: '#63b8f6',
  GPT: '#5ce08b',
  Claude: '#f8b551',
  DeepSeek: '#c49bff',
  Qwen: '#98a6ff',
  Kimi: '#5eead4',
  Doubao: '#ff96c5',
  MiniMax: '#ff8da1',
  Grok: '#cbd5e1',
  Llama: '#ff8a8a',
}

export function getAgentBadgeColor(agentId: string, fallback = '#e5e7eb', badgeColor?: string): string {
  return badgeColor ?? AGENT_BADGE_COLORS[agentId] ?? fallback
}

function inferPreset(agentId: string): string {
  const lower = agentId.toLowerCase()
  if (lower.includes('gemini')) return 'gemini'
  if (lower.includes('gpt')) return 'gpt'
  if (lower.includes('claude')) return 'claude'
  if (lower.includes('deepseek')) return 'deepseek'
  if (lower.includes('qwen')) return 'qwen'
  if (lower.includes('kimi')) return 'kimi'
  if (lower.includes('doubao') || agentId.includes('豆包')) return 'doubao'
  if (lower.includes('minimax')) return 'minimax'
  if (lower.includes('grok')) return 'grok'
  if (lower.includes('llama')) return 'llama'
  return ''
}

function PresetSvg({ preset, label, color, className }: { preset: string; label: string; color: string; className: string }) {
  if (preset === 'gemini') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-label={label}>
        <defs>
          <linearGradient id="gemini-star-grad" x1="8%" y1="12%" x2="92%" y2="88%">
            <stop offset="0%" stopColor="#4285F4" />
            <stop offset="35%" stopColor="#8B5CF6" />
            <stop offset="68%" stopColor="#EA4335" />
            <stop offset="100%" stopColor="#FBBC05" />
          </linearGradient>
          <radialGradient id="gemini-star-glow" cx="30%" cy="75%" r="65%">
            <stop offset="0%" stopColor="#34A853" stopOpacity="0.85" />
            <stop offset="55%" stopColor="#4285F4" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#EA4335" stopOpacity="0" />
          </radialGradient>
        </defs>
        <path
          d="M32 6 C35 22 42 29 58 32 C42 35 35 42 32 58 C29 42 22 35 6 32 C22 29 29 22 32 6 Z"
          fill="url(#gemini-star-grad)"
        />
        <path
          d="M32 6 C35 22 42 29 58 32 C42 35 35 42 32 58 C29 42 22 35 6 32 C22 29 29 22 32 6 Z"
          fill="url(#gemini-star-glow)"
        />
      </svg>
    )
  }

  if (preset === 'gpt') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-label={label}>
        <g fill="none" stroke="#10a37f" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round">
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <path key={deg} d="M32 12 C40 12 45 18 44 26 L32 33" transform={`rotate(${deg} 32 32)`} />
          ))}
        </g>
        <circle cx="32" cy="32" r="5" fill="#ffffff" stroke="#10a37f" strokeWidth="3.2" />
      </svg>
    )
  }

  if (preset === 'claude') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-label={label}>
        <g stroke="#d97757" strokeWidth="5.2" strokeLinecap="round">
          {[0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((deg, idx) => (
            <line
              key={deg}
              x1="32"
              y1={idx % 2 === 0 ? '9' : '14'}
              x2="32"
              y2="27"
              transform={`rotate(${deg} 32 32)`}
            />
          ))}
        </g>
        <circle cx="32" cy="32" r="5.5" fill="#d97757" />
      </svg>
    )
  }

  if (preset === 'deepseek') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-label={label}>
        <path
          d="M12 36 C12 22 25 14 39 16 C48 17 53 24 53 33 C53 43 44 49 32 49 C22 49 15 45 11 40 C10 38 11 36 12 36 Z"
          fill="#4f46e5"
        />
        <path d="M12 38 C8 34 7 29 10 25 C13 28 15 31 18 32" fill="#6366f1" />
        <path
          d="M27 33 C31 38 40 39 46 35"
          fill="none"
          stroke="#ffffff"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="42" cy="27" r="3" fill="#ffffff" />
      </svg>
    )
  }

  if (preset === 'qwen') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-label={label}>
        <defs>
          <linearGradient id="qwen-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#8b5cf6" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="32" r="22" fill="none" stroke="url(#qwen-grad)" strokeWidth="5.5" />
        <path
          d="M32 14 L36 28 L50 32 L36 36 L32 50 L28 36 L14 32 L28 28 Z"
          fill="url(#qwen-grad)"
        />
        <circle cx="45" cy="45" r="5" fill="#a78bfa" stroke="#ffffff" strokeWidth="2" />
      </svg>
    )
  }

  if (preset === 'kimi') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-label={label}>
        <circle cx="32" cy="32" r="23" fill="#0f172a" />
        <path
          d="M39 16 C28 16 20 23 20 33 C20 43 28 50 39 50 C31 46 28 40 28 33 C28 26 31 20 39 16 Z"
          fill="#2dd4bf"
        />
        <path d="M44 21 L46 26 L51 28 L46 30 L44 35 L42 30 L37 28 L42 26 Z" fill="#fef08a" />
      </svg>
    )
  }

  if (preset === 'doubao') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-label={label}>
        <circle cx="32" cy="34" r="21" fill="#f472b6" stroke="#141414" strokeWidth="3" />
        <circle cx="22" cy="18" r="7" fill="#fbcfe8" stroke="#141414" strokeWidth="2.5" />
        <circle cx="42" cy="18" r="7" fill="#fbcfe8" stroke="#141414" strokeWidth="2.5" />
        <circle cx="25" cy="33" r="3.2" fill="#141414" />
        <circle cx="39" cy="33" r="3.2" fill="#141414" />
        <path d="M26 41 Q32 47 38 41" fill="none" stroke="#141414" strokeWidth="3" strokeLinecap="round" />
      </svg>
    )
  }

  if (preset === 'minimax') {
    // MiniMax 经典珊瑚红-粉橙渐变声波条形徽标
    return (
      <svg viewBox="0 0 64 64" className={className} aria-label={label}>
        <defs>
          <linearGradient id="minimax-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ff3b5c" />
            <stop offset="52%" stopColor="#ff6b35" />
            <stop offset="100%" stopColor="#f43f8e" />
          </linearGradient>
        </defs>
        <rect x="8" y="25" width="7" height="14" rx="3.5" fill="url(#minimax-grad)" />
        <rect x="19" y="15" width="7" height="34" rx="3.5" fill="url(#minimax-grad)" />
        <rect x="30" y="21" width="7" height="22" rx="3.5" fill="url(#minimax-grad)" />
        <rect x="41" y="12" width="7" height="40" rx="3.5" fill="url(#minimax-grad)" />
        <rect x="52" y="23" width="6" height="18" rx="3" fill="url(#minimax-grad)" />
      </svg>
    )
  }

  if (preset === 'grok') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-label={label}>
        <circle cx="32" cy="32" r="21" fill="none" stroke="#141414" strokeWidth="5.5" />
        <line x1="16" y1="48" x2="50" y2="14" stroke="#141414" strokeWidth="6" strokeLinecap="round" />
        <circle cx="32" cy="32" r="5" fill="#141414" />
      </svg>
    )
  }

  if (preset === 'llama') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-label={label}>
        <path
          d="M15 41 C15 27 22 19 32 19 C42 19 49 27 49 41 C49 47 45 50 40 47 C36 44 34 38 32 34 C30 38 28 44 24 47 C19 50 15 47 15 41 Z"
          fill="none"
          stroke="#ef4444"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="25" cy="29" r="2.5" fill="#ef4444" />
        <circle cx="39" cy="29" r="2.5" fill="#ef4444" />
      </svg>
    )
  }

  if (preset === 'robot') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-label={label}>
        <line x1="32" y1="8" x2="32" y2="17" stroke="#141414" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="32" cy="8" r="3.5" fill={color} stroke="#141414" strokeWidth="2" />
        <rect x="13" y="17" width="38" height="34" rx="8" fill={color} stroke="#141414" strokeWidth="3.5" />
        <rect x="21" y="27" width="7" height="7" rx="1.5" fill="#141414" />
        <rect x="36" y="27" width="7" height="7" rx="1.5" fill="#141414" />
        <rect x="24" y="40" width="16" height="4" rx="2" fill="#141414" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 64 64" className={className} aria-label={label}>
      <rect x="10" y="10" width="44" height="44" rx="12" fill={color} stroke="#111111" strokeWidth="3.5" />
      <text
        x="32"
        y="39"
        textAnchor="middle"
        fill="#111111"
        fontSize="21"
        fontWeight="900"
        fontFamily="system-ui, sans-serif"
      >
        {label.slice(0, 2).toUpperCase()}
      </text>
    </svg>
  )
}

export function ModelAvatar({ agentId, avatar, color = '#64748b', className = 'h-10 w-10' }: ModelAvatarProps) {
  if (avatar?.type === 'emoji' && avatar.value.trim()) {
    return (
      <span
        className={`inline-flex items-center justify-center leading-none select-none ${className}`}
        style={{ fontSize: '1.9rem' }}
        aria-label={agentId}
      >
        {avatar.value.trim()}
      </span>
    )
  }

  if (avatar?.type === 'image' && avatar.value.trim()) {
    return (
      <img
        src={avatar.value.trim()}
        alt={agentId}
        className={`rounded-xl object-cover ${className}`}
      />
    )
  }

  const preset = avatar?.type === 'preset' ? avatar.value : inferPreset(agentId)
  return <PresetSvg preset={preset} label={agentId} color={color} className={className} />
}
