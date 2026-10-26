import { useCallback, useLayoutEffect, useState } from 'react'

// `border` measures with the padding and the border, for placing one element next to another.
export function useElementSize<T extends HTMLElement>(box: 'content' | 'border' = 'content') {
  const [node, setNode] = useState<T | null>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  // While an exit animation runs, the old element is still mounted next to the new one. Removing
  // the old one must not forget the new one.
  const ref = useCallback((next: T | null) => {
    setNode(next)
    return () => {
      setNode((current) => (current === next ? null : current))
    }
  }, [])

  useLayoutEffect(() => {
    if (!node) {
      return
    }

    const observer = new ResizeObserver(([entry]) => {
      const [border] = entry.borderBoxSize
      const width = box === 'border' ? border.inlineSize : entry.contentRect.width
      const height = box === 'border' ? border.blockSize : entry.contentRect.height
      setSize({ width: Math.round(width), height: Math.round(height) })
    })

    observer.observe(node, { box: box === 'border' ? 'border-box' : 'content-box' })
    return () => observer.disconnect()
  }, [box, node])

  return { ref, width: size.width, height: size.height }
}
