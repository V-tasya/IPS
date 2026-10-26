import { useEffect, useState } from 'react'

// Canvas text is not redrawn when its web font arrives, so a canvas drawing waits for this to
// turn true and draws again.
export function useFontReady(font: string): boolean {
  const [ready, setReady] = useState(() => document.fonts.check(font))

  useEffect(() => {
    if (ready) {
      return
    }

    let active = true
    const load = async () => {
      try {
        await document.fonts.load(font)
        if (active) {
          setReady(true)
        }
      } catch (error) {
        console.error(`Could not load the font ${font}`, error)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [font, ready])

  return ready
}
