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

export function boarding(c: TicketCopy, layout: Layout) {
  const phone = layout === 'portrait',
    w = phone ? 390 : 900,
    rail = phone ? 138 : 188,
    blue = '#263d83',
    light = '#dbe6ff',
    x = phone ? 27 : rail + 27,
    right = w - 29
  const spine: string[] = [
    brand(22, 31, 'white'),
    text(22, 58, c.month, { size: 15, color: light, bold: true }),
    text(19, phone ? 113 : 116, c.startDay, { size: phone ? 58 : 66, bold: true, color: 'white' }),
  ]
  const qr = phone ? 91 : 121,
    qrX = phone ? w - qr - 22 : (rail - qr) / 2,
    qrY = phone ? 14 : 145
  spine.push(
    scan(c, qrX, qrY, qr),
    text(qrX + qr / 2, qrY + qr + 14, c.code, {
      size: phone ? 10 : 12,
      anchor: 'middle',
      face: 'Courier',
      color: 'white',
    }),
  )
  const body: string[] = []
  const top = phone ? rail : 0
  const title = block(
    body,
    x,
    top + 45,
    c.title,
    right - x,
    { size: phone ? 25 : 32, bold: true },
    phone ? 29 : 35,
  )
  const track = title + 24,
    second = phone ? x : x + (right - x) * 0.46
  let detailY: number
  if (phone) {
    const stop = (y: number, name: string, value: string) => {
      body.push(
        circle(x + 4, y - 4, 4, 'white', blue, 2),
        text(x + 20, y, name, { size: 10, color: blue, bold: true }),
      )
      return block(body, x + 20, y + 20, value, right - x - 24, { size: 15, bold: true })
    }
    const begin = stop(track + 3, 'STARTS', c.startDate + ' · ' + c.startTime)
    const endY = begin + 24
    body.push(rule(x + 4, track + 6, x + 4, endY - 8, blue, 1.2))
    const end = stop(endY, 'ENDS', c.endDate + ' · ' + c.endTime)
    detailY = end + 23
  } else {
    body.push(
      rule(x + 4, track, second + 4, track, blue, 1.4),
      circle(x + 4, track, 4, 'white', blue, 2),
      circle(second + 4, track, 4, blue),
    )
    const col = second - x - 10
    const start = field(body, x, track + 23, 'STARTS', c.startDate + ' · ' + c.startTime, col)
    const end = field(
      body,
      second,
      track + 23,
      'ENDS',
      c.endDate + ' · ' + c.endTime,
      right - second,
    )
    detailY = Math.max(start, end) + 22
  }
  body.push(
    text(x, detailY, c.zone, { size: 11, color: blue }),
    rule(x, detailY + 11, right, detailY + 11, light, 1.5),
  )
  detailY = field(body, x, detailY + 31, 'VENUE', c.venue, right - x)
  const col = (right - x - 20) / 2
  detailY = Math.max(
    field(body, x, detailY + 26, 'PASS HOLDER', c.holder, col),
    field(body, x + col + 20, detailY + 26, 'ADMISSION', c.tier, col),
  )
  detailY = organizerDetail(body, c, x, detailY + 24, right - x)
  const stateY = block(body, x, detailY + 20, c.status, right - x, {
    size: 11,
    bold: true,
    color: blue,
  })
  const h = Math.max(phone ? 300 : 305, stateY + 24)
  const art = [
    rect(0, 0, phone ? w : rail, phone ? rail : h, blue),
    ...spine,
    ...body,
    phone
      ? rule(4, rail, w - 4, rail, blue, 1.4, '3 5')
      : rule(rail, 4, rail, h - 4, blue, 1.4, '3 5'),
  ]
  return sheet(w, h, stock(w, h, rail, phone, 10), art, blue)
}
