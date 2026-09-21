import { useCallback, useRef, useState } from 'react'
import type { PanelImperativeHandle } from 'react-resizable-panels'

import { animateNumber } from '@/lib/animate'

// Sidebar widths in pixels - used by react-resizable-panels.
export const SIDEBAR_DEFAULT_SIZE = 288
export const SIDEBAR_MIN_SIZE = 200
export const SIDEBAR_MAX_SIZE = 480
// Drag below this width snaps the panel closed (magnet zone).
export const SIDEBAR_SNAP_HIDE = 96

const ANIMATION_MS = 180

export function useCollapsibleSidebar() {
  const panelRef = useRef<PanelImperativeHandle>(null)
  const animatingRef = useRef(false)
  const cancelAnimationRef = useRef<(() => void) | null>(null)
  const [collapsed, setCollapsed] = useState(false)
  const [resizeLocked, setResizeLocked] = useState(false)
  const [contentWidth, setContentWidth] = useState(SIDEBAR_DEFAULT_SIZE)
  const [size, setSize] = useState(SIDEBAR_DEFAULT_SIZE)

  // Prevent the resize handle from fighting the snap-to-hidden animation.
  const lockResizeUntilPointerUp = useCallback(() => {
    setResizeLocked(true)

    const unlock = () => {
      document.removeEventListener('pointerup', unlock)
      document.removeEventListener('pointercancel', unlock)
      setResizeLocked(false)
    }

    document.addEventListener('pointerup', unlock)
    document.addEventListener('pointercancel', unlock)
  }, [])

  const animateTo = useCallback((to: number, onDone?: () => void) => {
    const panel = panelRef.current
    if (!panel) return

    cancelAnimationRef.current?.()
    animatingRef.current = true

    const from = panel.getSize().inPixels
    cancelAnimationRef.current = animateNumber(
      from,
      to,
      ANIMATION_MS,
      (value) => {
        const next = Math.max(0, value)
        panel.resize(next)
        setSize(next)
      },
      () => {
        animatingRef.current = false
        cancelAnimationRef.current = null
        setCollapsed(to <= 1)
        onDone?.()
      }
    )
  }, [])

  const snapTo = useCallback((to: number) => {
    cancelAnimationRef.current?.()
    animatingRef.current = false
    const next = Math.max(0, to)
    panelRef.current?.resize(next)
    setSize(next)
    setCollapsed(to <= 1)
  }, [])

  const show = useCallback(() => {
    setCollapsed(false)
    setContentWidth(SIDEBAR_DEFAULT_SIZE)
    animateTo(SIDEBAR_DEFAULT_SIZE)
  }, [animateTo])

  const hide = useCallback(() => {
    setCollapsed(true)
    animateTo(0)
  }, [animateTo])

  const onResize = useCallback(
    (panelSize: { inPixels: number }) => {
      if (animatingRef.current) return

      setCollapsed(panelSize.inPixels <= 1)
      setSize(panelSize.inPixels)
      // Keep inner content width stable while the panel is collapsing.
      if (panelSize.inPixels >= SIDEBAR_MIN_SIZE) {
        setContentWidth(panelSize.inPixels)
      }

      // Magnet: release in the hide zone snaps the panel shut instantly.
      if (panelSize.inPixels > 1 && panelSize.inPixels < SIDEBAR_SNAP_HIDE) {
        lockResizeUntilPointerUp()
        setCollapsed(true)
        snapTo(0)
      }
    },
    [lockResizeUntilPointerUp, snapTo]
  )

  const applyMagnet = useCallback(() => {
    if (animatingRef.current) return

    const panelSize = panelRef.current?.getSize().inPixels ?? 0
    if (panelSize <= 1) {
      setCollapsed(true)
      return
    }

    // Magnet: panels between hidden and min width expand to min on release.
    if (panelSize < SIDEBAR_MIN_SIZE) {
      snapTo(SIDEBAR_MIN_SIZE)
    }
  }, [snapTo])

  return {
    panelRef,
    collapsed,
    contentWidth,
    size,
    resizeLocked,
    show,
    hide,
    onResize,
    applyMagnet
  }
}
