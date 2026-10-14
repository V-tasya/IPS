type Rgb = {
  red: number
  green: number
  blue: number
}

type Hsl = {
  h: number
  s: number
  l: number
}

const BLACK: Rgb = { red: 0, green: 0, blue: 0 }
const LIGHT_INK = '#ffffff'
const DARK_INK = '#111111'
const DARKEN_FACTOR = 0.86

function parseHex(color: string): Rgb | null {
  const match = /^#([\da-f]{6})$/i.exec(color.trim())
  if (!match) {
    return null
  }

  const value = Number.parseInt(match[1], 16)
  return { red: (value >> 16) & 255, green: (value >> 8) & 255, blue: value & 255 }
}

// Takes '#rrggbb' and 'rgb(r, g, b)'.
function parseColor(color: string): Rgb | null {
  const hex = parseHex(color)
  if (hex) {
    return hex
  }

  const rgb = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(color)
  return rgb ? { red: Number(rgb[1]), green: Number(rgb[2]), blue: Number(rgb[3]) } : null
}

function toHex({ red, green, blue }: Rgb) {
  return `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
}

export function darkenHex(color: string) {
  const rgb = parseHex(color)
  if (!rgb) {
    return color
  }

  return toHex({
    red: Math.max(0, Math.round(rgb.red * DARKEN_FACTOR)),
    green: Math.max(0, Math.round(rgb.green * DARKEN_FACTOR)),
    blue: Math.max(0, Math.round(rgb.blue * DARKEN_FACTOR))
  })
}

function linearChannel(value: number) {
  const scaled = value / 255
  return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4
}

export function relativeLuminance({ red, green, blue }: Rgb) {
  return 0.2126 * linearChannel(red) + 0.7152 * linearChannel(green) + 0.0722 * linearChannel(blue)
}

// Black or white, whichever reads on a surface this bright.
export function inkForLuminance(luminance: number) {
  return luminance > 0.45 ? DARK_INK : LIGHT_INK
}

export function inkOnFill(fill: string) {
  const rgb = parseColor(fill)
  return rgb ? inkForLuminance(relativeLuminance(rgb)) : LIGHT_INK
}

// A straight line between two colors. Channels are not rounded.
export function mixRgb(fromColor: string, toColor: string, t: number): Rgb {
  const from = parseColor(fromColor) ?? BLACK
  const to = parseColor(toColor) ?? BLACK
  return {
    red: from.red + (to.red - from.red) * t,
    green: from.green + (to.green - from.green) * t,
    blue: from.blue + (to.blue - from.blue) * t
  }
}

// Goes around the color wheel, so the colors in between stay saturated.
export function mixHsl(fromColor: string, toColor: string, t: number): Rgb {
  const from = rgbToHsl(parseColor(fromColor) ?? BLACK)
  const to = rgbToHsl(parseColor(toColor) ?? BLACK)
  return hslToRgb({
    h: mixHue(from.h, to.h, t),
    s: from.s + (to.s - from.s) * t,
    l: from.l + (to.l - from.l) * t
  })
}

function rgbToHsl(rgb: Rgb): Hsl {
  const red = rgb.red / 255
  const green = rgb.green / 255
  const blue = rgb.blue / 255
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const lightness = (max + min) / 2
  if (max === min) {
    return { h: 0, s: 0, l: lightness }
  }

  const delta = max - min
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min)
  let hue = 0
  if (max === red) {
    hue = (green - blue) / delta + (green < blue ? 6 : 0)
  } else if (max === green) {
    hue = (blue - red) / delta + 2
  } else {
    hue = (red - green) / delta + 4
  }

  return { h: hue * 60, s: saturation, l: lightness }
}

function mixHue(from: number, to: number, t: number) {
  let delta = to - from
  if (delta > 180) {
    delta -= 360
  }
  if (delta < -180) {
    delta += 360
  }
  return from + delta * t
}

function hslToRgb({ h, s, l }: Hsl): Rgb {
  const hue = (((h % 360) + 360) % 360) / 360
  if (s === 0) {
    const channel = Math.round(l * 255)
    return { red: channel, green: channel, blue: channel }
  }

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  const channel = (offset: number) => {
    let amount = hue + offset
    if (amount < 0) {
      amount += 1
    }
    if (amount > 1) {
      amount -= 1
    }
    if (amount < 1 / 6) {
      return p + (q - p) * 6 * amount
    }
    if (amount < 1 / 2) {
      return q
    }
    if (amount < 2 / 3) {
      return p + (q - p) * (2 / 3 - amount) * 6
    }
    return p
  }
  return {
    red: Math.round(channel(1 / 3) * 255),
    green: Math.round(channel(0) * 255),
    blue: Math.round(channel(-1 / 3) * 255)
  }
}
