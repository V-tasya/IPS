import { useCallback, useLayoutEffect, useState } from 'react'

export function useElementSize<T extends HTMLElement>() {
  const [node, setNode] = useState<T | null>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const ref = useCallback((next: T | null) => {
    setNode(next)
  }, [])

  useLayoutEffect(() => {
    if (!node) {
      return
    }

    const observer = new ResizeObserver(([entry]) => {
      const box = entry.contentRect
      setSize({ width: Math.round(box.width), height: Math.round(box.height) })
    })

    observer.observe(node)
    return () => observer.disconnect()
  }, [node])

  return { ref, width: size.width, height: size.height }
}
