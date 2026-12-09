import { importFromCollector } from '../modules/collector/collector.service.js'
import { prisma } from '../lib/db.js'
try {
  console.log(JSON.stringify(await importFromCollector()))
} catch {
  console.error('Collector import failed; check Events server configuration and collector health.')
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
