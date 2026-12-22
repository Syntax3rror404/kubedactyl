import "@xterm/xterm/css/xterm.css"
import { useEffect, useRef } from "react"
import { FitAddon } from "@xterm/addon-fit"
import { Terminal as XTerm, type ITerminalOptions, type ITheme } from "@xterm/xterm"
import { toast } from "sonner"

import { useResolvedTheme } from "@/base/hooks/use-resolved-theme"

const dark: ITheme = {
  background: "#00000000",
  foreground: "#e4e4e7",
  cursor: "#e4e4e7",
  selectionBackground: "#3f3f4680",
  black: "#18181b",
  red: "#f87171",
  green: "#4ade80",
  yellow: "#facc15",
  blue: "#60a5fa",
  magenta: "#c084fc",
  cyan: "#22d3ee",
  white: "#e4e4e7",
  brightBlack: "#71717a",
  brightRed: "#fca5a5",
  brightGreen: "#86efac",
  brightYellow: "#fde047",
  brightBlue: "#93c5fd",
  brightMagenta: "#d8b4fe",
  brightCyan: "#67e8f9",
  brightWhite: "#fafafa",
}

const light: ITheme = {
  background: "#00000000",
  foreground: "#27272a",
  cursor: "#27272a",
  selectionBackground: "#a1a1aa55",
  black: "#27272a",
  red: "#dc2626",
  green: "#15803d",
  yellow: "#a16207",
  blue: "#1d4ed8",
  magenta: "#7e22ce",
  cyan: "#0e7490",
  white: "#52525b",
  brightBlack: "#71717a",
  brightRed: "#ef4444",
  brightGreen: "#16a34a",
  brightYellow: "#b45309",
  brightBlue: "#2563eb",
  brightMagenta: "#9333ea",
  brightCyan: "#0891b2",
  brightWhite: "#18181b",
}

const themes = { dark, light }

// xterm paints its viewport black by default; the card around it shows through instead.
const transparent = `.xterm .xterm-viewport, .xterm .xterm-screen { background-color: transparent !important; }`

/** Copies the selection on Ctrl/Cmd+C, which xterm would swallow as a terminal key. */
function copyOnKey(t: XTerm) {
  t.attachCustomKeyEventHandler((e) => {
    if (e.type !== "keydown" || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "c") return true
    if (!t.hasSelection()) return true
    if (navigator.clipboard) {
      e.preventDefault()
      navigator.clipboard.writeText(t.getSelection()).catch(() => toast.error("Could not copy the selection"))
    }
    // Without the Clipboard API (insecure context) fall through to the native copy event.
    return false
  })
}

/**
 * An xterm in the colors and the mono font of the page that fills its parent. connect gets the open terminal, writes
 * to it (or reads its keys and size) and returns how to stop; new options or another connect start a new terminal, so
 * keep both stable (a constant, useCallback).
 */
export function Terminal({
  options,
  connect,
}: {
  options: ITerminalOptions & { fontSize: number }
  connect: (terminal: XTerm) => () => void
}) {
  const el = useRef<HTMLDivElement>(null)
  const term = useRef<XTerm | null>(null)
  const theme = useResolvedTheme()

  useEffect(() => {
    // xterm measures the font itself, so it needs the font names, not the CSS variable.
    const fontFamily = getComputedStyle(document.documentElement).getPropertyValue("--font-mono").trim() || "monospace"
    const t = new XTerm({
      ...options,
      allowTransparency: true,
      fontFamily,
      theme: themes[document.documentElement.classList.contains("dark") ? "dark" : "light"],
    })
    const fit = new FitAddon()
    t.loadAddon(fit)
    t.open(el.current!)
    copyOnKey(t)
    term.current = t
    let disposed = false
    const refit = () => {
      try {
        if (!disposed) fit.fit()
      } catch {
        // The element is not visible yet.
      }
    }
    const resize = new ResizeObserver(refit)
    resize.observe(el.current!)
    // Rows counted before the mono font has loaded use the fallback font's line height: fit again once it is there.
    document.fonts.load(`${options.fontSize}px ${fontFamily}`).then(refit, refit)
    const disconnect = connect(t)
    return () => {
      disposed = true
      disconnect()
      resize.disconnect()
      t.dispose()
    }
  }, [options, connect])

  useEffect(() => {
    if (term.current) term.current.options.theme = themes[theme]
  }, [theme])

  return (
    <div ref={el} className="h-full w-full">
      <style href="terminal" precedence="default">
        {transparent}
      </style>
    </div>
  )
}
