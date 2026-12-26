import type { AdjustmentConfig, GridConfig } from '../types'
import {
  computeGridGeometry,
  getRowLabel,
  getScaledLineWidth,
  hexToRgba,
} from './gridMath'

export interface RenderOptions {
  showOverlay: boolean
  applyAdjustments: boolean
  /**
   * Optional explicit line scale width (used when rendering preview from a smaller bitmap
   * so visual thickness matches the full-resolution export proportionally).
   */
  referenceWidth?: number
  referenceHeight?: number
}

function supportsCanvasFilter(): boolean {
  try {
    const test = document.createElement('canvas')
    const ctx = test.getContext('2d')
    return Boolean(ctx && 'filter' in ctx)
  } catch {
    return false
  }
}

const HAS_CTX_FILTER = typeof document !== 'undefined' ? supportsCanvasFilter() : false

export function buildFilterString(adjustments: AdjustmentConfig): string {
  const parts: string[] = []
  if (adjustments.grayscale) {
    parts.push('grayscale(100%)')
  }
  if (adjustments.brightness !== 100) {
    parts.push(`brightness(${adjustments.brightness}%)`)
  }
  if (adjustments.contrast !== 100) {
    parts.push(`contrast(${adjustments.contrast}%)`)
  }
  return parts.length > 0 ? parts.join(' ') : 'none'
}

/**
 * Software fallback for grayscale/brightness/contrast in browsers without ctx.filter support.
 */
function applyPixelAdjustments(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  adjustments: AdjustmentConfig
): void {
  const imgData = ctx.getImageData(0, 0, width, height)
  const data = imgData.data
  const brightnessFactor = adjustments.brightness / 100
  const contrastFactor = adjustments.contrast / 100
  const doGray = adjustments.grayscale

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i]
    let g = data[i + 1]
    let b = data[i + 2]

    if (doGray) {
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
      r = lum
      g = lum
      b = lum
    }

    r *= brightnessFactor
    g *= brightnessFactor
    b *= brightnessFactor

    r = (r - 128) * contrastFactor + 128
    g = (g - 128) * contrastFactor + 128
    b = (b - 128) * contrastFactor + 128

    data[i] = r < 0 ? 0 : r > 255 ? 255 : r
    data[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g
    data[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b
  }

  ctx.putImageData(imgData, 0, 0)
}

/**
 * Renders an image (preview or full-res) plus optional filters and grid overlay
 * onto a target CanvasRenderingContext2D of size (width × height).
 */
export function renderPhotoWithGrid(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  width: number,
  height: number,
  gridConfig: GridConfig,
  adjustments: AdjustmentConfig,
  options: RenderOptions
): void {
  ctx.save()
  ctx.clearRect(0, 0, width, height)

  const filterStr = options.applyAdjustments ? buildFilterString(adjustments) : 'none'
  const needsFilter = filterStr !== 'none'

  if (needsFilter && HAS_CTX_FILTER) {
    ctx.filter = filterStr
    ctx.drawImage(source, 0, 0, width, height)
    ctx.filter = 'none'
  } else {
    ctx.drawImage(source, 0, 0, width, height)
    if (needsFilter && !HAS_CTX_FILTER) {
      applyPixelAdjustments(ctx, width, height, adjustments)
    }
  }

  ctx.restore()

  if (!options.showOverlay) {
    return
  }

  drawGridOverlay(ctx, width, height, gridConfig)
}

/**
 * Draws the grid lines, diagonals, cell crosshairs, focal nodes, and artist labels
 * strictly within [0, 0, width, height].
 */
export function drawGridOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  config: GridConfig
): void {
  const geometry = computeGridGeometry(config, width, height)
  const { xLines, yLines, colCount, rowCount } = geometry

  const alpha = Math.max(0.1, Math.min(1, config.opacity / 100))
  const lineWidth = getScaledLineWidth(config.thickness, width, height)
  const mainColor = hexToRgba(config.color, alpha)
  const dashPattern =
    config.lineStyle === 'dashed' ? [lineWidth * 4.5, lineWidth * 3] : []

  ctx.save()
  ctx.lineCap = 'butt'
  ctx.lineJoin = 'miter'

  // Subtle dark hairline under white/bright lines for legibility on blown-out highlights
  const needsSubtleHalo = config.color.toLowerCase() !== '#111111' && alpha >= 0.35

  // 1. Optional cell crosshairs (+) inside each cell
  if (config.showCrosshairs) {
    const crossAlpha = alpha * 0.55
    const crossWidth = Math.max(0.75, lineWidth * 0.55)
    ctx.save()
    ctx.strokeStyle = hexToRgba(config.color, crossAlpha)
    ctx.lineWidth = crossWidth
    ctx.setLineDash([crossWidth * 3.5, crossWidth * 3.5])
    ctx.beginPath()

    for (let c = 0; c < colCount; c++) {
      const x0 = xLines[c]
      const x1 = xLines[c + 1]
      const cx = (x0 + x1) / 2
      const cw = x1 - x0
      const insetX = cw * 0.08
      for (let r = 0; r < rowCount; r++) {
        const y0 = yLines[r]
        const y1 = yLines[r + 1]
        const cy = (y0 + y1) / 2
        const ch = y1 - y0
        const insetY = ch * 0.08
        // Horizontal crosshair arm
        ctx.moveTo(x0 + insetX, cy)
        ctx.lineTo(x1 - insetX, cy)
        // Vertical crosshair arm
        ctx.moveTo(cx, y0 + insetY)
        ctx.lineTo(cx, y1 - insetY)
      }
    }
    ctx.stroke()
    ctx.restore()
  }

  // 2. Diagonal guides (main X + optional reciprocal harmonic diagonals)
  if (config.showDiagonals) {
    ctx.save()
    if (config.showHarmonicDiagonals) {
      // Baroque / reciprocal diagonals from bottom-left & top-left perpendicular-ish guides
      ctx.strokeStyle = hexToRgba(config.color, alpha * 0.48)
      ctx.lineWidth = Math.max(0.75, lineWidth * 0.65)
      ctx.setLineDash(config.lineStyle === 'dashed' ? dashPattern : [lineWidth * 3, lineWidth * 2.5])
      ctx.beginPath()
      // Diamond joining edge midpoints
      ctx.moveTo(width / 2, 0)
      ctx.lineTo(width, height / 2)
      ctx.lineTo(width / 2, height)
      ctx.lineTo(0, height / 2)
      ctx.closePath()
      // Reciprocal shorter-side diagonals (classic 45-degree armature)
      const shortSide = Math.min(width, height)
      if (width >= height) {
        ctx.moveTo(0, 0)
        ctx.lineTo(shortSide, height)
        ctx.moveTo(width, 0)
        ctx.lineTo(width - shortSide, height)
        ctx.moveTo(0, height)
        ctx.lineTo(shortSide, 0)
        ctx.moveTo(width, height)
        ctx.lineTo(width - shortSide, 0)
      } else {
        ctx.moveTo(0, 0)
        ctx.lineTo(width, shortSide)
        ctx.moveTo(0, height)
        ctx.lineTo(width, height - shortSide)
        ctx.moveTo(width, 0)
        ctx.lineTo(0, shortSide)
        ctx.moveTo(width, height)
        ctx.lineTo(0, height - shortSide)
      }
      ctx.stroke()
    }

    // Main corner-to-corner X diagonals
    ctx.setLineDash(dashPattern)
    if (needsSubtleHalo) {
      ctx.strokeStyle = `rgba(0, 0, 0, ${alpha * 0.28})`
      ctx.lineWidth = lineWidth + Math.max(1, lineWidth * 0.45)
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(width, height)
      ctx.moveTo(width, 0)
      ctx.lineTo(0, height)
      ctx.stroke()
    }

    ctx.strokeStyle = mainColor
    ctx.lineWidth = lineWidth
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(width, height)
    ctx.moveTo(width, 0)
    ctx.lineTo(0, height)
    ctx.stroke()
    ctx.restore()
  }

  // 3. Primary interior grid lines
  const drawGridPaths = () => {
    ctx.beginPath()
    // Interior vertical lines
    for (let c = 1; c < xLines.length - 1; c++) {
      const x = xLines[c]
      ctx.moveTo(x, 0)
      ctx.lineTo(x, height)
    }
    // Interior horizontal lines
    for (let r = 1; r < yLines.length - 1; r++) {
      const y = yLines[r]
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
    }
    ctx.stroke()
  }

  if (xLines.length > 2 || yLines.length > 2) {
    ctx.save()
    ctx.setLineDash(dashPattern)
    if (needsSubtleHalo) {
      ctx.strokeStyle = `rgba(0, 0, 0, ${alpha * 0.28})`
      ctx.lineWidth = lineWidth + Math.max(1, lineWidth * 0.45)
      drawGridPaths()
    }
    ctx.strokeStyle = mainColor
    ctx.lineWidth = lineWidth
    drawGridPaths()
    ctx.restore()
  }

  // 4. Optional outer frame border
  if (config.showOuterBorder) {
    ctx.save()
    ctx.strokeStyle = mainColor
    ctx.lineWidth = lineWidth * 2
    ctx.setLineDash([])
    ctx.strokeRect(lineWidth / 2, lineWidth / 2, width - lineWidth, height - lineWidth)
    ctx.restore()
  }

  // 5. Optional focal intersection dots (for Rule of Thirds & Golden Ratio presets)
  if (
    config.showNodeDots &&
    (config.preset === 'thirds' || config.preset === 'phi') &&
    xLines.length === 4 &&
    yLines.length === 4
  ) {
    const dotRadius = Math.max(3.5, lineWidth * 2.2)
    ctx.save()
    for (let cx = 1; cx <= 2; cx++) {
      for (let ry = 1; ry <= 2; ry++) {
        const px = xLines[cx]
        const py = yLines[ry]
        ctx.beginPath()
        ctx.arc(px, py, dotRadius * 1.45, 0, Math.PI * 2)
        ctx.strokeStyle = hexToRgba(config.color, alpha * 0.7)
        ctx.lineWidth = Math.max(1, lineWidth * 0.75)
        ctx.stroke()

        ctx.beginPath()
        ctx.arc(px, py, dotRadius * 0.55, 0, Math.PI * 2)
        ctx.fillStyle = mainColor
        ctx.fill()
      }
    }
    ctx.restore()
  }

  // 6. Artist Drawing Grid labels (rows A, B, C... and columns 1, 2, 3...)
  if (config.showLabels) {
    const avgCellW = width / Math.max(1, colCount)
    const avgCellH = height / Math.max(1, rowCount)
    const minCell = Math.min(avgCellW, avgCellH)
    const fontSize = Math.max(10, Math.min(minCell * 0.24, Math.max(width, height) * 0.026))
    const padX = fontSize * 0.45
    const padY = fontSize * 0.22
    const pillH = fontSize + padY * 2
    const radius = fontSize * 0.32
    const edgeMargin = Math.max(4, fontSize * 0.45)

    ctx.save()
    ctx.font = `600 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const pillBg = `rgba(12, 13, 15, ${Math.min(0.82, alpha * 0.85)})`
    const pillBorder = hexToRgba(config.color, Math.min(0.55, alpha * 0.65))
    const textColor = '#f3f1ed'

    const drawLabelPill = (label: string, cx: number, cy: number) => {
      const metrics = ctx.measureText(label)
      const pillW = Math.max(pillH, metrics.width + padX * 2)
      const left = cx - pillW / 2
      const top = cy - pillH / 2

      ctx.beginPath()
      ctx.roundRect(left, top, pillW, pillH, radius)
      ctx.fillStyle = pillBg
      ctx.fill()
      ctx.strokeStyle = pillBorder
      ctx.lineWidth = Math.max(1, fontSize * 0.07)
      ctx.stroke()

      ctx.fillStyle = textColor
      ctx.fillText(label, cx, cy + fontSize * 0.03)
    }

    // Column labels along the top edge (1, 2, 3...)
    for (let c = 0; c < colCount; c++) {
      const x0 = xLines[c]
      const x1 = xLines[c + 1]
      const cx = (x0 + x1) / 2
      const cy = Math.min(height - pillH / 2, edgeMargin + pillH / 2)
      if (x1 - x0 >= pillH * 0.7) {
        drawLabelPill(String(c + 1), cx, cy)
      }
    }

    // Row labels along the left edge (A, B, C...)
    for (let r = 0; r < rowCount; r++) {
      const y0 = yLines[r]
      const y1 = yLines[r + 1]
      // Skip overlapping pill inside cell A1 if it collides with column 1 label
      const cy = r === 0 ? Math.min(y1 - pillH / 2, edgeMargin + pillH * 1.75) : (y0 + y1) / 2
      const cx = Math.min(width - pillH / 2, edgeMargin + pillH / 2)
      if (y1 - y0 >= (r === 0 ? pillH * 1.2 : pillH * 0.7)) {
        drawLabelPill(getRowLabel(r), cx, cy)
      }
    }

    ctx.restore()
  }

  ctx.restore()
}
