import React from 'react'
import {
  Grid3x3,
  ImagePlus,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
import type { ImageAsset } from '../types'
import { formatAspectRatio, formatFileSize } from '../utils/gridMath'

interface StudioHeaderProps {
  asset: ImageAsset | null
  sidebarOpen: boolean
  isLoading: boolean
  onToggleSidebar: () => void
  onLoadSample: () => void
  onTriggerUpload: () => void
  onResetPhoto: () => void
}

export const StudioHeader: React.FC<StudioHeaderProps> = ({
  asset,
  sidebarOpen,
  isLoading,
  onToggleSidebar,
  onLoadSample,
  onTriggerUpload,
  onResetPhoto,
}) => {
  const aspectLabel = asset ? formatAspectRatio(asset.width, asset.height) : null
  const fileSizeLabel = asset ? formatFileSize(asset.fileSizeBytes) : null

  return (
    <header className="h-[52px] shrink-0 flex items-center justify-between gap-3 px-3 sm:px-4 bg-[#14161a] border-b border-white/[0.08] z-20">
      {/* Left: Brand Identity */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-7 h-7 rounded-md bg-[#1f2229] border border-white/[0.12] flex items-center justify-center shrink-0">
          <Grid3x3 className="w-4 h-4 text-[#d99b43]" strokeWidth={2.2} />
        </div>
        <div className="flex items-baseline gap-2 min-w-0">
          <h1 className="text-sm font-semibold tracking-tight text-[#f3f1ed] whitespace-nowrap">
            Gridline Studio
          </h1>
          <span className="hidden xl:inline-block text-[11px] text-[#7c8290] font-medium whitespace-nowrap">
            Local Canvas
          </span>
        </div>

        {/* Active Image Metadata Chip */}
        {asset && (
          <div className="hidden md:flex items-center gap-2 ml-3 pl-3 border-l border-white/[0.09] min-w-0">
            <span
              className="text-xs font-medium text-[#d6d9e0] truncate max-w-[170px]"
              title={asset.name}
            >
              {asset.name}
            </span>
            <span className="inline-flex items-center rounded bg-[#1b1e24] border border-white/[0.07] px-1.5 py-0.5 font-mono text-[11px] text-[#b4b9c4] tabular-nums whitespace-nowrap">
              {asset.width}×{asset.height}
            </span>
            <span className="inline-flex items-center rounded bg-[#d99b43]/12 border border-[#d99b43]/25 px-1.5 py-0.5 font-mono text-[11px] text-[#e4ab59] tabular-nums whitespace-nowrap">
              {aspectLabel}
            </span>
            {fileSizeLabel && (
              <span className="hidden lg:inline font-mono text-[11px] text-[#7c8290] tabular-nums whitespace-nowrap">
                {fileSizeLabel}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Right: Studio Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {!asset ? (
          <button
            id="header-sample-btn"
            type="button"
            disabled={isLoading}
            onClick={onLoadSample}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#e4e6eb] bg-[#1b1e24] hover:bg-[#242830] border border-white/[0.1] transition-colors cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#d99b43]" />
            <span className="hidden sm:inline">Sample Demo</span>
            <span className="sm:hidden">Sample</span>
          </button>
        ) : (
          <>
            <button
              id="header-new-photo-btn"
              type="button"
              onClick={onTriggerUpload}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#d6d9e0] bg-[#1b1e24] hover:bg-[#242830] border border-white/[0.09] transition-colors cursor-pointer"
              title="Open another photo"
            >
              <ImagePlus className="w-3.5 h-3.5 text-[#9aa0ad]" />
              <span>Open</span>
            </button>
            <button
              id="header-reset-btn"
              type="button"
              onClick={onResetPhoto}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#e4e6eb] bg-[#1b1e24] hover:bg-[#242830] border border-white/[0.1] transition-colors cursor-pointer"
              title="Reset / New Photo"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#d99b43]" />
              <span className="hidden sm:inline">Reset / New Photo</span>
              <span className="sm:hidden">Reset</span>
            </button>
          </>
        )}

        {/* Desktop collapsible sidebar toggle */}
        <button
          id="toggle-sidebar-btn"
          type="button"
          onClick={onToggleSidebar}
          aria-label={sidebarOpen ? 'Collapse controls sidebar' : 'Expand controls sidebar'}
          title={sidebarOpen ? 'Collapse controls' : 'Expand controls'}
          className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-md text-[#9aa0ad] hover:text-[#f3f1ed] bg-transparent hover:bg-[#1f2229] border border-transparent hover:border-white/[0.09] transition-colors cursor-pointer"
        >
          {sidebarOpen ? (
            <PanelRightClose className="w-4 h-4" />
          ) : (
            <PanelRightOpen className="w-4 h-4" />
          )}
        </button>
      </div>
    </header>
  )
}
