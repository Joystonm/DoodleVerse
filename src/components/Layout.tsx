import { AnimatePresence, motion } from 'framer-motion'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { GalleryVerticalEnd, Images, LayoutGrid, Settings, Sparkles, Trophy } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useStudio } from '../state/StudioContext'
import { SettingsSheet } from './SettingsSheet'

const NAV = [
  { to: '/', label: 'Home', icon: Sparkles, end: true },
  { to: '/canvas', label: 'Canvases', icon: LayoutGrid, end: false },
  { to: '/challenges', label: 'Challenges', icon: Trophy, end: false },
  { to: '/gallery', label: 'Gallery', icon: Images, end: false },
]

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="group flex items-center gap-2.5">
      <span className="relative grid h-8 w-8 place-items-center overflow-hidden rounded-[10px] bg-canvas-900 text-canvas-50">
        <span className="absolute -right-1 -top-1 h-4 w-4 rounded-full bg-ember-500 transition-transform duration-300 group-hover:scale-150" />
        <GalleryVerticalEnd size={16} className="relative" strokeWidth={2.2} />
      </span>
      {!compact && (
        <span className="font-display text-[19px] leading-none tracking-tight text-canvas-900">
          Doodle<span className="text-ember-600">Verse</span>
        </span>
      )}
    </Link>
  )
}

export function Layout({ children }: { children: ReactNode }) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const { toast } = useStudio()
  const location = useLocation()
  const mainRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const open = () => setSettingsOpen(true)
    window.addEventListener('dv:settings', open)
    return () => window.removeEventListener('dv:settings', open)
  }, [])

  useEffect(() => {
    // <main> is the scroll container, not the window.
    mainRef.current?.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [location.pathname])

  const isStudio = location.pathname.startsWith('/studio')

  return (
    // A fixed viewport-height shell: the header stays put and <main> is the
    // only thing that scrolls. That is what lets the studio fill the screen
    // without the whole page growing underneath it.
    <div className="flex h-dvh flex-col overflow-hidden bg-canvas-50">
      <header className="z-40 shrink-0 border-b border-canvas-200/80 bg-canvas-50/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6">
          <Logo />

          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'bg-canvas-900 text-canvas-50'
                      : 'text-canvas-600 hover:bg-canvas-100 hover:text-canvas-900'
                  }`
                }
              >
                <item.icon size={14} strokeWidth={2.2} />
                {item.label}
              </NavLink>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-canvas-200 bg-white px-3 text-[13px] font-medium text-canvas-700 transition-colors hover:border-canvas-300 hover:text-canvas-900"
          >
            <Settings size={14} strokeWidth={2.2} />
            <span className="hidden sm:inline">Settings</span>
          </button>
        </div>

        {/* Mobile nav */}
        <div className="flex items-center gap-0.5 overflow-x-auto border-t border-canvas-200/70 px-3 py-1.5 no-scrollbar md:hidden">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-[12.5px] font-medium transition-colors ${
                  isActive ? 'bg-canvas-900 text-canvas-50' : 'text-canvas-600'
                }`
              }
            >
              <item.icon size={14} strokeWidth={2.2} />
              {item.label}
            </NavLink>
          ))}
        </div>
      </header>

      <main
        ref={mainRef}
        className={`flex-1 min-h-0 ${isStudio ? 'overflow-y-auto lg:overflow-hidden' : 'overflow-y-auto'}`}
      >
        {children}
      </main>

      {/* The studio owns the full viewport height — a footer here would push
          the workspace out of view and force the page to scroll. */}
      <footer
        className={`shrink-0 border-t border-canvas-200 bg-canvas-100/60 ${
          isStudio ? 'hidden' : ''
        }`}
      >
        <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-3 px-4 py-8 text-[13px] text-canvas-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2.5">
            <Logo compact />
            <span>Draw it. Transform it. Masterpiece.</span>
          </div>
          <p className="text-xs text-canvas-400">
            Powered by MiniMax image generation · Everything stays in your browser
          </p>
        </div>
      </footer>

      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-canvas-900 px-4 py-2.5 text-[13px] font-medium text-canvas-50 shadow-float"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
