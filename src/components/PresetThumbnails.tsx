import React from 'react'
import type { GridPresetId } from '../types'

interface PresetThumbnailProps {
  preset: Exclude<GridPresetId, 'custom'>
  active: boolean
}

export const PresetThumbnail: React.FC<PresetThumbnailProps> = ({ preset, active }) => {
  const stroke = active ? '#d99b43' : 'rgba(243, 241, 237, 0.45)'
  const softStroke = active ? 'rgba(217, 155, 67, 0.45)' : 'rgba(243, 241, 237, 0.22)'

  if (preset === 'thirds') {
    return (
      <svg viewBox="0 0 48 34" className="w-11 h-8 shrink-0" aria-hidden="true">
        <rect x="1" y="1" width="46" height="32" rx="3" fill="#0e1014" stroke={softStroke} strokeWidth="1" />
        <line x1="16.33" y1="1" x2="16.33" y2="33" stroke={stroke} strokeWidth="1.2" />
        <line x1="31.66" y1="1" x2="31.66" y2="33" stroke={stroke} strokeWidth="1.2" />
        <line x1="1" y1="11.66" x2="47" y2="11.66" stroke={stroke} strokeWidth="1.2" />
        <line x1="1" y1="22.33" x2="47" y2="22.33" stroke={stroke} strokeWidth="1.2" />
        <circle cx="16.33" cy="11.66" r="1.8" fill={stroke} />
        <circle cx="31.66" cy="11.66" r="1.8" fill={stroke} />
        <circle cx="16.33" cy="22.33" r="1.8" fill={stroke} />
        <circle cx="31.66" cy="22.33" r="1.8" fill={stroke} />
      </svg>
    )
  }

  if (preset === 'phi') {
    return (
      <svg viewBox="0 0 48 34" className="w-11 h-8 shrink-0" aria-hidden="true">
        <rect x="1" y="1" width="46" height="32" rx="3" fill="#0e1014" stroke={softStroke} strokeWidth="1" />
        <line x1="18.6" y1="1" x2="18.6" y2="33" stroke={stroke} strokeWidth="1.2" />
        <line x1="29.4" y1="1" x2="29.4" y2="33" stroke={stroke} strokeWidth="1.2" />
        <line x1="1" y1="13.2" x2="47" y2="13.2" stroke={stroke} strokeWidth="1.2" />
        <line x1="1" y1="20.8" x2="47" y2="20.8" stroke={stroke} strokeWidth="1.2" />
        <circle cx="18.6" cy="13.2" r="1.6" fill={stroke} />
        <circle cx="29.4" cy="20.8" r="1.6" fill={stroke} />
      </svg>
    )
  }

  if (preset === 'diagonal') {
    return (
      <svg viewBox="0 0 48 34" className="w-11 h-8 shrink-0" aria-hidden="true">
        <rect x="1" y="1" width="46" height="32" rx="3" fill="#0e1014" stroke={softStroke} strokeWidth="1" />
        <polygon points="24,1 47,17 24,33 1,17" fill="none" stroke={softStroke} strokeWidth="0.9" strokeDasharray="2 2" />
        <line x1="1" y1="1" x2="47" y2="33" stroke={stroke} strokeWidth="1.2" />
        <line x1="47" y1="1" x2="1" y2="33" stroke={stroke} strokeWidth="1.2" />
      </svg>
    )
  }

  // Artist grid thumbnail with subtle A/B/1/2 markers
  return (
    <svg viewBox="0 0 48 34" className="w-11 h-8 shrink-0" aria-hidden="true">
      <rect x="1" y="1" width="46" height="32" rx="3" fill="#0e1014" stroke={softStroke} strokeWidth="1" />
      <line x1="12.5" y1="1" x2="12.5" y2="33" stroke={stroke} strokeWidth="1" />
      <line x1="24" y1="1" x2="24" y2="33" stroke={stroke} strokeWidth="1" />
      <line x1="35.5" y1="1" x2="35.5" y2="33" stroke={stroke} strokeWidth="1" />
      <line x1="1" y1="11.66" x2="47" y2="11.66" stroke={stroke} strokeWidth="1" />
      <line x1="1" y1="22.33" x2="47" y2="22.33" stroke={stroke} strokeWidth="1" />
      <text x="6.8" y="8" textAnchor="middle" fill={stroke} fontSize="5.5" fontFamily="JetBrains Mono, monospace" fontWeight="600">
        1
      </text>
      <text x="18.2" y="8" textAnchor="middle" fill={stroke} fontSize="5.5" fontFamily="JetBrains Mono, monospace" fontWeight="600">
        2
      </text>
      <text x="29.8" y="8" textAnchor="middle" fill={stroke} fontSize="5.5" fontFamily="JetBrains Mono, monospace" fontWeight="600">
        3
      </text>
      <text x="6.8" y="18.8" textAnchor="middle" fill={stroke} fontSize="5.5" fontFamily="JetBrains Mono, monospace" fontWeight="600">
        B
      </text>
      <text x="6.8" y="29.4" textAnchor="middle" fill={stroke} fontSize="5.5" fontFamily="JetBrains Mono, monospace" fontWeight="600">
        C
      </text>
    </svg>
  )
}
