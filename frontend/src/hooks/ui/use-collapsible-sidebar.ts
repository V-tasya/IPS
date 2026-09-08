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
        panel.resize(Math.max(0, value))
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
    panelRef.current?.resize(Math.max(0, to))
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
    (size: { inPixels: number }) => {
      if (animatingRef.current) return

      setCollapsed(size.inPixels <= 1)
      // Keep inner content width stable while the panel is collapsing.
      if (size.inPixels >= SIDEBAR_MIN_SIZE) {
        setContentWidth(size.inPixels)
      }

      // Magnet: release in the hide zone snaps the panel shut instantly.
      if (size.inPixels > 1 && size.inPixels < SIDEBAR_SNAP_HIDE) {
        lockResizeUntilPointerUp()
        setCollapsed(true)
        snapTo(0)
      }
    },
    [lockResizeUntilPointerUp, snapTo]
  )

  const applyMagnet = useCallback(() => {
    if (animatingRef.current) return

    const size = panelRef.current?.getSize().inPixels ?? 0
    if (size <= 1) {
      setCollapsed(true)
      return
    }

    // Magnet: panels between hidden and min width expand to min on release.
    if (size < SIDEBAR_MIN_SIZE) {
      snapTo(SIDEBAR_MIN_SIZE)
    }
  }, [snapTo])

  return {
    panelRef,
    collapsed,
    contentWidth,
    resizeLocked,
    show,
    hide,
    onResize,
    applyMagnet
  }
}
