# Events collector integration

The Events backend uses its own entity (events), key ID and API key. Keys never enter public API responses, browser bundles or job payloads. Existing credentials in /home/deploy/novrevents/config/api.env can be reused; do not use Pulse credentials.

## Configuration

Set NOVR_COLLECTION_ENABLED=true, NOVR_COLLECTION_BASE_URL=http://collector:4100, NOVR_COLLECTION_ENTITY_CODE=events, NOVR_COLLECTION_KEY_ID and NOVR_COLLECTION_API_KEY on the backend. JOBS_ENABLED=true runs automatic imports. NOVR_COLLECTION_INTERVAL_HOURS defaults to six hours. Enabled imports require complete configuration at startup. Keep the existing private Events network.

Apply the additive Prisma migration with npm run db:deploy and regenerate Prisma before building. It adds imported_events without changing managed events, registrations or users. The frontend and generated OpenAPI contract must deploy with the backend.

## Operations

npm run collect:import pulls once locally using the backend environment. In the runtime image use node dist/cli/import-collector.js. POST /api/v1/admin/collector/import queues a pull using an admin session and the usual CSRF header; queued=false means disabled or already scheduled in the current interval. Existing queue retries failures three times. Persisted job history and a transaction advisory lock prevent repeated scheduling within an interval, including after completion.

GET /api/v1/public/imported-events lists future, recently verified records with pagination and optional q/location filters. Home, public events and signed-in discovery show these as externally hosted listings, linking to the organizer. No organizer account, ticket, registration or invented venue/time is created. Date-only listings explicitly say the time is unannounced. All Nigerian states/FCT are eligible.

## Duplicate prevention and freshness

A unique SHA-256 identity covers canonical organizer URL plus normalized start timestamp, independent of collector source ID. Tracking parameters and URL fragments are removed. PostgreSQL upserts prevent repeated or concurrent pulls from adding duplicate rows and refresh existing metadata. Different URLs for the same real-world event are not automatically merged; rescheduling creates a new identity. This avoids accidentally combining unrelated events.

The client bounds HTTP requests and run polling, pages through all results, rejects other entity identities, and stores nothing from failed/unsuccessful runs. Invalid, past, foreign and explicitly cancelled/postponed records are skipped. Source text is rendered as text, never HTML. A listing not reconfirmed within seven days is hidden; absence alone does not claim cancellation. Review organizer details before attending.

## Rollback

Disable NOVR_COLLECTION_ENABLED and deploy the prior app revision; leave the additive table/migration in place. Existing native Events records and collector/Pulse credentials are unaffected. Do not reset or restore the entire Events database to undo imported listings.

## Primary discovery list

GET /api/v1/public/events now merges native and imported summaries before pagination, using one total and stable global sorting. ImportedEventSummary is an explicit alternative in the API contract; it retains source attribution and nullable dates without fabricating native tickets, ownership or a detail page. Native-only sitemap entries are preserved. The first Upcoming list renders both card kinds, and the separate imported section has been removed from public and dashboard discovery. Unknown type, format, price, category and on-platform registration facts do not satisfy those filters.

## Admin source management

/admin/sources lists this application's collector sources and supports create, edit, disable and delete. All requests go through admin-only backend endpoints; browser requests never carry collector keys. Advanced mappings, metadata and query parameters are JSON. Deletion removes a source from future collection runs and does not erase previously imported events. Deploy the collector DELETE /v1/sources/:sourceId endpoint first. The application key must have sources:read and sources:write; the existing Events read/run-only production key needs this additional scope at rollout. Keep provider credentials attached by ID; do not paste provider keys into source configuration.
