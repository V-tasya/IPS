import { useEffect, useState } from 'react'

type LoadedImage = {
  url: string
  image: HTMLImageElement | null
}

export function useImageSource(url: string | undefined) {
  const [loaded, setLoaded] = useState<LoadedImage | null>(null)

  useEffect(() => {
    if (!url) {
      return
    }

    const image = new Image()
    const onLoad = () => setLoaded({ url, image })
    const onError = () => setLoaded({ url, image: null })

    image.addEventListener('load', onLoad)
    image.addEventListener('error', onError)
    // Lets the map read pixels of an image served by the API, which is another origin.
    image.crossOrigin = 'anonymous'
    image.src = url

    return () => {
      image.removeEventListener('load', onLoad)
      image.removeEventListener('error', onError)
    }
  }, [url])

  if (!url) {
    return { image: null, status: 'idle' as const }
  }

  if (loaded?.url !== url) {
    return { image: null, status: 'loading' as const }
  }

  if (!loaded.image) {
    return { image: null, status: 'error' as const }
  }

  return { image: loaded.image, status: 'loaded' as const }
}
