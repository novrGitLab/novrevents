import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { prisma } from '../src/lib/db.js'
import { setOrganizationLogo } from '../src/modules/organizations/organization.service.js'

export async function seedDemoOrganizationLogos(orgs: {
  cybernovr: string
  guild: string
  flagline: string
  shesecures: string
}) {
  for (const [alias, id] of Object.entries(orgs)) {
    const org = await prisma.organization.findUniqueOrThrow({
      where: { id },
      select: {
        logoKey: true,
        createdById: true,
        members: {
          where: { role: 'OWNER', user: { email: { endsWith: '@novr-demo.example.test' } } },
          select: { userId: true },
        },
      },
    })
    if (org.logoKey || !org.members.some((member) => member.userId === org.createdById)) continue
    const url =
      alias === 'cybernovr'
        ? new URL('../../novrevents-frontend/public/brand/cybernovr-logo.png', import.meta.url)
        : new URL('./fixtures/' + alias + '-mark.svg', import.meta.url)
    const image = await sharp(await readFile(url))
      .png()
      .toBuffer()
    await setOrganizationLogo(org.createdById, id, image)
  }
}
