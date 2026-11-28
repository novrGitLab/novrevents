import { expect, test } from '@playwright/test'
import { registerViaUi, verifyViaEmail, unique } from './helpers'

test('a verified organizer creates records that enter the staff queues', async ({
  page,
  baseURL,
  playwright,
}) => {
  test.skip(!baseURL || !['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname), 'Local workflow QA')
  test.setTimeout(120000)
  const { email } = await registerViaUi(page, 'studio')
  await verifyViaEmail(page, email)
  await expect(page).toHaveURL(/welcome/)
  const session = await (await page.request.get('/api/v1/auth/session')).json()
  const headers = { 'x-csrf-token': session.csrfToken, origin: new URL(baseURL!).origin }
  const post = async (path: string, data: object) => {
    const result = await page.request.post('/api/v1/' + path, { headers, data })
    expect(result.ok(), path + ' ' + result.status() + ' ' + (result.ok() ? '' : await result.text())).toBe(
      true,
    )
    return result.json()
  }
  const suffix = unique('').slice(-7)
  const organization = await post('organizations', { name: 'Palm House Studio ' + suffix })
  const categories = await (await page.request.get('/api/v1/public/categories')).json()
  const event = await post('events', {
    title: 'Palm House Design Forum ' + suffix,
    organizationId: organization.id,
    categoryId: categories.items[0].id,
    summary: 'A forum for local designers and producers.',
    description: 'A gathering of creative studios for talks, working sessions and a print exhibition.',
    startsAt: new Date(Date.now() + 35 * 86400000).toISOString(),
    endsAt: new Date(Date.now() + 35 * 86400000 + 7200000).toISOString(),
    timezone: 'Africa/Lagos',
    eventType: 'CONFERENCE',
    mode: 'IN_PERSON',
    venueName: 'Palm House',
    city: 'Lagos',
    country: 'Nigeria',
  })
  await post('events/' + event.id + '/publish', {})
  const report = await playwright.request.newContext({ baseURL })
  try {
    const flagged = await report.post('/api/v1/public/events/' + event.slug + '/report', {
      data: { reason: 'MISLEADING', details: 'The venue on the programme differs from the event listing.' },
    })
    expect(flagged.ok(), await flagged.text()).toBe(true)
  } finally {
    await report.dispose()
  }
  const support = await post('public/support-requests', {
    name: 'Palm House Desk',
    email,
    kind: 'ENQUIRY',
    topic: 'EVENT',
    eventCode: event.slug,
    details: 'Please confirm the accessible entrance for the design forum.',
  })
  expect(support.reference).toMatch(/^NE-/)
  await post('public/planning-requests', {
    name: 'Palm House Desk',
    email,
    occasion: 'Design forum ' + suffix,
    location: 'Lagos',
    date: new Date(Date.now() + 35 * 86400000).toISOString().slice(0, 10),
    guests: 80,
    details: 'Coordinate the venue, audio and guest registration for the design forum.',
  })
})
