import React from 'react'

interface SliderControlProps {
  id: string
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  defaultValue?: number
  disabled?: boolean
  showNumberInput?: boolean
  onChange: (value: number) => void
}

export const SliderControl: React.FC<SliderControlProps> = ({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  defaultValue,
  disabled = false,
  showNumberInput = false,
  onChange,
}) => {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0

  const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = Number(e.target.value)
    if (Number.isNaN(raw)) return
    const clamped = Math.max(min, Math.min(max, raw))
    onChange(clamped)
  }

  return (
    <div className={`space-y-1.5 ${disabled ? 'opacity-45 pointer-events-none' : ''}`}>
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          onDoubleClick={() => {
            if (defaultValue !== undefined && !disabled) onChange(defaultValue)
          }}
          title={defaultValue !== undefined ? 'Double-click label to reset' : undefined}
          className="text-xs font-medium text-[#d0d3da] select-none cursor-default"
        >
          {label}
        </label>

        {showNumberInput ? (
          <div className="flex items-center gap-1 rounded-md bg-[#1b1e24] border border-white/[0.08] px-1.5 py-0.5 focus-within:border-[#d99b43]/70 transition-colors">
            <input
              type="number"
              aria-label={`${label} numeric input`}
              value={value}
              min={min}
              max={max}
              step={step}
              disabled={disabled}
              onChange={handleNumberChange}
              className="no-spin w-9 bg-transparent text-right font-mono text-xs text-[#f3f1ed] focus:outline-none tabular-nums"
            />
            {unit && (
              <span className="font-mono text-[10px] text-[#808694]">{unit}</span>
            )}
          </div>
        ) : (
          <span className="font-mono text-[11px] text-[#9aa0ad] tabular-nums">
            {value}
            {unit}
          </span>
        )}
      </div>

      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ '--slider-pct': `${pct}%` } as React.CSSProperties}
        className="studio-slider"
      />
    </div>
  )
}
