export type GridPresetId = 'thirds' | 'phi' | 'diagonal' | 'artist' | 'custom'

export type LineStyle = 'solid' | 'dashed'

export type ExportFormat = 'png' | 'jpeg'

export type MobileTab = 'presets' | 'grid' | 'style' | 'draw' | 'export'

export interface GridConfig {
  preset: GridPresetId
  rows: number
  cols: number
  lockSquareCells: boolean
  showDiagonals: boolean
  showHarmonicDiagonals: boolean
  showLabels: boolean
  showCrosshairs: boolean
  showOuterBorder: boolean
  showNodeDots: boolean
  color: string
  opacity: number // 10 - 100
  thickness: number // 1 - 10
  lineStyle: LineStyle
}

export interface AdjustmentConfig {
  grayscale: boolean
  brightness: number // 50 - 150
  contrast: number // 50 - 200
}

export interface ExportConfig {
  format: ExportFormat
  quality: number // 60 - 100
  applyFiltersToTiles: boolean
  includeGridInTiles: boolean
  instagramOrder: boolean
}

export interface ImageAsset {
  name: string
  fileSizeBytes: number | null
  mimeType: string
  width: number
  height: number
  image: HTMLImageElement
  previewCanvas: HTMLCanvasElement
  previewWidth: number
  previewHeight: number
  objectUrl: string | null
  isSample: boolean
}

export interface GridGeometry {
  /** Normalized or pixel X positions of vertical lines (length = colCount + 1) */
  xLines: number[]
  /** Normalized or pixel Y positions of horizontal lines (length = rowCount + 1) */
  yLines: number[]
  /** Actual number of vertical cells */
  colCount: number
  /** Actual number of horizontal cells */
  rowCount: number
  /** Whether square-cell geometry left a trailing partial row or column */
  hasPartialEdge: boolean
  /** Width/height of square cell in px when lockSquareCells is active */
  squareCellSize: number | null
}

export interface PresetDefinition {
  id: Exclude<GridPresetId, 'custom'>
  name: string
  shortLabel: string
  description: string
}

export const STUDIO_PRESETS: PresetDefinition[] = [
  {
    id: 'thirds',
    name: 'Rule of Thirds',
    shortLabel: '3×3',
    description: 'Balanced classic thirds grid with focal nodes',
  },
  {
    id: 'phi',
    name: 'Golden Ratio',
    shortLabel: 'Phi',
    description: '1 : 0.618 : 1 harmonic composition lines',
  },
  {
    id: 'diagonal',
    name: 'Diagonal Guide',
    shortLabel: 'Diag',
    description: 'Dynamic corner-to-corner & reciprocal diagonals',
  },
  {
    id: 'artist',
    name: 'Artist Grid',
    shortLabel: 'A1–T20',
    description: 'Labeled rows (A, B, C…) & columns (1, 2, 3…)',
  },
]

export const COLOR_SWATCHES = [
  { label: 'Studio White', value: '#ffffff' },
  { label: 'Rangefinder Gold', value: '#d99b43' },
  { label: 'Cyan Guide', value: '#38bdf8' },
  { label: 'Vermilion', value: '#ef4444' },
  { label: 'Emerald', value: '#34d399' },
  { label: 'Graphite Black', value: '#111111' },
]

export const DEFAULT_GRID_CONFIG: GridConfig = {
  preset: 'thirds',
  rows: 3,
  cols: 3,
  lockSquareCells: false,
  showDiagonals: false,
  showHarmonicDiagonals: false,
  showLabels: false,
  showCrosshairs: false,
  showOuterBorder: false,
  showNodeDots: true,
  color: '#ffffff',
  opacity: 80,
  thickness: 2,
  lineStyle: 'solid',
}

export const DEFAULT_ADJUSTMENTS: AdjustmentConfig = {
  grayscale: false,
  brightness: 100,
  contrast: 100,
}

export const DEFAULT_EXPORT_CONFIG: ExportConfig = {
  format: 'png',
  quality: 92,
  applyFiltersToTiles: true,
  includeGridInTiles: false,
  instagramOrder: false,
}
