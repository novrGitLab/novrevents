import {
  block,
  brand,
  field,
  organizerDetail,
  rect,
  rule,
  scan,
  sheet,
  stock,
  text,
  type TicketCopy,
  type Layout,
} from './paper.js'

export function studio(c: TicketCopy, layout: Layout) {
  const phone = layout === 'portrait',
    w = phone ? 390 : 800,
    face = phone ? w : 560,
    x = 26,
    plum = '#34183f',
    honey = '#ffe2a3'
  const body: string[] = [],
    poster: string[] = []
  const title = block(
    poster,
    x,
    91,
    c.title,
    face - (phone ? 62 : 115),
    { size: phone ? 31 : 39, color: 'white', face: 'Georgia' },
    phone ? 34 : 43,
  )
  const band = Math.max(phone ? 140 : 158, title + 27)
  let y = band + 36
  body.push(
    text(x, y, c.startDay + ' ' + c.month, { size: 24, face: 'Georgia', bold: true }),
    text(face - x, y - 3, c.status, { size: 12, anchor: 'end' }),
    rule(x, y + 14, face - x, y + 14, plum),
  )
  const col = (face - 2 * x - 16) / 2
  y = Math.max(
    field(body, x, y + 38, 'PASS HOLDER', c.holder, col),
    field(body, x + col + 16, y + 38, 'ADMISSION', c.tier, col),
  )
  y = Math.max(
    field(body, x, y + 29, 'WHEN', c.when, col),
    field(body, x + col + 16, y + 29, 'WHERE', c.venue, col),
  )
  y = organizerDetail(body, c, x, y + 25, face - 2 * x)
  const faceH = y + 28,
    seam = phone ? faceH : face,
    h = phone ? faceH + 201 : Math.max(faceH, 320)
  const qr = phone ? 132 : 167,
    stubX = phone ? w / 2 : face + (w - face) / 2,
    qrY = phone ? faceH + 16 : (h - qr) / 2 - 5
  const art = [
    rect(0, 0, face, band, plum),
    '<svg x="0" y="0" width="' +
      face +
      '" height="' +
      band +
      '" viewBox="0 0 ' +
      face +
      ' ' +
      band +
      '">',
  ]
  for (let i = 0; i < 36; i++)
    art.push(
      '<path d="M ' +
        (face + 30) +
        ' ' +
        (-120 + i * 10) +
        ' Q ' +
        (face * 0.22 + i * 3) +
        ' ' +
        band * 0.75 +
        ' ' +
        (face + 30) +
        ' ' +
        (band + 76 + i * 7) +
        '" stroke="#78577d" fill="none" stroke-width=".7"/>',
    )
  art.push(
    '</svg>',
    brand(x, 37, 'white'),
    text(face - x, 36, 'ENTRY PASS', { size: 10, bold: true, color: honey, anchor: 'end' }),
    ...poster,
    ...body,
  )
  art.push(
    phone
      ? rule(5, seam, w - 5, seam, plum, 1.4, '5 4')
      : rule(seam, 5, seam, h - 5, plum, 1.4, '5 4'),
  )
  if (!phone)
    art.push(text(stubX, qrY - 15, 'ADMISSION', { anchor: 'middle', size: 11, bold: true }))
  art.push(
    scan(c, stubX - qr / 2, qrY, qr),
    text(stubX, qrY + qr + 15, c.code, { anchor: 'middle', face: 'Courier', size: 13 }),
    text(stubX, qrY + qr + 33, 'Show at the door', { anchor: 'middle', size: 11 }),
  )
  return sheet(w, h, stock(w, h, seam, phone, 14, true), art)
}
