import { appUrl, env } from '../../config/env.js'

type Tier = { priceKobo: number; priceConfirmed: boolean }
export function ticketPriceReady(hasPaidAdmission: boolean, tier: Tier) {
  return tier.priceKobo > 0 || tier.priceConfirmed || !hasPaidAdmission
}

export function publicTestCheckoutAllowed() {
  return (
    env.NODE_ENV === 'development' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(new URL(appUrl).hostname)
  )
}
