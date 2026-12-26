import React from 'react'
import {
  Archive,
  Contrast,
  Crosshair,
  Download,
  Frame,
  Link2,
  Loader2,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Tag,
  Unlink2,
} from 'lucide-react'
import {
  COLOR_SWATCHES,
  STUDIO_PRESETS,
  type AdjustmentConfig,
  type ExportConfig,
  type GridConfig,
  type GridPresetId,
  type ImageAsset,
  type MobileTab,
} from '../types'
import { computeGridGeometry } from '../utils/gridMath'
import type { SplitProgress } from '../utils/imageExport'
import { SliderControl } from './Controls/SliderControl'
import { ToggleRow } from './Controls/ToggleRow'
import { PresetThumbnail } from './PresetThumbnails'

interface ControlPanelProps {
  asset: ImageAsset | null
  gridConfig: GridConfig
  adjustments: AdjustmentConfig
  exportConfig: ExportConfig
  isExporting: boolean
  splitProgress: SplitProgress | null
  activeMobileTab: MobileTab
  mode: 'desktop' | 'mobile'
  onSelectPreset: (preset: Exclude<GridPresetId, 'custom'>) => void
  onUpdateGrid: (patch: Partial<GridConfig>) => void
  onChangeRows: (rows: number) => void
  onChangeCols: (cols: number) => void
  onToggleSquareLock: (locked: boolean) => void
  onUpdateAdjustments: (patch: Partial<AdjustmentConfig>) => void
  onResetAdjustments: () => void
  onUpdateExport: (patch: Partial<ExportConfig>) => void
  onExportFull: () => void
  onSplitZip: () => void
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  asset,
  gridConfig,
  adjustments,
  exportConfig,
  isExporting,
  splitProgress,
  activeMobileTab,
  mode,
  onSelectPreset,
  onUpdateGrid,
  onChangeRows,
  onChangeCols,
  onToggleSquareLock,
  onUpdateAdjustments,
  onResetAdjustments,
  onUpdateExport,
  onExportFull,
  onSplitZip,
}) => {
  const showSection = (tab: MobileTab) => mode === 'desktop' || activeMobileTab === tab

  const geometry = React.useMemo(() => {
    const w = asset?.width ?? 1200
    const h = asset?.height ?? 900
    return computeGridGeometry(gridConfig, w, h)
  }, [asset, gridConfig])

  const totalTiles = geometry.rowCount * geometry.colCount
  const adjustmentsDirty =
    adjustments.grayscale || adjustments.brightness !== 100 || adjustments.contrast !== 100

  const sectionClass =
    mode === 'desktop' ? 'px-4 py-4 border-b border-white/[0.07] last:border-b-0' : 'px-4 py-3.5'

  return (
    <div className={mode === 'desktop' ? 'divide-y-0' : ''}>
      {/* 1. QUICK PRESETS */}
      {showSection('presets') && (
        <section className={sectionClass} aria-labelledby="section-presets">
          {mode === 'desktop' && (
            <div className="flex items-center justify-between mb-3">
              <h2
                id="section-presets"
                className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#8c92a0]"
              >
                Quick Presets
              </h2>
              {gridConfig.preset === 'custom' && (
                <span className="font-mono text-[10px] text-[#d99b43]">Custom</span>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            {STUDIO_PRESETS.map((preset) => {
              const active = gridConfig.preset === preset.id
              return (
                <button
                  key={preset.id}
                  id={`preset-${preset.id}-btn`}
                  type="button"
                  onClick={() => onSelectPreset(preset.id)}
                  title={preset.description}
                  className={`group flex flex-col items-start gap-2 rounded-lg p-2.5 border text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-[#d99b43]/12 border-[#d99b43]/55 shadow-sm'
                      : 'bg-[#191c22] hover:bg-[#1f232b] border-white/[0.07] hover:border-white/[0.15]'
                  }`}
                >
                  <div className="w-full flex items-center justify-between gap-1">
                    <PresetThumbnail preset={preset.id} active={active} />
                    <span
                      className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                        active
                          ? 'bg-[#d99b43]/20 text-[#e4ab59]'
                          : 'bg-white/[0.05] text-[#8c92a0]'
                      }`}
                    >
                      {preset.shortLabel}
                    </span>
                  </div>
                  <span
                    className={`text-xs font-medium leading-tight ${
                      active ? 'text-[#f3f1ed]' : 'text-[#d0d3da]'
                    }`}
                  >
                    {preset.name}
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {/* 2. GRID GEOMETRY */}
      {showSection('grid') && (
        <section className={sectionClass} aria-labelledby="section-grid">
          {mode === 'desktop' && (
            <div className="flex items-center justify-between mb-3">
              <h2
                id="section-grid"
                className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#8c92a0]"
              >
                Grid Geometry
              </h2>
              <span className="font-mono text-[11px] text-[#b4b9c4] tabular-nums">
                {gridConfig.preset === 'phi'
                  ? 'Phi 3×3'
                  : `${geometry.rowCount}×${geometry.colCount}`}
              </span>
            </div>
          )}

          <div className="space-y-3.5">
            {gridConfig.preset === 'phi' && (
              <p className="text-[11px] text-[#b4b9c4] bg-[#191c22] border border-white/[0.07] rounded-md px-2.5 py-2 leading-relaxed">
                Using true Golden Ratio (<span className="font-mono text-[#e4ab59]">38.2% / 61.8%</span>) lines. Adjust rows or columns below to switch to custom spacing.
              </p>
            )}

            <SliderControl
              id="rows-slider"
              label="Rows"
              value={gridConfig.rows}
              min={1}
              max={20}
              defaultValue={3}
              showNumberInput
              onChange={onChangeRows}
            />

            <SliderControl
              id="cols-slider"
              label="Columns"
              value={gridConfig.cols}
              min={1}
              max={20}
              defaultValue={3}
              showNumberInput
              onChange={onChangeCols}
            />

            {/* Lock Square Cells Toggle */}
            <div className="pt-1 border-t border-white/[0.06] space-y-1.5">
              <ToggleRow
                id="lock-square-toggle"
                label="Lock square cells"
                description={
                  gridConfig.lockSquareCells && asset
                    ? `True 1:1 cells (${Math.round(geometry.squareCellSize ?? 0)} px each)${
                        geometry.hasPartialEdge ? ' · partial bottom edge' : ''
                      }`
                    : 'Match row spacing to column width'
                }
                checked={gridConfig.lockSquareCells}
                icon={
                  gridConfig.lockSquareCells ? (
                    <Link2 className="w-3.5 h-3.5" />
                  ) : (
                    <Unlink2 className="w-3.5 h-3.5" />
                  )
                }
                onChange={onToggleSquareLock}
              />

              <ToggleRow
                id="show-labels-toggle"
                label="Row & column labels"
                description="Artist grid coordinates (A, B, C… & 1, 2, 3…)"
                checked={gridConfig.showLabels}
                icon={<Tag className="w-3.5 h-3.5" />}
                onChange={(showLabels) => onUpdateGrid({ showLabels })}
              />

              <ToggleRow
                id="show-crosshairs-toggle"
                label="Cell center crosshairs"
                description="Subtle + reference marks inside each cell"
                checked={gridConfig.showCrosshairs}
                icon={<Crosshair className="w-3.5 h-3.5" />}
                onChange={(showCrosshairs) => onUpdateGrid({ showCrosshairs })}
              />

              <ToggleRow
                id="show-diagonals-toggle"
                label="Diagonal guides"
                description="Corner-to-corner armature lines"
                checked={gridConfig.showDiagonals}
                icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
                onChange={(showDiagonals) =>
                  onUpdateGrid({
                    showDiagonals,
                    showHarmonicDiagonals: showDiagonals ? gridConfig.showHarmonicDiagonals : false,
                  })
                }
              />

              <ToggleRow
                id="show-border-toggle"
                label="Outer frame border"
                checked={gridConfig.showOuterBorder}
                icon={<Frame className="w-3.5 h-3.5" />}
                onChange={(showOuterBorder) => onUpdateGrid({ showOuterBorder })}
              />
            </div>
          </div>
        </section>
      )}

      {/* 3. LINE STYLE */}
      {showSection('style') && (
        <section className={sectionClass} aria-labelledby="section-style">
          {mode === 'desktop' && (
            <h2
              id="section-style"
              className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#8c92a0] mb-3"
            >
              Line Style
            </h2>
          )}

          <div className="space-y-3.5">
            {/* Color Picker & Quick Swatches */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="line-color-input" className="text-xs font-medium text-[#d0d3da]">
                  Color
                </label>
                <span className="font-mono text-[11px] text-[#9aa0ad] uppercase">
                  {gridConfig.color}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="line-color-input"
                  type="color"
                  value={gridConfig.color}
                  onChange={(e) => onUpdateGrid({ color: e.target.value })}
                  className="studio-color-input w-8 h-7 shrink-0 rounded-md"
                  title="Pick custom grid line color"
                />
                <div className="flex items-center gap-1.5 flex-wrap">
                  {COLOR_SWATCHES.map((swatch) => {
                    const selected = gridConfig.color.toLowerCase() === swatch.value.toLowerCase()
                    return (
                      <button
                        key={swatch.value}
                        type="button"
                        aria-label={swatch.label}
                        title={swatch.label}
                        onClick={() => onUpdateGrid({ color: swatch.value })}
                        className={`w-6 h-6 rounded-md border transition-transform cursor-pointer ${
                          selected
                            ? 'scale-110 border-[#d99b43] ring-2 ring-[#d99b43]/40'
                            : 'border-white/[0.18] hover:scale-105'
                        }`}
                        style={{ backgroundColor: swatch.value }}
                      />
                    )
                  })}
                </div>
              </div>
            </div>

            <SliderControl
              id="opacity-slider"
              label="Opacity"
              value={gridConfig.opacity}
              min={10}
              max={100}
              unit="%"
              defaultValue={80}
              onChange={(opacity) => onUpdateGrid({ opacity })}
            />

            <SliderControl
              id="thickness-slider"
              label="Thickness"
              value={gridConfig.thickness}
              min={1}
              max={10}
              step={1}
              unit=" px"
              defaultValue={2}
              onChange={(thickness) => onUpdateGrid({ thickness })}
            />

            {/* Solid / Dashed Segmented Toggle */}
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[#d0d3da]">Line Pattern</span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#191c22] border border-white/[0.07]">
                {(['solid', 'dashed'] as const).map((style) => {
                  const active = gridConfig.lineStyle === style
                  return (
                    <button
                      key={style}
                      id={`line-style-${style}-btn`}
                      type="button"
                      onClick={() => onUpdateGrid({ lineStyle: style })}
                      className={`flex items-center justify-center gap-2 py-1.5 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2a2f3a] text-[#f3f1ed] shadow-sm'
                          : 'text-[#8c92a0] hover:text-[#d0d3da]'
                      }`}
                    >
                      <svg viewBox="0 0 28 6" className="w-6 h-1.5" aria-hidden="true">
                        <line
                          x1="1"
                          y1="3"
                          x2="27"
                          y2="3"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeDasharray={style === 'dashed' ? '5 3' : undefined}
                        />
                      </svg>
                      {style}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 4. REFERENCE DRAWING MODE */}
      {showSection('draw') && (
        <section className={sectionClass} aria-labelledby="section-draw">
          {mode === 'desktop' && (
            <div className="flex items-center justify-between mb-3">
              <h2
                id="section-draw"
                className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#8c92a0]"
              >
                Reference Drawing
              </h2>
              {adjustmentsDirty && (
                <button
                  type="button"
                  onClick={onResetAdjustments}
                  className="inline-flex items-center gap-1 text-[10px] font-medium text-[#d99b43] hover:text-[#e4ab59] cursor-pointer"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  Reset
                </button>
              )}
            </div>
          )}

          <div className="space-y-3.5">
            <ToggleRow
              id="grayscale-toggle"
              label="Black & White / Grayscale"
              description="Study tonal values without color distraction"
              checked={adjustments.grayscale}
              icon={<Contrast className="w-3.5 h-3.5" />}
              onChange={(grayscale) => onUpdateAdjustments({ grayscale })}
            />

            <SliderControl
              id="brightness-slider"
              label="Brightness"
              value={adjustments.brightness}
              min={50}
              max={150}
              unit="%"
              defaultValue={100}
              onChange={(brightness) => onUpdateAdjustments({ brightness })}
            />

            <SliderControl
              id="contrast-slider"
              label="Contrast"
              value={adjustments.contrast}
              min={50}
              max={200}
              unit="%"
              defaultValue={100}
              onChange={(contrast) => onUpdateAdjustments({ contrast })}
            />

            {mode === 'mobile' && adjustmentsDirty && (
              <button
                type="button"
                onClick={onResetAdjustments}
                className="w-full py-1.5 rounded-md text-xs font-medium text-[#d99b43] bg-[#d99b43]/10 border border-[#d99b43]/25 cursor-pointer"
              >
                Reset Drawing Adjustments
              </button>
            )}
          </div>
        </section>
      )}

      {/* 5. EXPORT & SOCIAL MEDIA SPLITTER */}
      {showSection('export') && (
        <section className={sectionClass} aria-labelledby="section-export">
          {mode === 'desktop' && (
            <h2
              id="section-export"
              className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#8c92a0] mb-3"
            >
              Export &amp; Split
            </h2>
          )}

          <div className="space-y-3.5">
            {/* Format selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#d0d3da]">Format</span>
                {asset && (
                  <span className="font-mono text-[10px] text-[#8c92a0] tabular-nums">
                    {asset.width}×{asset.height} px
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#191c22] border border-white/[0.07]">
                {(['png', 'jpeg'] as const).map((fmt) => {
                  const active = exportConfig.format === fmt
                  return (
                    <button
                      key={fmt}
                      id={`export-format-${fmt}-btn`}
                      type="button"
                      onClick={() => onUpdateExport({ format: fmt })}
                      className={`py-1.5 rounded-md text-xs font-semibold uppercase tracking-wide transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2a2f3a] text-[#f3f1ed] shadow-sm'
                          : 'text-[#8c92a0] hover:text-[#d0d3da]'
                      }`}
                    >
                      {fmt === 'jpeg' ? 'JPG' : 'PNG'}
                    </button>
                  )
                })}
              </div>
            </div>

            {exportConfig.format === 'jpeg' && (
              <SliderControl
                id="export-quality-slider"
                label="JPG Quality"
                value={exportConfig.quality}
                min={60}
                max={100}
                unit="%"
                defaultValue={92}
                onChange={(quality) => onUpdateExport({ quality })}
              />
            )}

            {/* Primary Full Image Export */}
            <button
              id="export-full-btn"
              type="button"
              disabled={!asset || isExporting}
              onClick={onExportFull}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold text-[#0c0d0f] bg-[#d99b43] hover:bg-[#e4ab59] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shadow-sm"
            >
              {isExporting && !splitProgress ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>
                Export Full Photo ({exportConfig.format === 'jpeg' ? 'JPG' : 'PNG'})
              </span>
            </button>

            {/* Social Media Splitter */}
            <div className="pt-3 border-t border-white/[0.07] space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#e4e6eb]">
                  <Scissors className="w-3.5 h-3.5 text-[#d99b43]" />
                  <span>Social Media Splitter</span>
                </div>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#1b1e24] border border-white/[0.08] text-[#b4b9c4] tabular-nums">
                  {totalTiles} {totalTiles === 1 ? 'tile' : 'tiles'}
                </span>
              </div>

              <ToggleRow
                id="split-instagram-order-toggle"
                label="Instagram upload order"
                description="Number tiles bottom-right → top-left"
                checked={exportConfig.instagramOrder}
                onChange={(instagramOrder) => onUpdateExport({ instagramOrder })}
              />

              <ToggleRow
                id="split-filters-toggle"
                label="Keep drawing filters"
                checked={exportConfig.applyFiltersToTiles}
                onChange={(applyFiltersToTiles) => onUpdateExport({ applyFiltersToTiles })}
              />

              <button
                id="split-zip-btn"
                type="button"
                disabled={!asset || isExporting}
                onClick={onSplitZip}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold text-[#f3f1ed] bg-[#1f232b] hover:bg-[#292e39] border border-white/[0.12] hover:border-[#d99b43]/45 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {splitProgress ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#d99b43]" />
                    <span className="tabular-nums">
                      {splitProgress.phase === 'slicing'
                        ? `Slicing ${splitProgress.current}/${splitProgress.total}…`
                        : 'Packing ZIP…'}
                    </span>
                  </>
                ) : (
                  <>
                    <Archive className="w-4 h-4 text-[#d99b43]" />
                    <span>
                      Split &amp; Download ZIP ({geometry.rowCount}×{geometry.colCount})
                    </span>
                  </>
                )}
              </button>

              {!asset && (
                <p className="text-[11px] text-[#7c8290] text-center">
                  Load a photo to enable full-res export and ZIP splitting.
                </p>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
