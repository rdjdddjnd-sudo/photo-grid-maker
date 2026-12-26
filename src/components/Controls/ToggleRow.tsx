import React from 'react'

interface ToggleRowProps {
  id: string
  label: string
  description?: string
  checked: boolean
  disabled?: boolean
  icon?: React.ReactNode
  onChange: (checked: boolean) => void
}

export const ToggleRow: React.FC<ToggleRowProps> = ({
  id,
  label,
  description,
  checked,
  disabled = false,
  icon,
  onChange,
}) => {
  return (
    <div
      className={`flex items-center justify-between gap-3 py-1 ${
        disabled ? 'opacity-45 pointer-events-none' : ''
      }`}
    >
      <label
        htmlFor={id}
        className="flex items-start gap-2.5 min-w-0 cursor-pointer select-none flex-1"
      >
        {icon && (
          <span className={`mt-0.5 shrink-0 ${checked ? 'text-[#d99b43]' : 'text-[#7c8290]'}`}>
            {icon}
          </span>
        )}
        <span className="min-w-0">
          <span className="block text-xs font-medium text-[#e4e6eb] leading-snug">
            {label}
          </span>
          {description && (
            <span className="block text-[11px] text-[#7c8290] leading-tight mt-0.5">
              {description}
            </span>
          )}
        </span>
      </label>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d99b43]/60 ${
          checked
            ? 'bg-[#d99b43] border-[#d99b43]'
            : 'bg-[#22252d] border-white/[0.12] hover:border-white/[0.22]'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform duration-150 shadow-sm ${
            checked ? 'translate-x-[18px] bg-[#0c0d0f]' : 'translate-x-[2px] bg-[#cfd3dc]'
          }`}
        />
      </button>
    </div>
  )
}
