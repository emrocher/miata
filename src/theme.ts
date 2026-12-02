/* Déduit toute la palette du site à partir de la couleur de la voiture. */
function hsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min
  if (!d) return [0, 0, l]
  const s = d / (1 - Math.abs(2 * l - 1))
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}
const css = (h: number, s: number, l: number) => `hsl(${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`

export function appliquerTheme(hex: string) {
  const [h, s0, l] = hsl(hex)
  const neutre = s0 < 0.2 || l > 0.92 || l < 0.1
  const clair = neutre && l > 0.5
  const s = neutre ? 0.04 : Math.max(s0, 0.72)
  const niveaux = clair ? [0.96, 0.8, 0.5, 0.2] : neutre ? [0.74, 0.58, 0.35, 0.15] : [0.74, 0.62, 0.41, 0.18]
  const v: Record<string, string> = {
    '--pink': css(h, s, clair ? 0.9 : neutre ? 0.76 : 0.72),
    '--g1': css(h, s, niveaux[0]), '--g2': css(h, s, niveaux[1]), '--g3': css(h, s, niveaux[2]), '--g4': css(h, s, niveaux[3]),
    '--w1': css(h, neutre ? 0.04 : 0.68, neutre ? 0.17 : 0.2), '--w2': css(h, neutre ? 0.04 : 0.62, neutre ? 0.09 : 0.1),
  }
  for (const k in v) document.documentElement.style.setProperty(k, v[k])
  return css(h, neutre ? 0.04 : 0.66, neutre ? 0.34 : 0.45)
}
