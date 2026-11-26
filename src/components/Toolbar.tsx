import {
  Brush,
  Circle as CircleIcon,
  Eraser,
  Highlighter,
  Minus,
  Pencil,
  PenTool,
  Redo2,
  ScanLine,
  SprayCan,
  Square,
  Trash2,
  Undo2,
  Droplet,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ToolId } from '../types'
import { useStudio } from '../state/StudioContext'
import { IconButton } from './ui'

interface ToolDef {
  id: ToolId
  label: string
  icon: LucideIcon
  group: 'draw' | 'shape'
}

const DRAW_TOOLS: ToolDef[] = [
  { id: 'pencil', label: 'Pencil', icon: Pencil, group: 'draw' },
  { id: 'pen', label: 'Pen', icon: PenTool, group: 'draw' },
  { id: 'marker', label: 'Marker', icon: Highlighter, group: 'draw' },
  { id: 'brush', label: 'Brush', icon: Brush, group: 'draw' },
  { id: 'spray', label: 'Spray', icon: SprayCan, group: 'draw' },
  { id: 'watercolor', label: 'Watercolour', icon: Droplet, group: 'draw' },
  { id: 'chalk', label: 'Chalk', icon: ScanLine, group: 'draw' },
  { id: 'pixel', label: 'Pixel', icon: Square, group: 'draw' },
  { id: 'eraser', label: 'Eraser', icon: Eraser, group: 'draw' },
]

const SHAPE_TOOLS: ToolDef[] = [
  { id: 'line', label: 'Line', icon: Minus, group: 'shape' },
  { id: 'rect', label: 'Rectangle', icon: Square, group: 'shape' },
  { id: 'circle', label: 'Circle', icon: CircleIcon, group: 'shape' },
]

/**
 * The tool palette.
 *
 * `grid` is the desktop sidebar — a three-column grid so the nine drawing
 * tools fill three exact rows and the three shape tools fill one, which keeps
 * every icon on the same baseline. `strip` is the mobile layout: a single
 * horizontally scrollable row.
 */
export function Toolbar({ variant = 'grid' }: { variant?: 'grid' | 'strip' }) {
  const { brush, setBrush, undo, redo, clearCanvas, canUndo, canRedo } = useStudio()

  const toolButton = (tool: ToolDef) => {
    const active = brush.tool === tool.id
    // In the grid the button fills its track; in the strip it stays a fixed
    // square so the icons do not squash.
    const size = variant === 'strip' ? 'h-11 w-11 shrink-0' : 'h-11 w-full'
    return (
      <button
        key={tool.id}
        type="button"
        onClick={() => setBrush({ tool: tool.id })}
        title={tool.label}
        aria-label={tool.label}
        aria-pressed={active}
        className={`group relative grid place-items-center rounded-xl transition-colors duration-150 ${size} ${
          active
            ? 'bg-canvas-900 text-canvas-50 shadow-[0_4px_12px_-6px_rgba(30,26,21,0.6)]'
            : 'text-canvas-500 hover:bg-canvas-100 hover:text-canvas-900'
        }`}
      >
        <tool.icon size={18} strokeWidth={active ? 2.2 : 1.9} />
        {active && (
          <span className="absolute -left-px top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-ember-500" />
        )}
      </button>
    )
  }

  const history = (
    <div className="flex items-center gap-1">
      <IconButton label="Undo (Ctrl+Z)" size="sm" onClick={undo} disabled={!canUndo}>
        <Undo2 size={16} />
      </IconButton>
      <IconButton label="Redo (Ctrl+Shift+Z)" size="sm" onClick={redo} disabled={!canRedo}>
        <Redo2 size={16} />
      </IconButton>
      <IconButton label="Clear canvas" size="sm" variant="danger" onClick={clearCanvas}>
        <Trash2 size={16} />
      </IconButton>
    </div>
  )

  if (variant === 'strip') {
    return (
      // `w-0 min-w-full` keeps the strip's intrinsic width out of the layout:
      // without it the row's min-content width would widen the whole studio
      // column on narrow screens instead of scrolling inside the card.
      <div className="relative">
        <div className="flex w-0 min-w-full items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar">
          {DRAW_TOOLS.map(toolButton)}
          <span className="mx-1 h-6 w-px shrink-0 bg-canvas-200" />
          {SHAPE_TOOLS.map(toolButton)}
          <span className="mx-1 h-6 w-px shrink-0 bg-canvas-200" />
          {history}
        </div>
        {/* Fade the right edge so it is obvious the row continues. */}
        <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-white to-transparent" />
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-1.5">{DRAW_TOOLS.map(toolButton)}</div>

      <div className="flex items-center gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-canvas-400">
          Shapes
        </span>
        <span className="h-px flex-1 bg-canvas-200" />
      </div>

      <div className="grid grid-cols-3 gap-1.5">{SHAPE_TOOLS.map(toolButton)}</div>

      <div className="flex items-center gap-2 pt-0.5">
        <span className="h-px flex-1 bg-canvas-200" />
      </div>

      {history}
    </div>
  )
}
