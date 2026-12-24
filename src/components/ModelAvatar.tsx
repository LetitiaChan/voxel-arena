import React from 'react'

interface ModelAvatarProps {
  agentId: string
  color?: string
  className?: string
}

export const AGENT_BADGE_COLORS: Record<string, string> = {
  Gemini: '#63b8f6',
  GPT: '#5ce08b',
  Claude: '#f8b551',
  DeepSeek: '#c49bff',
}

export function getAgentBadgeColor(agentId: string, fallback = '#e5e7eb'): string {
  return AGENT_BADGE_COLORS[agentId] ?? fallback
}

export function ModelAvatar({ agentId, color = '#64748b', className = 'h-10 w-10' }: ModelAvatarProps) {
  if (agentId === 'Gemini') {
    // 参考图同款四色渐变四芒星
    return (
      <svg viewBox="0 0 64 64" className={className} aria-label="Gemini">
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

  if (agentId === 'GPT') {
    // OpenAI 六瓣花结风格图标
    return (
      <svg viewBox="0 0 64 64" className={className} aria-label="GPT">
        <g fill="none" stroke="#10a37f" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round">
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <path
              key={deg}
              d="M32 12 C40 12 45 18 44 26 L32 33"
              transform={`rotate(${deg} 32 32)`}
            />
          ))}
        </g>
        <circle cx="32" cy="32" r="5" fill="#ffffff" stroke="#10a37f" strokeWidth="3.2" />
      </svg>
    )
  }

  if (agentId === 'Claude') {
    // Claude 暖橙星芒图标
    return (
      <svg viewBox="0 0 64 64" className={className} aria-label="Claude">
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

  if (agentId === 'DeepSeek') {
    // DeepSeek 靛蓝鲸鱼风格图标
    return (
      <svg viewBox="0 0 64 64" className={className} aria-label="DeepSeek">
        <path
          d="M12 36 C12 22 25 14 39 16 C48 17 53 24 53 33 C53 43 44 49 32 49 C22 49 15 45 11 40 C10 38 11 36 12 36 Z"
          fill="#4f46e5"
        />
        <path
          d="M12 38 C8 34 7 29 10 25 C13 28 15 31 18 32"
          fill="#6366f1"
        />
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

  // 系统旁白 / 其他角色默认徽标
  return (
    <svg viewBox="0 0 64 64" className={className} aria-label={agentId}>
      <rect x="10" y="10" width="44" height="44" rx="12" fill={color} stroke="#111111" strokeWidth="3.5" />
      <text
        x="32"
        y="39"
        textAnchor="middle"
        fill="#111111"
        fontSize="22"
        fontWeight="900"
        fontFamily="system-ui, sans-serif"
      >
        {agentId.slice(0, 2).toUpperCase()}
      </text>
    </svg>
  )
}
