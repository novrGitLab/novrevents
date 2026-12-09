import {sourceAdminRoutes} from './modules/collector/source-admin.routes.js'
import { collectorRoutes } from './modules/collector/collector.routes.js'
import { writingRoutes } from './modules/events/writing.routes.js'
import { paymentRoutes } from './modules/payments/paystack.js'
import { googleRoutes } from './modules/auth/google.js'
import { flyerRoutes } from './modules/events/flyer.routes.js'
import { supportRoutes } from './modules/support/support.routes.js'
import { planningRoutes } from './modules/planning/planning.routes.js'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { adminRoutes } from './modules/admin/admin.routes.js'
import { analyticsRoutes } from './modules/analytics/analytics.routes.js'
import { attendanceRoutes } from './modules/attendance/attendance.routes.js'
import { certificateRoutes } from './modules/certificates/certificate.routes.js'
import { communicationRoutes } from './modules/communications/communication.routes.js'
import { mfaRoutes } from './modules/auth/authenticator.js'
import { zohoRoutes } from './modules/auth/zoho.js'
import { directoryArtRoutes } from './modules/events/directory-art.js'
import { settlementRoutes } from './modules/payments/settlements.js'
import { authRoutes } from './modules/auth/auth.routes.js'
import { discoveryRoutes } from './modules/events/discovery.routes.js'
import { eventRoutes } from './modules/events/event.routes.js'
import { formRoutes } from './modules/forms/form.routes.js'
import { addOnRoutes } from './modules/tickets/add-ons.js'
import { registrationRoutes } from './modules/registrations/registration.routes.js'
import { submissionRoutes } from './modules/submissions/submission.routes.js'
import { followRoutes } from './modules/follows/follow.routes.js'
import { organizationFollowRoutes } from './modules/follows/organization-follow.routes.js'
import { notificationRoutes } from './modules/notifications/notifications.routes.js'
import { organizationRoutes } from './modules/organizations/organization.routes.js'
import { profileRoutes } from './modules/profiles/profile.routes.js'
import { scheduleRoutes } from './modules/schedules/schedule.routes.js'
import { systemRoutes } from './modules/system/system.routes.js'
import { taskRoutes } from './modules/tasks/task.routes.js'

/** Everything under `/api/v1`. Each domain module registers its own routes. */
export const apiRoutes: FastifyPluginAsyncZod = async (app) => {
  await app.register(sourceAdminRoutes)
  await app.register(collectorRoutes)
  await app.register(systemRoutes)
  await app.register(authRoutes)
  await app.register(settlementRoutes)
  await app.register(directoryArtRoutes)
  await app.register(googleRoutes)
  await app.register(zohoRoutes)
  await app.register(mfaRoutes)
  await app.register(paymentRoutes)
  await app.register(profileRoutes)
  await app.register(followRoutes)
  await app.register(organizationFollowRoutes)
  await app.register(notificationRoutes)
  await app.register(organizationRoutes)
  await app.register(eventRoutes)
  await app.register(flyerRoutes)
  await app.register(writingRoutes)
  await app.register(discoveryRoutes)
  await app.register(scheduleRoutes)
  await app.register(taskRoutes)
  await app.register(formRoutes)
  await app.register(submissionRoutes)
  await app.register(registrationRoutes)
  await app.register(addOnRoutes)
  await app.register(attendanceRoutes)
  await app.register(communicationRoutes)
  await app.register(analyticsRoutes)
  await app.register(certificateRoutes)
  await app.register(planningRoutes)
  await app.register(supportRoutes)
  await app.register(adminRoutes)
}
