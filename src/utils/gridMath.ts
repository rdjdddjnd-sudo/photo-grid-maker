import type { GridConfig, GridGeometry } from '../types'

/** Golden ratio inverse constants: 1 / φ² ≈ 0.381966, 1 / φ ≈ 0.618034 */
const PHI_LOW = 0.3819660112501051
const PHI_HIGH = 0.6180339887498949

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a))
  let y = Math.abs(Math.round(b))
  while (y !== 0) {
    const t = y
    y = x % y
    x = t
  }
  return x || 1
}

/**
 * Formats an image aspect ratio nicely (e.g. "4:3", "16:9", "3:2", "1.91:1").
 */
export function formatAspectRatio(width: number, height: number): string {
  if (width <= 0 || height <= 0) return '—'
  const divisor = gcd(width, height)
  const w = width / divisor
  const h = height / divisor
  if (w <= 32 && h <= 32) {
    return `${w}:${h}`
  }
  const ratio = width / height
  const common: Array<[number, string]> = [
    [1, '1:1'],
    [4 / 3, '4:3'],
    [3 / 4, '3:4'],
    [3 / 2, '3:2'],
    [2 / 3, '2:3'],
    [16 / 9, '16:9'],
    [9 / 16, '9:16'],
    [5 / 4, '5:4'],
    [4 / 5, '4:5'],
    [16 / 10, '16:10'],
    [10 / 16, '10:16'],
    [21 / 9, '21:9'],
  ]
  for (const [value, label] of common) {
    if (Math.abs(ratio - value) < 0.015) {
      return label
    }
  }
  return ratio >= 1 ? `${ratio.toFixed(2)}:1` : `1:${(1 / ratio).toFixed(2)}`
}

export function formatFileSize(bytes: number | null): string {
  if (bytes === null || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

/**
 * Converts a 0-based row index to an uppercase artist grid label (0 -> "A", 19 -> "T").
 */
export function getRowLabel(index: number): string {
  return String.fromCharCode(65 + (index % 26))
}

/**
 * Clamps a numeric count safely between 1 and 20.
 */
export function clampGridCount(value: number): number {
  return Math.max(1, Math.min(20, Math.round(value)))
}

/**
 * Given a column count and image dimensions, calculates the matching row count for square cells.
 */
export function computeSquareRows(cols: number, width: number, height: number): number {
  if (width <= 0 || height <= 0) return cols
  return clampGridCount(Math.round((cols * height) / width))
}

/**
 * Given a row count and image dimensions, calculates the matching column count for square cells.
 */
export function computeSquareCols(rows: number, width: number, height: number): number {
  if (width <= 0 || height <= 0) return rows
  return clampGridCount(Math.round((rows * width) / height))
}

/**
 * Computes exact pixel coordinates for grid lines on a canvas of size (width × height).
 * Supports equal divisions, true Golden Ratio / Phi spacing, and locked geometric square cells.
 */
export function computeGridGeometry(
  config: GridConfig,
  width: number,
  height: number
): GridGeometry {
  if (config.preset === 'phi') {
    return {
      xLines: [0, width * PHI_LOW, width * PHI_HIGH, width],
      yLines: [0, height * PHI_LOW, height * PHI_HIGH, height],
      colCount: 3,
      rowCount: 3,
      hasPartialEdge: false,
      squareCellSize: null,
    }
  }

  const cols = clampGridCount(config.cols)
  const rows = clampGridCount(config.rows)

  if (config.lockSquareCells && width > 0 && height > 0) {
    // True square cell sizing based on columns fitting across image width
    const cellSize = width / cols
    const xLines: number[] = []
    for (let c = 0; c <= cols; c++) {
      xLines.push(c * cellSize)
    }

    const yLines: number[] = [0]
    let y = cellSize
    // Keep adding full square rows while inside height (within sub-pixel epsilon)
    while (y < height - 0.5 && yLines.length <= 21) {
      yLines.push(y)
      y += cellSize
    }
    const lastFull = yLines[yLines.length - 1]
    const hasPartialEdge = Math.abs(height - lastFull - cellSize) > 2 && height - lastFull > 2
    yLines.push(height)

    return {
      xLines,
      yLines,
      colCount: xLines.length - 1,
      rowCount: yLines.length - 1,
      hasPartialEdge,
      squareCellSize: cellSize,
    }
  }

  const xLines: number[] = []
  for (let c = 0; c <= cols; c++) {
    xLines.push((c / cols) * width)
  }

  const yLines: number[] = []
  for (let r = 0; r <= rows; r++) {
    yLines.push((r / rows) * height)
  }

  return {
    xLines,
    yLines,
    colCount: cols,
    rowCount: rows,
    hasPartialEdge: false,
    squareCellSize: null,
  }
}

/**
 * Computes proportional stroke width so a 2px line looks identically weighted
 * on both the interactive preview canvas and a 6000px full-resolution export.
 */
export function getScaledLineWidth(
  thickness: number,
  width: number,
  height: number
): number {
  const maxDim = Math.max(width, height)
  // Reference baseline of 1200px keeps standard web images 1:1 with the slider value
  const scale = Math.max(0.75, maxDim / 1200)
  return thickness * scale
}

/**
 * Parses a hex color (#rrggbb or #rgb) into RGB components.
 */
export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim()
  let r = 255
  let g = 255
  let b = 255
  if (clean.length === 3) {
    r = parseInt(clean[0] + clean[0], 16)
    g = parseInt(clean[1] + clean[1], 16)
    b = parseInt(clean[2] + clean[2], 16)
  } else if (clean.length === 6) {
    r = parseInt(clean.slice(0, 2), 16)
    g = parseInt(clean.slice(2, 4), 16)
    b = parseInt(clean.slice(4, 6), 16)
  }
  const safeAlpha = Math.max(0, Math.min(1, alpha))
  return `rgba(${r}, ${g}, ${b}, ${safeAlpha})`
}

/**
 * Returns relative luminance (0..1) of a hex color to pick contrasting label text.
 */
export function getContrastTextColor(hex: string): string {
  const clean = hex.replace('#', '').trim()
  let r = 255
  let g = 255
  let b = 255
  if (clean.length === 3) {
    r = parseInt(clean[0] + clean[0], 16)
    g = parseInt(clean[1] + clean[1], 16)
    b = parseInt(clean[2] + clean[2], 16)
  } else if (clean.length === 6) {
    r = parseInt(clean.slice(0, 2), 16)
    g = parseInt(clean.slice(2, 4), 16)
    b = parseInt(clean.slice(4, 6), 16)
  }
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return lum > 0.6 ? '#0c0d0f' : '#ffffff'
}
