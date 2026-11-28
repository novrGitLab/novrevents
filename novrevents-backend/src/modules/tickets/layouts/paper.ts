import { readFileSync } from 'node:fs'
import QRCode from 'qrcode'

export interface TicketCopy {
  title: string
  host: string
  hostLogo?: { src: string; ratio: number } | null
  holder: string
  tier: string
  venue: string
  when: string
  startDay: string
  month: string
  startDate: string
  endDate: string
  startTime: string
  endTime: string
  zone: string
  status: string
  code: string
  credential: string | null
}
export type Layout = 'portrait' | 'landscape'
export type Artwork = { svg: string; width: number; height: number }
type Face = 'Georgia' | 'Arial' | 'Courier'
type TextStyle = {
  size?: number
  color?: string
  face?: Face
  bold?: boolean
  italic?: boolean
  anchor?: 'start' | 'middle' | 'end'
}
export const ink = '#291e2b',
  muted = '#5c505e'
const mascot =
  'data:image/png;base64,' +
  readFileSync(new URL('../../../../assets/ticket-host.png', import.meta.url)).toString('base64')
function escapeXml(s: string) {
  return Array.from(s)
    .filter((c) => c.charCodeAt(0) >= 32 || /^\s$/u.test(c))
    .join('')
    .replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!,
    )
}
export function text(x: number, y: number, value: string, s: TextStyle = {}) {
  return (
    '<text x="' +
    x +
    '" y="' +
    y +
    '" fill="' +
    (s.color ?? ink) +
    '" font-family="' +
    (s.face ?? 'Arial') +
    '" font-size="' +
    (s.size ?? 14) +
    '" font-weight="' +
    (s.bold ? 'bold' : 'normal') +
    '" font-style="' +
    (s.italic ? 'italic' : 'normal') +
    '" text-anchor="' +
    (s.anchor ?? 'start') +
    '">' +
    escapeXml(value) +
    '</text>'
  )
}
export function brand(x: number, y: number, color = ink) {
  return (
    '<g aria-label="NovrEvents"><image x="' +
    x +
    '" y="' +
    (y - 24) +
    '" width="24" height="30" xlink:href="' +
    mascot +
    '"/><text x="' +
    (x + 29) +
    '" y="' +
    y +
    '" font-size="20" font-family="Georgia" letter-spacing="-1.1" fill="' +
    color +
    '"><tspan font-weight="bold">Novr</tspan><tspan font-style="italic">Events</tspan></text></g>'
  )
}

export function organizerDetail(
  parts: string[],
  copy: TicketCopy,
  x: number,
  y: number,
  width: number,
) {
  parts.push(text(x, y, 'ORGANIZER', { size: 10, color: muted, bold: true }))
  let nameX = x
  if (copy.hostLogo) {
    const { ratio, src } = copy.hostLogo
    const w = Math.min(34, 16 * ratio),
      h = Math.min(16, 34 / ratio)
    parts.push(
      `<g aria-label="Organizer logo"><image x="${x}" y="${y + 13 - h / 2}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" xlink:href="${src}"/></g>`,
    )
    nameX += w + 5
  }
  return block(parts, nameX, y + 18, copy.host, width - (nameX - x), { size: 13 })
}
export const rect = (x: number, y: number, w: number, h: number, fill: string) =>
  '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + fill + '"/>'
export const rule = (
  x: number,
  y: number,
  x2: number,
  y2: number,
  color: string,
  weight = 1,
  dash = '',
) =>
  '<path d="M ' +
  x +
  ' ' +
  y +
  ' L ' +
  x2 +
  ' ' +
  y2 +
  '" fill="none" stroke="' +
  color +
  '" stroke-width="' +
  weight +
  '" stroke-dasharray="' +
  (dash || 'none') +
  '"/>'
export function circle(x: number, y: number, r: number, fill: string, stroke = 'none', sw = 1) {
  return (
    '<circle cx="' +
    x +
    '" cy="' +
    y +
    '" r="' +
    r +
    '" fill="' +
    fill +
    '" stroke="' +
    stroke +
    '" stroke-width="' +
    sw +
    '"/>'
  )
}
function glyphWidth(c: string) {
  if (/^\p{M}$/u.test(c)) return 0
  if (/[MW@%&]/u.test(c)) return 1.04
  if (/[ .,:'!|ijlI]/u.test(c)) return 0.36
  if (/[A-Z0-9]/u.test(c)) return 0.76
  if (c.codePointAt(0)! > 0x2fff) return 1.08
  return 0.62
}
export function block(
  parts: string[],
  x: number,
  y: number,
  value: string,
  width: number,
  style: TextStyle = {},
  leading?: number,
) {
  const size = style.size ?? 14,
    step = leading ?? Math.ceil(size * 1.25),
    limit = width / size,
    rows: string[] = []
  let line = '',
    used = 0
  for (const word of value.trim().split(/\s+/u)) {
    const glyphs = Array.from(word),
      length = glyphs.reduce((a, c) => a + glyphWidth(c), 0)
    if (line && used + 0.36 + length > limit) {
      rows.push(line)
      line = ''
      used = 0
    }
    if (line) {
      line += ' '
      used += 0.36
    }
    for (const c of glyphs) {
      const n = glyphWidth(c)
      if (line && used + n > limit) {
        rows.push(line)
        line = ''
        used = 0
      }
      line += c
      used += n
    }
  }
  if (line) rows.push(line)
  rows.forEach((row, i) => parts.push(text(x, y + i * step, row, style)))
  return y + Math.max(0, rows.length - 1) * step
}
export function field(
  parts: string[],
  x: number,
  y: number,
  name: string,
  value: string,
  width: number,
) {
  parts.push(text(x, y, name, { size: 10, color: muted, bold: true }))
  return block(parts, x, y + 19, value, width, { size: 14 })
}
export function scan(copy: TicketCopy, x: number, y: number, size: number) {
  if (!copy.credential)
    return text(x + size / 2, y + size / 2, copy.status, { size: 13, anchor: 'middle' })
  const matrix = QRCode.create(copy.credential, { errorCorrectionLevel: 'M' }).modules
  const unit = size / (matrix.size + 8)
  let dots = ''
  for (let r = 0; r < matrix.size; r++)
    for (let c = 0; c < matrix.size; c++)
      if (matrix.get(r, c)) dots += 'M' + (c + 4) + ' ' + (r + 4) + 'h1v1h-1z'
  return (
    rect(x, y, size, size, 'white') +
    '<g transform="translate(' +
    x +
    ' ' +
    y +
    ') scale(' +
    unit +
    ')"><path shape-rendering="crispEdges" fill="#101010" d="' +
    dots +
    '"/></g>'
  )
}
export function sheet(
  width: number,
  height: number,
  edge: string,
  parts: string[],
  outline = '#938591',
): Artwork {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' +
    width +
    '" height="' +
    height +
    '" viewBox="0 0 ' +
    width +
    ' ' +
    height +
    '"><defs><clipPath id="stock"><path d="' +
    edge +
    '"/></clipPath></defs><g clip-path="url(#stock)">' +
    rect(0, 0, width, height, 'white') +
    parts.join('') +
    '</g><path fill="none" stroke="' +
    outline +
    '" stroke-width="1.25" d="' +
    edge +
    '"/></svg>'
  return { svg, width, height }
}
export function stock(
  w: number,
  h: number,
  seam: number,
  horizontal: boolean,
  r = 13,
  teeth = false,
) {
  const l = 3,
    t = 3,
    b = h - 3,
    right = w - 3,
    corner = 8
  let edge = 'M ' + (l + corner) + ' ' + t
  if (!horizontal) edge += ' H ' + (seam - r) + ' a ' + r + ' ' + r + ' 0 0 0 ' + 2 * r + ' 0'
  edge +=
    ' H ' +
    (right - corner) +
    ' Q ' +
    (right - corner) +
    ' ' +
    (t + corner) +
    ' ' +
    right +
    ' ' +
    (t + corner)
  const side = (x: number, from: number, to: number, sign: number) => {
    let d = ''
    if (teeth)
      for (let a = from + 9 * sign; sign * (to - a) > 6; a += 12 * sign)
        d += ' L ' + x + ' ' + (a - 2 * sign) + ' a 2 2 0 0 0 0 ' + 4 * sign
    return d + ' L ' + x + ' ' + to
  }
  function mid(x: number, from: number, to: number, sign: number) {
    return horizontal
      ? side(x, from, seam - r * sign, sign) +
          ' a ' +
          r +
          ' ' +
          r +
          ' 0 0 0 0 ' +
          2 * r * sign +
          side(x, seam + r * sign, to, sign)
      : side(x, from, to, sign)
  }
  edge +=
    mid(right, t + corner, b - corner, 1) +
    ' Q ' +
    (right - corner) +
    ' ' +
    (b - corner) +
    ' ' +
    (right - corner) +
    ' ' +
    b
  if (!horizontal) edge += ' H ' + (seam + r) + ' a ' + r + ' ' + r + ' 0 0 0 ' + -2 * r + ' 0'
  edge +=
    ' H ' + (l + corner) + ' Q ' + (l + corner) + ' ' + (b - corner) + ' ' + l + ' ' + (b - corner)
  return (
    edge +
    mid(l, b - corner, t + corner, -1) +
    ' Q ' +
    (l + corner) +
    ' ' +
    (t + corner) +
    ' ' +
    (l + corner) +
    ' ' +
    t +
    ' Z'
  )
}
