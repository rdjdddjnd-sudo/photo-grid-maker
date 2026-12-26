import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Contrast,
  Download,
  Grid3x3,
  LayoutGrid,
  Palette,
  X,
} from 'lucide-react'
import { CanvasStage } from './components/CanvasStage'
import { ControlPanel } from './components/ControlPanel'
import { StudioHeader } from './components/StudioHeader'
import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_EXPORT_CONFIG,
  DEFAULT_GRID_CONFIG,
  type AdjustmentConfig,
  type ExportConfig,
  type GridConfig,
  type GridPresetId,
  type ImageAsset,
  type MobileTab,
} from './types'
import {
  clampGridCount,
  computeSquareCols,
  computeSquareRows,
} from './utils/gridMath'
import {
  exportFullImage,
  exportSplitTilesZip,
  loadImageFromFile,
  loadSampleImage,
  type SplitProgress,
} from './utils/imageExport'

interface ToastState {
  id: number
  kind: 'success' | 'error'
  message: string
}

const MOBILE_TABS: Array<{ id: MobileTab; label: string; icon: React.ReactNode }> = [
  { id: 'presets', label: 'Presets', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
  { id: 'grid', label: 'Grid', icon: <Grid3x3 className="w-3.5 h-3.5" /> },
  { id: 'style', label: 'Style', icon: <Palette className="w-3.5 h-3.5" /> },
  { id: 'draw', label: 'Draw', icon: <Contrast className="w-3.5 h-3.5" /> },
  { id: 'export', label: 'Export', icon: <Download className="w-3.5 h-3.5" /> },
]

function revokeAssetUrl(asset: ImageAsset | null): void {
  if (asset?.objectUrl) {
    URL.revokeObjectURL(asset.objectUrl)
  }
}

export function App() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dragDepthRef = useRef(0)
  const toastTimerRef = useRef<number | null>(null)

  const [asset, setAsset] = useState<ImageAsset | null>(null)
  const [gridConfig, setGridConfig] = useState<GridConfig>(DEFAULT_GRID_CONFIG)
  const [adjustments, setAdjustments] = useState<AdjustmentConfig>(DEFAULT_ADJUSTMENTS)
  const [exportConfig, setExportConfig] = useState<ExportConfig>(DEFAULT_EXPORT_CONFIG)

  const [showGrid, setShowGrid] = useState(true)
  const [isComparing, setIsComparing] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [activeMobileTab, setActiveMobileTab] = useState<MobileTab>('presets')
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  )

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const [isDragOver, setIsDragOver] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [splitProgress, setSplitProgress] = useState<SplitProgress | null>(null)
  const [toast, setToast] = useState<ToastState | null>(null)

  const showToast = useCallback((kind: 'success' | 'error', message: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }
    setToast({ id: Date.now(), kind, message })
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null)
      toastTimerRef.current = null
    }, 3600)
  }, [])

  // Cleanup object URLs and toast timer on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current)
      }
    }
  }, [])

  const applyNewAsset = useCallback((next: ImageAsset) => {
    setAsset((prev) => {
      revokeAssetUrl(prev)
      return next
    })
    setShowGrid(true)
    setIsComparing(false)
    // Keep square-cell ratio aligned if artist/square lock is already enabled
    setGridConfig((prev) => {
      if (!prev.lockSquareCells) return prev
      return {
        ...prev,
        rows: computeSquareRows(prev.cols, next.width, next.height),
      }
    })
  }, [])

  const handleFileImport = useCallback(
    async (file: File) => {
      setIsLoading(true)
      try {
        const loaded = await loadImageFromFile(file)
        applyNewAsset(loaded)
        showToast('success', `Loaded ${loaded.name} (${loaded.width}×${loaded.height})`)
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'Could not load the selected image.'
        )
      } finally {
        setIsLoading(false)
      }
    },
    [applyNewAsset, showToast]
  )

  const handleLoadSample = useCallback(async () => {
    setIsLoading(true)
    try {
      const sample = await loadSampleImage()
      applyNewAsset(sample)
      showToast('success', 'Loaded sample courtyard study photo')
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to load sample photo.'
      )
    } finally {
      setIsLoading(false)
    }
  }, [applyNewAsset, showToast])

  const handleTriggerUpload = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      void handleFileImport(file)
    }
    e.target.value = ''
  }

  const handleResetPhoto = useCallback(() => {
    setAsset((prev) => {
      revokeAssetUrl(prev)
      return null
    })
    setGridConfig(DEFAULT_GRID_CONFIG)
    setAdjustments(DEFAULT_ADJUSTMENTS)
    setShowGrid(true)
    setIsComparing(false)
    setSplitProgress(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [])

  // Global drag & drop listeners so users can drop anywhere on the studio window
  useEffect(() => {
    const hasFiles = (e: DragEvent) =>
      Boolean(e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files'))

    const onDragEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      dragDepthRef.current += 1
      setIsDragOver(true)
    }
    const onDragOver = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy'
      }
    }
    const onDragLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
      if (dragDepthRef.current === 0) {
        setIsDragOver(false)
      }
    }
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      dragDepthRef.current = 0
      setIsDragOver(false)
      const file = e.dataTransfer?.files?.[0]
      if (file) {
        void handleFileImport(file)
      }
    }

    window.addEventListener('dragenter', onDragEnter)
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragenter', onDragEnter)
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('dragleave', onDragLeave)
      window.removeEventListener('drop', onDrop)
    }
  }, [handleFileImport])

  // Keyboard shortcuts: G toggles grid, Space holds Before/After compare
  useEffect(() => {
    if (!asset) return

    const isEditable = (target: EventTarget | null): boolean => {
      const el = target as HTMLElement | null
      if (!el) return false
      return (
        el.tagName === 'INPUT' ||
        el.tagName === 'TEXTAREA' ||
        el.tagName === 'SELECT' ||
        el.isContentEditable
      )
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditable(e.target)) return
      if (e.key === 'g' || e.key === 'G') {
        e.preventDefault()
        setShowGrid((prev) => !prev)
      } else if (e.code === 'Space' && !e.repeat) {
        // Skip hijacking spacebar when a button is explicitly focused
        if ((e.target as HTMLElement | null)?.tagName === 'BUTTON') return
        e.preventDefault()
        setIsComparing(true)
      }
    }

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsComparing(false)
      }
    }

    const onBlur = () => setIsComparing(false)

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [asset])

  const handleSelectPreset = useCallback(
    (preset: Exclude<GridPresetId, 'custom'>) => {
      setShowGrid(true)
      setGridConfig((prev) => {
        if (preset === 'thirds') {
          return {
            ...prev,
            preset: 'thirds',
            rows: 3,
            cols: 3,
            lockSquareCells: false,
            showDiagonals: false,
            showHarmonicDiagonals: false,
            showLabels: false,
            showOuterBorder: false,
            showNodeDots: true,
          }
        }
        if (preset === 'phi') {
          return {
            ...prev,
            preset: 'phi',
            rows: 3,
            cols: 3,
            lockSquareCells: false,
            showDiagonals: false,
            showHarmonicDiagonals: false,
            showLabels: false,
            showOuterBorder: false,
            showNodeDots: true,
          }
        }
        if (preset === 'diagonal') {
          return {
            ...prev,
            preset: 'diagonal',
            rows: 1,
            cols: 1,
            lockSquareCells: false,
            showDiagonals: true,
            showHarmonicDiagonals: true,
            showLabels: false,
            showOuterBorder: false,
            showNodeDots: false,
          }
        }
        // Artist Drawing Grid with square cells and labeled rows A.. & columns 1..
        const cols = 6
        const rows = asset ? computeSquareRows(cols, asset.width, asset.height) : 5
        return {
          ...prev,
          preset: 'artist',
          cols,
          rows,
          lockSquareCells: true,
          showDiagonals: false,
          showHarmonicDiagonals: false,
          showLabels: true,
          showOuterBorder: true,
          showNodeDots: false,
        }
      })
    },
    [asset]
  )

  const handleUpdateGrid = useCallback((patch: Partial<GridConfig>) => {
    setShowGrid(true)
    setGridConfig((prev) => ({ ...prev, ...patch }))
  }, [])

  const handleChangeRows = useCallback(
    (nextRowsRaw: number) => {
      const nextRows = clampGridCount(nextRowsRaw)
      setShowGrid(true)
      setGridConfig((prev) => {
        const nextCols =
          prev.lockSquareCells && asset
            ? computeSquareCols(nextRows, asset.width, asset.height)
            : prev.cols
        return {
          ...prev,
          preset: prev.preset === 'phi' ? 'custom' : prev.preset === 'artist' ? 'artist' : 'custom',
          rows: nextRows,
          cols: nextCols,
        }
      })
    },
    [asset]
  )

  const handleChangeCols = useCallback(
    (nextColsRaw: number) => {
      const nextCols = clampGridCount(nextColsRaw)
      setShowGrid(true)
      setGridConfig((prev) => {
        const nextRows =
          prev.lockSquareCells && asset
            ? computeSquareRows(nextCols, asset.width, asset.height)
            : prev.rows
        return {
          ...prev,
          preset: prev.preset === 'phi' ? 'custom' : prev.preset === 'artist' ? 'artist' : 'custom',
          cols: nextCols,
          rows: nextRows,
        }
      })
    },
    [asset]
  )

  const handleToggleSquareLock = useCallback(
    (locked: boolean) => {
      setShowGrid(true)
      setGridConfig((prev) => {
        if (!locked || !asset) {
          return { ...prev, lockSquareCells: locked }
        }
        return {
          ...prev,
          preset: prev.preset === 'phi' ? 'custom' : prev.preset,
          lockSquareCells: true,
          rows: computeSquareRows(prev.cols, asset.width, asset.height),
        }
      })
    },
    [asset]
  )

  const handleUpdateAdjustments = useCallback((patch: Partial<AdjustmentConfig>) => {
    setAdjustments((prev) => ({ ...prev, ...patch }))
  }, [])

  const handleResetAdjustments = useCallback(() => {
    setAdjustments(DEFAULT_ADJUSTMENTS)
  }, [])

  const handleUpdateExport = useCallback((patch: Partial<ExportConfig>) => {
    setExportConfig((prev) => ({ ...prev, ...patch }))
  }, [])

  const handleExportFull = useCallback(async () => {
    if (!asset || isExporting) return
    setIsExporting(true)
    try {
      const result = await exportFullImage(asset, gridConfig, adjustments, exportConfig, showGrid)
      showToast(
        'success',
        `Exported ${result.filename} at full ${result.width}×${result.height} px`
      )
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Export failed.')
    } finally {
      setIsExporting(false)
    }
  }, [asset, isExporting, gridConfig, adjustments, exportConfig, showGrid, showToast])

  const handleSplitZip = useCallback(async () => {
    if (!asset || isExporting) return
    setIsExporting(true)
    setSplitProgress({ phase: 'slicing', current: 0, total: gridConfig.rows * gridConfig.cols })
    try {
      const result = await exportSplitTilesZip(
        asset,
        gridConfig,
        adjustments,
        exportConfig,
        (progress) => setSplitProgress(progress)
      )
      showToast(
        'success',
        `Downloaded ${result.filename} (${result.tileCount} full-res tiles)`
      )
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Tile split failed.')
    } finally {
      setIsExporting(false)
      setSplitProgress(null)
    }
  }, [asset, isExporting, gridConfig, adjustments, exportConfig, showToast])

  return (
    <div className="h-dvh w-screen overflow-hidden flex flex-col bg-[#0c0d0f] text-[#f3f1ed]">
      {/* Hidden local file picker input */}
      <input
        ref={fileInputRef}
        id="photo-file-input"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleFileInputChange}
        className="hidden"
      />

      <StudioHeader
        asset={asset}
        sidebarOpen={sidebarOpen}
        isLoading={isLoading}
        onToggleSidebar={() => setSidebarOpen((open) => !open)}
        onLoadSample={() => void handleLoadSample()}
        onTriggerUpload={handleTriggerUpload}
        onResetPhoto={handleResetPhoto}
      />

      {/* Main Responsive Workspace: Desktop split | Mobile/Tablet stacked */}
      <main className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Canvas Preview Stage */}
        <div className="flex-1 lg:flex-1 min-h-[44dvh] max-h-[54dvh] lg:max-h-none flex flex-col min-w-0 relative">
          <CanvasStage
            key={asset?.objectUrl ?? (asset?.isSample ? 'sample-demo' : 'no-asset')}
            asset={asset}
            gridConfig={gridConfig}
            adjustments={adjustments}
            showGrid={showGrid}
            isComparing={isComparing}
            isDragOver={isDragOver}
            isLoading={isLoading}
            onToggleGrid={() => setShowGrid((prev) => !prev)}
            onCompareStart={() => setIsComparing(true)}
            onCompareEnd={() => setIsComparing(false)}
            onTriggerUpload={handleTriggerUpload}
            onLoadSample={() => void handleLoadSample()}
          />
        </div>

        {/* Desktop Collapsible Scrollable Right Control Sidebar */}
        {isDesktop ? (
          <aside
            aria-label="Grid controls sidebar"
            className={`flex flex-col shrink-0 bg-[#14161a] border-l border-white/[0.08] overflow-hidden transition-[width,opacity] duration-200 ease-out ${
              sidebarOpen ? 'w-[328px] opacity-100' : 'w-0 opacity-0 border-l-0 pointer-events-none'
            }`}
          >
            <div className="studio-scroll flex-1 overflow-y-auto w-[328px]">
              <ControlPanel
                asset={asset}
                gridConfig={gridConfig}
                adjustments={adjustments}
                exportConfig={exportConfig}
                isExporting={isExporting}
                splitProgress={splitProgress}
                activeMobileTab={activeMobileTab}
                mode="desktop"
                onSelectPreset={handleSelectPreset}
                onUpdateGrid={handleUpdateGrid}
                onChangeRows={handleChangeRows}
                onChangeCols={handleChangeCols}
                onToggleSquareLock={handleToggleSquareLock}
                onUpdateAdjustments={handleUpdateAdjustments}
                onResetAdjustments={handleResetAdjustments}
                onUpdateExport={handleUpdateExport}
                onExportFull={() => void handleExportFull()}
                onSplitZip={() => void handleSplitZip()}
              />
            </div>
          </aside>
        ) : (
          /* Mobile / Tablet Stacked Tabbed Control Tray */
          <aside
            aria-label="Mobile grid controls"
            className="flex flex-col flex-1 min-h-0 bg-[#14161a] border-t border-white/[0.09]"
          >
            {/* Tab Strip */}
            <nav
              role="tablist"
              aria-label="Control categories"
              className="grid grid-cols-5 shrink-0 border-b border-white/[0.08] bg-[#111317]"
            >
              {MOBILE_TABS.map((tab) => {
                const active = activeMobileTab === tab.id
                return (
                  <button
                    key={tab.id}
                    id={`mobile-tab-${tab.id}`}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setActiveMobileTab(tab.id)}
                    className={`relative flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
                      active ? 'text-[#e4ab59]' : 'text-[#8c92a0] hover:text-[#d0d3da]'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                    {active && (
                      <span className="absolute bottom-0 inset-x-3 h-[2px] rounded-full bg-[#d99b43]" />
                    )}
                  </button>
                )
              })}
            </nav>

            {/* Active Tab Content */}
            <div className="studio-scroll flex-1 overflow-y-auto pb-4">
              <ControlPanel
                asset={asset}
                gridConfig={gridConfig}
                adjustments={adjustments}
                exportConfig={exportConfig}
                isExporting={isExporting}
                splitProgress={splitProgress}
                activeMobileTab={activeMobileTab}
                mode="mobile"
                onSelectPreset={handleSelectPreset}
                onUpdateGrid={handleUpdateGrid}
                onChangeRows={handleChangeRows}
                onChangeCols={handleChangeCols}
                onToggleSquareLock={handleToggleSquareLock}
                onUpdateAdjustments={handleUpdateAdjustments}
                onResetAdjustments={handleResetAdjustments}
                onUpdateExport={handleUpdateExport}
                onExportFull={() => void handleExportFull()}
                onSplitZip={() => void handleSplitZip()}
              />
            </div>
          </aside>
        )}
      </main>

      {/* Non-intrusive Studio Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed z-50 top-[64px] left-1/2 -translate-x-1/2 lg:left-4 lg:translate-x-0 flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border shadow-2xl backdrop-blur-md max-w-[calc(100vw-24px)] ${
            toast.kind === 'success'
              ? 'bg-[#171b20]/95 border-emerald-500/35 text-[#f3f1ed]'
              : 'bg-[#201618]/95 border-red-500/40 text-[#fde8e8]'
          }`}
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          )}
          <span className="text-xs font-medium leading-snug">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="ml-1 text-[#8c92a0] hover:text-[#f3f1ed] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  )
}

export default App
