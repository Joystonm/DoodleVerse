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

export function Toolbar() {
  const { brush, setBrush, undo, redo, clearCanvas, canUndo, canRedo } = useStudio()

  const renderTool = (tool: ToolDef) => {
    const active = brush.tool === tool.id
    return (
      <button
        key={tool.id}
        type="button"
        onClick={() => setBrush({ tool: tool.id })}
        title={tool.label}
        aria-label={tool.label}
        aria-pressed={active}
        className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors duration-150 ${
          active
            ? 'bg-canvas-900 text-canvas-50 shadow-[0_4px_12px_-6px_rgba(30,26,21,0.6)]'
            : 'text-canvas-500 hover:bg-canvas-100 hover:text-canvas-900'
        }`}
      >
        <tool.icon size={17} strokeWidth={active ? 2.2 : 1.9} />
      </button>
    )
  }

  return (
    <div className="flex items-center gap-1">
      <div className="flex flex-wrap items-center gap-0.5">{DRAW_TOOLS.map(renderTool)}</div>

      <div className="mx-1.5 h-6 w-px bg-canvas-200" />

      <div className="flex items-center gap-0.5">{SHAPE_TOOLS.map(renderTool)}</div>

      <div className="mx-1.5 h-6 w-px bg-canvas-200" />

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
}
