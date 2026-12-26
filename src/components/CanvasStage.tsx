import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  Eye,
  EyeOff,
  Maximize2,
  Minus,
  Plus,
  Sparkles,
  SplitSquareHorizontal,
  Upload,
} from 'lucide-react'
import type { AdjustmentConfig, GridConfig, ImageAsset } from '../types'
import { renderPhotoWithGrid } from '../utils/canvasRenderer'
import { formatAspectRatio } from '../utils/gridMath'

interface CanvasStageProps {
  asset: ImageAsset | null
  gridConfig: GridConfig
  adjustments: AdjustmentConfig
  showGrid: boolean
  isComparing: boolean
  isDragOver: boolean
  isLoading: boolean
  onToggleGrid: () => void
  onCompareStart: () => void
  onCompareEnd: () => void
  onTriggerUpload: () => void
  onLoadSample: () => void
}

interface ViewTransform {
  zoom: number
  panX: number
  panY: number
}

const MIN_ZOOM = 0.4
const MAX_ZOOM = 8

function clampZoom(z: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z))
}

function getTouchDistance(a: React.Touch, b: React.Touch): number {
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
}

export const CanvasStage: React.FC<CanvasStageProps> = ({
  asset,
  gridConfig,
  adjustments,
  showGrid,
  isComparing,
  isDragOver,
  isLoading,
  onToggleGrid,
  onCompareStart,
  onCompareEnd,
  onTriggerUpload,
  onLoadSample,
}) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
    width: 800,
    height: 600,
  })
  const [transform, setTransform] = useState<ViewTransform>({ zoom: 1, panX: 0, panY: 0 })
  const [isPanning, setIsPanning] = useState(false)

  // Refs for smooth pointer/touch gestures without stale closures
  const transformRef = useRef(transform)
  useEffect(() => {
    transformRef.current = transform
  }, [transform])
  const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null)
  const pinchRef = useRef<{ dist: number; zoom: number } | null>(null)
  const rafRef = useRef<number | null>(null)

  // Observe stage container dimensions for responsive fit calculation
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const updateSize = () => {
      const rect = el.getBoundingClientRect()
      setContainerSize({ width: rect.width, height: rect.height })
    }
    updateSize()
    const observer = new ResizeObserver(updateSize)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Compute CSS fit size inside stage with breathing room for floating bottom bar
  const fitSize = React.useMemo(() => {
    if (!asset) return { width: 0, height: 0, scale: 1 }
    const padX = containerSize.width < 640 ? 24 : 56
    const padTop = containerSize.height < 500 ? 18 : 34
    const padBottom = containerSize.height < 500 ? 60 : 82
    const availW = Math.max(120, containerSize.width - padX)
    const availH = Math.max(120, containerSize.height - padTop - padBottom)
    const scale = Math.min(availW / asset.width, availH / asset.height)
    return {
      width: Math.max(1, Math.round(asset.width * scale)),
      height: Math.max(1, Math.round(asset.height * scale)),
      scale,
    }
  }, [asset, containerSize])

  // Effective display zoom percentage relative to the fit frame (100% = fitted nicely)
  const zoomPercent = Math.round(transform.zoom * 100)

  const handleResetView = useCallback(() => {
    setTransform({ zoom: 1, panX: 0, panY: 0 })
  }, [])

  const handleZoomBy = useCallback((factor: number) => {
    setTransform((prev) => {
      const nextZoom = clampZoom(prev.zoom * factor)
      if (nextZoom <= 1.01) {
        return { zoom: nextZoom, panX: prev.panX * 0.5, panY: prev.panY * 0.5 }
      }
      return { ...prev, zoom: nextZoom }
    })
  }, [])

  // Render preview canvas with requestAnimationFrame throttling
  useEffect(() => {
    if (!asset) return
    const canvas = canvasRef.current
    if (!canvas) return

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
    }

    rafRef.current = requestAnimationFrame(() => {
      const targetW = asset.previewWidth
      const targetH = asset.previewHeight

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW
        canvas.height = targetH
      }

      const ctx = canvas.getContext('2d')
      if (!ctx) return

      renderPhotoWithGrid(ctx, asset.previewCanvas, targetW, targetH, gridConfig, adjustments, {
        showOverlay: showGrid && !isComparing,
        applyAdjustments: !isComparing,
      })
      rafRef.current = null
    })

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
      }
    }
  }, [asset, gridConfig, adjustments, showGrid, isComparing])

  // Attach non-passive wheel listener for smooth cursor-centered zoom
  useEffect(() => {
    const el = containerRef.current
    if (!el || !asset) return

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const pointerX = e.clientX - rect.left - rect.width / 2
      const pointerY = e.clientY - rect.top - rect.height / 2

      // Trackpad pinch sets ctrlKey with finer deltaY
      const sensitivity = e.ctrlKey ? 0.008 : 0.0018
      const factor = Math.exp(-e.deltaY * sensitivity)

      setTransform((prev) => {
        const nextZoom = clampZoom(prev.zoom * factor)
        const ratio = nextZoom / prev.zoom
        const nextPanX = pointerX - (pointerX - prev.panX) * ratio
        const nextPanY = pointerY - (pointerY - prev.panY) * ratio
        if (Math.abs(nextZoom - 1) < 0.02 && nextZoom <= 1.02) {
          return { zoom: 1, panX: 0, panY: 0 }
        }
        return { zoom: nextZoom, panX: nextPanX, panY: nextPanY }
      })
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [asset])

  // Keyboard shortcuts for zoom fit/in/out
  useEffect(() => {
    if (!asset) return
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return
      }
      if (e.key === '0') {
        handleResetView()
      } else if (e.key === '+' || e.key === '=') {
        handleZoomBy(1.25)
      } else if (e.key === '-' || e.key === '_') {
        handleZoomBy(0.8)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [asset, handleResetView, handleZoomBy])

  // Pointer drag pan
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!asset || e.button !== 0) return
    // Do not start pan when interacting with floating toolbar buttons
    if ((e.target as HTMLElement).closest('button')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: transformRef.current.panX,
      panY: transformRef.current.panY,
    }
    setIsPanning(true)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!panStartRef.current || pinchRef.current) return
    const dx = e.clientX - panStartRef.current.x
    const dy = e.clientY - panStartRef.current.y
    setTransform((prev) => ({
      ...prev,
      panX: panStartRef.current ? panStartRef.current.panX + dx : prev.panX,
      panY: panStartRef.current ? panStartRef.current.panY + dy : prev.panY,
    }))
  }

  const handlePointerUp = () => {
    panStartRef.current = null
    setIsPanning(false)
  }

  // Touch pinch-to-zoom handlers
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      panStartRef.current = null
      pinchRef.current = {
        dist: getTouchDistance(e.touches[0], e.touches[1]),
        zoom: transformRef.current.zoom,
      }
    }
  }

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchRef.current) {
      const currentDist = getTouchDistance(e.touches[0], e.touches[1])
      if (pinchRef.current.dist > 0) {
        const nextZoom = clampZoom(pinchRef.current.zoom * (currentDist / pinchRef.current.dist))
        setTransform((prev) => ({ ...prev, zoom: nextZoom }))
      }
    }
  }

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchRef.current = null
    }
  }

  const handleDoubleClick = () => {
    if (!asset) return
    setTransform((prev) =>
      prev.zoom > 1.15 ? { zoom: 1, panX: 0, panY: 0 } : { zoom: 2, panX: 0, panY: 0 }
    )
  }

  return (
    <section
      ref={containerRef}
      aria-label="Canvas preview workspace"
      onPointerDown={asset ? handlePointerDown : undefined}
      onPointerMove={asset ? handlePointerMove : undefined}
      onPointerUp={asset ? handlePointerUp : undefined}
      onPointerCancel={asset ? handlePointerUp : undefined}
      onTouchStart={asset ? handleTouchStart : undefined}
      onTouchMove={asset ? handleTouchMove : undefined}
      onTouchEnd={asset ? handleTouchEnd : undefined}
      onDoubleClick={asset ? handleDoubleClick : undefined}
      className={`studio-stage-bg relative flex-1 min-w-0 min-h-0 overflow-hidden select-none flex items-center justify-center ${
        asset ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : ''
      }`}
      style={{ touchAction: 'none' }}
    >
      {/* Active Drag & Drop Overlay */}
      {isDragOver && (
        <div className="pointer-events-none absolute inset-3 z-40 rounded-xl border-2 border-dashed border-[#d99b43] bg-[#0c0d0f]/82 backdrop-blur-sm flex flex-col items-center justify-center gap-2.5">
          <div className="w-12 h-12 rounded-full bg-[#d99b43]/15 border border-[#d99b43]/40 flex items-center justify-center">
            <Upload className="w-5 h-5 text-[#e4ab59]" />
          </div>
          <p className="text-sm font-semibold text-[#f3f1ed]">Drop image to open in studio</p>
          <p className="text-xs text-[#9aa0ad]">PNG, JPG, or WebP · Processed locally</p>
        </div>
      )}

      {/* Empty State — Tactile Studio Mat */}
      {!asset ? (
        <div className="w-full max-w-md mx-4">
          <div
            role="button"
            tabIndex={0}
            id="dropzone-upload-card"
            onClick={onTriggerUpload}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onTriggerUpload()
              }
            }}
            className="group rounded-2xl border border-dashed border-white/[0.16] hover:border-[#d99b43]/60 bg-[#14161a]/80 hover:bg-[#171a1f] px-6 py-8 sm:px-8 sm:py-10 text-center transition-all duration-200 cursor-pointer shadow-2xl shadow-black/40"
          >
            {/* Preview framing icon */}
            <div className="mx-auto mb-4 w-12 h-12 rounded-xl bg-[#1b1e24] border border-white/[0.1] group-hover:border-[#d99b43]/45 flex items-center justify-center transition-colors">
              <Upload className="w-5 h-5 text-[#d99b43]" strokeWidth={1.9} />
            </div>

            <h2 className="text-base sm:text-lg font-semibold text-[#f3f1ed] tracking-tight">
              Drop a photo to frame your grid
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-[#9aa0ad] leading-relaxed">
              PNG, JPG, or WebP · Zero uploads, full-resolution export directly in your browser.
            </p>

            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                id="empty-upload-btn"
                type="button"
                disabled={isLoading}
                onClick={(e) => {
                  e.stopPropagation()
                  onTriggerUpload()
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-[#0c0d0f] bg-[#d99b43] hover:bg-[#e4ab59] transition-colors cursor-pointer disabled:opacity-60"
              >
                <Upload className="w-3.5 h-3.5" />
                Choose Photo
              </button>

              <button
                id="empty-sample-btn"
                type="button"
                disabled={isLoading}
                onClick={(e) => {
                  e.stopPropagation()
                  onLoadSample()
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-medium text-[#e4e6eb] bg-[#1f2229] hover:bg-[#282c36] border border-white/[0.12] transition-colors cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#d99b43]" />
                {isLoading ? 'Loading…' : 'Try Sample Photo'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Mobile Metadata Pill */}
          <div className="md:hidden absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#14161a]/88 backdrop-blur-md border border-white/[0.1] pointer-events-none">
            <span className="font-mono text-[10px] text-[#e4e6eb] tabular-nums">
              {asset.width}×{asset.height}
            </span>
            <span className="text-white/25">·</span>
            <span className="font-mono text-[10px] text-[#e4ab59] tabular-nums">
              {formatAspectRatio(asset.width, asset.height)}
            </span>
          </div>

          {/* Comparing Raw Original Indicator */}
          {isComparing && (
            <div className="absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#d99b43] text-[#0c0d0f] font-mono text-[11px] font-semibold tracking-wider uppercase shadow-lg pointer-events-none">
              <EyeOff className="w-3 h-3" />
              Original
            </div>
          )}

          {/* Transformed Canvas Container */}
          <div
            className="canvas-alpha-backdrop relative rounded-[2px] shadow-[0_24px_80px_rgba(0,0,0,0.65)] ring-1 ring-white/[0.08] will-change-transform"
            style={{
              width: `${fitSize.width}px`,
              height: `${fitSize.height}px`,
              transform: `translate3d(${transform.panX}px, ${transform.panY}px, 0) scale(${transform.zoom})`,
              transformOrigin: 'center center',
            }}
          >
            <canvas
              ref={canvasRef}
              id="grid-preview-canvas"
              className="block w-full h-full"
              style={{ imageRendering: transform.zoom >= 3 ? 'pixelated' : 'auto' }}
            />
          </div>

          {/* Floating Bottom Glass Control Bar */}
          <div
            className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2 py-1 rounded-full bg-[#14161a]/90 backdrop-blur-md border border-white/[0.11] shadow-[0_8px_32px_rgba(0,0,0,0.5)] max-w-[calc(100%-20px)]"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button
              id="zoom-out-btn"
              type="button"
              onClick={() => handleZoomBy(0.8)}
              aria-label="Zoom out"
              title="Zoom out (-)"
              className="w-7 h-7 rounded-full flex items-center justify-center text-[#b4b9c4] hover:text-[#f3f1ed] hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>

            <button
              id="zoom-reset-btn"
              type="button"
              onClick={handleResetView}
              title="Click to reset zoom & pan (0)"
              className="min-w-[46px] h-7 px-1.5 rounded-full font-mono text-[11px] font-medium text-[#e4e6eb] hover:bg-white/[0.08] tabular-nums transition-colors cursor-pointer"
            >
              {zoomPercent}%
            </button>

            <button
              id="zoom-in-btn"
              type="button"
              onClick={() => handleZoomBy(1.25)}
              aria-label="Zoom in"
              title="Zoom in (+)"
              className="w-7 h-7 rounded-full flex items-center justify-center text-[#b4b9c4] hover:text-[#f3f1ed] hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>

            <button
              id="zoom-fit-btn"
              type="button"
              onClick={handleResetView}
              aria-label="Fit image to screen"
              title="Fit to screen (0)"
              className="hidden sm:flex w-7 h-7 rounded-full items-center justify-center text-[#b4b9c4] hover:text-[#f3f1ed] hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" />
            </button>

            <div className="w-px h-4 bg-white/[0.12] mx-0.5 sm:mx-1" />

            {/* Toggle Grid Overlay Button */}
            <button
              id="toggle-grid-btn"
              type="button"
              onClick={onToggleGrid}
              title={showGrid ? 'Hide grid overlay (G)' : 'Show grid overlay (G)'}
              className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                showGrid
                  ? 'text-[#f3f1ed] bg-white/[0.08] hover:bg-white/[0.14]'
                  : 'text-[#8e94a2] hover:text-[#f3f1ed] hover:bg-white/[0.08]'
              }`}
            >
              {showGrid ? (
                <Eye className="w-3.5 h-3.5 text-[#d99b43]" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{showGrid ? 'Grid On' : 'Grid Off'}</span>
            </button>

            {/* Hold to Compare Original Before/After */}
            <button
              id="hold-compare-btn"
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation()
                onCompareStart()
              }}
              onPointerUp={onCompareEnd}
              onPointerLeave={onCompareEnd}
              onPointerCancel={onCompareEnd}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault()
                  onCompareStart()
                }
              }}
              onKeyUp={onCompareEnd}
              title="Press & hold to view original photo (Space)"
              className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap select-none ${
                isComparing
                  ? 'bg-[#d99b43] text-[#0c0d0f]'
                  : 'text-[#d0d3da] hover:text-[#f3f1ed] hover:bg-white/[0.08]'
              }`}
            >
              <SplitSquareHorizontal className="w-3.5 h-3.5" />
              <span>Hold Compare</span>
            </button>
          </div>
        </>
      )}
    </section>
  )
}
