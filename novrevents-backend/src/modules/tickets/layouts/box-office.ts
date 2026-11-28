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

export function boxOffice(c: TicketCopy, layout: Layout) {
  const phone = layout === 'portrait',
    w = phone ? 390 : 640,
    mid = w / 2,
    red = '#702b42',
    copper = '#ac765c',
    margin = phone ? 33 : 50
  const main: string[] = [
    brand(margin, 42, red),
    text(w - margin, 32, 'BOX OFFICE', { size: 10, color: red, anchor: 'end', bold: true }),
  ]
  for (const inset of [0, 5])
    main.push(
      '<path d="M ' +
        (margin + inset) +
        ' 109 V 100 Q ' +
        mid +
        ' ' +
        (12 + inset * 2) +
        ' ' +
        (w - margin - inset) +
        ' 100 V 109" stroke="' +
        copper +
        '" fill="none" stroke-width="1.3"/>',
    )
  const title = block(
    main,
    mid,
    119,
    c.title,
    w - 2 * margin - 22,
    { anchor: 'middle', color: red, face: 'Georgia', bold: true, size: phone ? 27 : 34 },
    phone ? 31 : 38,
  )
  const ruleY = title + 22
  main.push(
    rule(margin, ruleY, mid - 12, ruleY, copper),
    rule(mid + 12, ruleY, w - margin, ruleY, copper),
    '<path d="M ' + mid + ' ' + (ruleY - 4) + ' l 5 4 -5 4 -5 -4 Z" fill="' + red + '"/>',
  )
  const date = block(main, mid, ruleY + 25, c.when, w - 2 * margin - 10, {
    anchor: 'middle',
    size: 14,
    bold: true,
  })
  const venue = block(main, mid, date + 21, c.venue, w - 2 * margin - 8, {
    anchor: 'middle',
    size: 14,
    face: 'Georgia',
  })
  const seam = venue + 31
  const bottom: string[] = [],
    qr = phone ? 102 : 112,
    left = margin + 3
  let y = field(bottom, left, seam + 30, 'PASS HOLDER', c.holder, w - 2 * margin - qr - 24)
  y = field(bottom, left, y + 24, 'TICKET TYPE', c.tier, w - 2 * margin - qr - 24)
  y = organizerDetail(bottom, c, left, y + 24, w - 2 * margin - qr - 24)
  y = block(bottom, left, y + 20, c.status, w - 2 * margin - qr - 24, {
    size: 11,
    color: red,
    bold: true,
  })
  const h = Math.max(y + 22, seam + qr + 52)
  bottom.push(
    scan(c, w - margin - qr, seam + 13, qr),
    text(w - margin - qr / 2, seam + qr + 30, c.code, {
      anchor: 'middle',
      face: 'Courier',
      size: 11,
    }),
  )
  const art = [rect(3, seam, w - 6, h - seam, '#fcf7f8'), ...main, ...bottom]
  for (const k of [13, 17])
    art.push(
      '<path d="M ' +
        k +
        ' ' +
        (seam - 15) +
        ' V ' +
        (k + 20) +
        ' Q ' +
        (k + 16) +
        ' ' +
        (k + 20) +
        ' ' +
        (k + 16) +
        ' ' +
        k +
        ' H ' +
        (w - k - 16) +
        ' Q ' +
        (w - k - 16) +
        ' ' +
        (k + 20) +
        ' ' +
        (w - k) +
        ' ' +
        (k + 20) +
        ' V ' +
        (seam - 15) +
        '" fill="none" stroke="' +
        copper +
        '" stroke-width=".8"/>',
    )
  for (let yy = 54; yy < seam - 24; yy += 19) {
    art.push(circle(9, yy, 1.7, red), circle(w - 9, yy, 1.7, red))
  }
  art.push(rule(4, seam, w - 4, seam, red, 1.25, '2 4'))
  return sheet(w, h, stock(w, h, seam, true, 17), art, copper)
}
