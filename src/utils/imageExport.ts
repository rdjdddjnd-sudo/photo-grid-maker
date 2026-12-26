import JSZip from 'jszip'
import type {
  AdjustmentConfig,
  ExportConfig,
  GridConfig,
  ImageAsset,
} from '../types'
import { renderPhotoWithGrid } from './canvasRenderer'
import { computeGridGeometry } from './gridMath'

const MAX_PREVIEW_EDGE = 1800

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Could not decode image file. Please try a PNG, JPG, or WebP image.'))
    img.src = src
  })
}

/**
 * Creates a downscaled offscreen canvas used solely for smooth 60fps live previews
 * on huge images (e.g. 24MP+). Export always uses the untouched full-res ImageAsset.image.
 */
function buildPreviewCanvas(img: HTMLImageElement): {
  canvas: HTMLCanvasElement
  width: number
  height: number
} {
  const natW = img.naturalWidth
  const natH = img.naturalHeight
  const maxDim = Math.max(natW, natH)
  const scale = maxDim > MAX_PREVIEW_EDGE ? MAX_PREVIEW_EDGE / maxDim : 1
  const width = Math.max(1, Math.round(natW * scale))
  const height = Math.max(1, Math.round(natH * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, width, height)
  }
  return { canvas, width, height }
}

const ACCEPTED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp'])

export function isSupportedImageFile(file: File): boolean {
  if (ACCEPTED_TYPES.has(file.type)) return true
  const ext = file.name.toLowerCase().split('.').pop()
  return ext === 'png' || ext === 'jpg' || ext === 'jpeg' || ext === 'webp'
}

export async function loadImageFromFile(file: File): Promise<ImageAsset> {
  if (!isSupportedImageFile(file)) {
    throw new Error('Unsupported file type. Please upload a PNG, JPG, or WebP image.')
  }
  const objectUrl = URL.createObjectURL(file)
  try {
    const image = await loadImageElement(objectUrl)
    const preview = buildPreviewCanvas(image)
    return {
      name: file.name,
      fileSizeBytes: file.size,
      mimeType: file.type || 'image/png',
      width: image.naturalWidth,
      height: image.naturalHeight,
      image,
      previewCanvas: preview.canvas,
      previewWidth: preview.width,
      previewHeight: preview.height,
      objectUrl,
      isSample: false,
    }
  } catch (err) {
    URL.revokeObjectURL(objectUrl)
    throw err
  }
}

export async function loadSampleImage(): Promise<ImageAsset> {
  const src = `${import.meta.env.BASE_URL}sample-demo.jpg`
  const image = await loadImageElement(src)
  const preview = buildPreviewCanvas(image)
  return {
    name: 'courtyard-study.jpg',
    fileSizeBytes: null,
    mimeType: 'image/jpeg',
    width: image.naturalWidth,
    height: image.naturalHeight,
    image,
    previewCanvas: preview.canvas,
    previewWidth: preview.width,
    previewHeight: preview.height,
    objectUrl: null,
    isSample: true,
  }
}

function getBaseFilename(filename: string): string {
  return filename.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9-_]+/g, '-').replace(/^-|-$/g, '') || 'photo'
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: 'png' | 'jpeg',
  quality: number
): Promise<Blob> {
  const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png'
  const q = format === 'jpeg' ? Math.max(0.1, Math.min(1, quality / 100)) : undefined
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to encode exported image.'))
          return
        }
        resolve(blob)
      },
      mime,
      q
    )
  })
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
}

/**
 * Exports the full original-resolution image with active adjustments and grid overlay.
 */
export async function exportFullImage(
  asset: ImageAsset,
  gridConfig: GridConfig,
  adjustments: AdjustmentConfig,
  exportConfig: ExportConfig,
  showOverlay: boolean
): Promise<{ filename: string; width: number; height: number }> {
  const canvas = document.createElement('canvas')
  canvas.width = asset.width
  canvas.height = asset.height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context for export.')
  }

  // Paint white backdrop for JPEG so transparent PNG areas don't turn black
  if (exportConfig.format === 'jpeg') {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }

  renderPhotoWithGrid(ctx, asset.image, asset.width, asset.height, gridConfig, adjustments, {
    showOverlay,
    applyAdjustments: true,
  })

  const blob = await canvasToBlob(canvas, exportConfig.format, exportConfig.quality)
  const ext = exportConfig.format === 'jpeg' ? 'jpg' : 'png'
  const filename = `${getBaseFilename(asset.name)}-grid.${ext}`
  triggerDownload(blob, filename)

  // Release memory promptly
  canvas.width = 0
  canvas.height = 0

  return { filename, width: asset.width, height: asset.height }
}

/**
 * Yields back to the event loop briefly so progress UI paints smoothly during large ZIP splits.
 */
function nextFrame(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0))
}

export interface SplitProgress {
  phase: 'slicing' | 'zipping'
  current: number
  total: number
}

/**
 * Splits the original full-resolution image along the exact computed grid lines
 * and bundles every tile as a numbered PNG or JPG inside a downloadable ZIP archive.
 */
export async function exportSplitTilesZip(
  asset: ImageAsset,
  gridConfig: GridConfig,
  adjustments: AdjustmentConfig,
  exportConfig: ExportConfig,
  onProgress?: (progress: SplitProgress) => void
): Promise<{ filename: string; tileCount: number }> {
  const geometry = computeGridGeometry(gridConfig, asset.width, asset.height)
  const { xLines, yLines, colCount, rowCount } = geometry
  const totalTiles = colCount * rowCount

  // Prepare one full-resolution source canvas (with optional filters/grid overlay)
  const sourceCanvas = document.createElement('canvas')
  sourceCanvas.width = asset.width
  sourceCanvas.height = asset.height
  const sourceCtx = sourceCanvas.getContext('2d')
  if (!sourceCtx) {
    throw new Error('Could not initialize canvas for tile splitting.')
  }

  if (exportConfig.format === 'jpeg') {
    sourceCtx.fillStyle = '#ffffff'
    sourceCtx.fillRect(0, 0, asset.width, asset.height)
  }

  renderPhotoWithGrid(sourceCtx, asset.image, asset.width, asset.height, gridConfig, adjustments, {
    showOverlay: exportConfig.includeGridInTiles,
    applyAdjustments: exportConfig.applyFiltersToTiles,
  })

  const zip = new JSZip()
  const baseName = getBaseFilename(asset.name)
  const ext = exportConfig.format === 'jpeg' ? 'jpg' : 'png'
  const padDigits = Math.max(2, String(totalTiles).length)
  const tileCanvas = document.createElement('canvas')
  const tileCtx = tileCanvas.getContext('2d')
  if (!tileCtx) {
    throw new Error('Could not initialize tile canvas.')
  }

  const coords: Array<{ r: number; c: number }> = []
  if (exportConfig.instagramOrder) {
    // Bottom-right to top-left so uploading in order renders right on a 3-col Instagram profile
    for (let r = rowCount - 1; r >= 0; r--) {
      for (let c = colCount - 1; c >= 0; c--) {
        coords.push({ r, c })
      }
    }
  } else {
    for (let r = 0; r < rowCount; r++) {
      for (let c = 0; c < colCount; c++) {
        coords.push({ r, c })
      }
    }
  }

  for (let idx = 0; idx < coords.length; idx++) {
    const { r, c } = coords[idx]
    onProgress?.({ phase: 'slicing', current: idx + 1, total: totalTiles })

    const sx = Math.round(xLines[c])
    const sy = Math.round(yLines[r])
    const ex = Math.round(xLines[c + 1])
    const ey = Math.round(yLines[r + 1])
    const tw = Math.max(1, ex - sx)
    const th = Math.max(1, ey - sy)

    tileCanvas.width = tw
    tileCanvas.height = th
    if (exportConfig.format === 'jpeg') {
      tileCtx.fillStyle = '#ffffff'
      tileCtx.fillRect(0, 0, tw, th)
    } else {
      tileCtx.clearRect(0, 0, tw, th)
    }
    tileCtx.drawImage(sourceCanvas, sx, sy, tw, th, 0, 0, tw, th)

    const blob = await canvasToBlob(tileCanvas, exportConfig.format, exportConfig.quality)
    const num = String(idx + 1).padStart(padDigits, '0')
    const tileName = `${baseName}-tile-${num}-r${r + 1}c${c + 1}.${ext}`
    zip.file(tileName, blob)

    if (idx % 3 === 0) {
      await nextFrame()
    }
  }

  onProgress?.({ phase: 'zipping', current: totalTiles, total: totalTiles })
  const zipBlob = await zip.generateAsync({ type: 'blob' })
  const zipFilename = `${baseName}-${rowCount}x${colCount}-tiles.zip`
  triggerDownload(zipBlob, zipFilename)

  // Free backing buffers
  tileCanvas.width = 0
  tileCanvas.height = 0
  sourceCanvas.width = 0
  sourceCanvas.height = 0

  return { filename: zipFilename, tileCount: totalTiles }
}
