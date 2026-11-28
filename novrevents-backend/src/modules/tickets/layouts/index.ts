import type { TicketDesign } from '../../../generated/prisma/client.js'
import { studio } from './studio.js'
import { boxOffice } from './box-office.js'
import { boarding } from './boarding.js'
import { gallery } from './gallery.js'
import type { Layout, TicketCopy, Artwork } from './paper.js'

export const ticketDesigns = {
  STUDIO: studio,
  BOX_OFFICE: boxOffice,
  BOARDING: boarding,
  GALLERY: gallery,
} satisfies Record<TicketDesign, (copy: TicketCopy, layout: Layout) => Artwork>
