import {
  block,
  brand,
  circle,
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

export function gallery(c: TicketCopy, layout: Layout) {
  const w = layout === 'portrait' ? 390 : 492,
    spine = 37,
    x = spine + 19,
    right = w - 22,
    grey = '#343934',
    leaf = '#32775a',
    lime = '#dbf3b6'
  const art: string[] = [
    brand(x, 38),
    text(right, 36, 'GALLERY', { anchor: 'end', size: 10, bold: true, color: grey }),
  ]
  const posterY = 55,
    posterH = 105,
    posterW = right - x
  art.push(
    '<svg x="' +
      x +
      '" y="' +
      posterY +
      '" width="' +
      posterW +
      '" height="' +
      posterH +
      '" viewBox="0 0 ' +
      posterW +
      ' ' +
      posterH +
      '">',
    rect(0, 0, posterW, posterH, lime),
  )
  const cX = posterW * 0.62
  for (let i = 0; i < 13; i++)
    art.push(circle(cX + i * 2, -19, 43 + i * 6, 'none', leaf, i % 3 === 0 ? 2 : 1))
  art.push(
    text(6, 89, c.startDay, { size: 86, face: 'Georgia', color: '#142e23' }),
    text(posterW - 8, posterH - 9, c.month, {
      size: 15,
      bold: true,
      anchor: 'end',
      color: '#142e23',
    }),
    '</svg>',
  )
  const title = block(
    art,
    x,
    posterY + posterH + 42,
    c.title,
    posterW,
    { face: 'Georgia', size: w === 390 ? 31 : 37 },
    w === 390 ? 35 : 41,
  )
  art.push(rule(x, title + 17, right, title + 17, grey))
  let y = field(art, x, title + 38, 'WHEN', c.when, posterW)
  y = field(art, x, y + 27, 'WHERE', c.venue, posterW)
  y = organizerDetail(art, c, x, y + 24, posterW)
  const scanY = y + 20,
    qr = w === 390 ? 90 : 106,
    detailX = x + qr + 16,
    col = right - detailX
  art.push(
    rule(x, scanY, right, scanY, grey),
    scan(c, x, scanY + 13, qr),
    text(x + qr / 2, scanY + qr + 27, c.code, { size: 10, face: 'Courier', anchor: 'middle' }),
  )
  let last = field(art, detailX, scanY + 28, 'PASS HOLDER', c.holder, col)
  last = field(art, detailX, last + 23, 'ADMISSION', c.tier, col)
  last = block(art, detailX, last + 24, c.status, col, { size: 11, color: leaf, bold: true })
  const h = Math.max(last + 23, scanY + qr + 45)
  art.unshift(rect(0, 0, spine, h, grey))
  art.push(
    '<g transform="translate(25 ' +
      (h - 24) +
      ') rotate(-90)">' +
      text(0, 0, 'NovrEvents', { size: 15, color: 'white', face: 'Georgia', italic: true }) +
      '</g>',
    rule(spine, 4, spine, h - 4, grey, 1, '2 4'),
  )
  return sheet(w, h, stock(w, h, spine, false, 8), art, grey)
}
