import { useEffect, useRef } from 'react'
import type { CanvasTheme } from '../types'
import { defaultOptions, renderThemeToCanvas } from '../data/canvasThemes'

/**
 * Renders a live preview of a canvas theme. The exact same texture
 * generator that draws the studio surface is used here, so the preview is
 * an honest representation rather than a stand-in.
 */
export function ThemePreview({
  theme,
  options,
  width = 480,
  height = 320,
  className = '',
}: {
  theme: CanvasTheme
  options?: Record<string, string>
  width?: number
  height?: number
  className?: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    renderThemeToCanvas(canvas, theme, width, height, options ?? defaultOptions(theme), 1337)
  }, [theme, options, width, height])

  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      className={`block h-full w-full object-cover ${className}`}
      style={{ imageRendering: 'auto' }}
    />
  )
}
