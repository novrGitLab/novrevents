type Props = { isPaid: boolean; priceInfo?: string | null }

// Older listings store price and payment instructions together in the organizer’s own words.
const amount =
  /^(?:(?:from|starting at)\s+)?(?:₦|NGN|US\$|\$|£|€)\s*\d[\d,]*(?:\.\d{1,2})?(?:\s*[–—-]\s*(?:(?:₦|NGN|US\$|\$|£|€)\s*)?\d[\d,]*(?:\.\d{1,2})?)?/i

export function EventPrice({ isPaid, priceInfo }: Props) {
  const description = isPaid ? priceInfo?.trim() || '' : ''
  const match = description.match(amount)
  const price = isPaid ? match?.[0] || 'Paid' : 'Free'
  const note = match ? description.slice(price.length).replace(/^[\s·:–—-]+/, '') : description
  return (
    <span className="event-price">
      <strong>{price}</strong>
      {note && <span className="event-price-note">{note}</span>}
    </span>
  )
}
