# Event platform workflow map

Research date 27 November 2026. The signed-in Eventbrite review used a private draft named “NovrEvents private workflow review.” A draft can be reached from the account’s Events list. Availability of tools depends on account, region, plan and publication state.

| Workflow | Evidence from Eventbrite | NovrEvents contract and intended behavior |
| --- | --- | --- |
| Discovery | Public search, location, date, themes, organizer pages and saved events | Preserve public slugs and filters, and present date, place, admission and organizer together. [Lagos directory](https://www.eventbrite.com/d/nigeria--lagos/events/) |
| Authentication | The signed-out registration and sign-in entry share a required email field. Submitting an empty address displayed a validation error. Google, Apple and Facebook were available. The account step links the terms and privacy policy and identifies hCaptcha. Help documents email challenges and optional MFA. The existing organizer session was reused. | Keep password sign-in, verified email, unique handle, session and CSRF controls. Google identity should bind by issuer and subject. Verified Gmail and matching Google Workspace addresses can link to an existing verified account. Other existing addresses use authenticated linking. [Account access](https://www.eventbrite.com/help/en-us/articles/277134/) |
| Assisted creation | Required title, dates/times, venue mode, price or free switch, total quantity. Optional tone, audience, and 2,000-character context. Summary, description, category and tags suggested from title. | An optional NhaAI draft can suggest copy and tags from organizer-provided public facts. Organizer reviews changes. Price, capacity, location, visibility and publication remain explicit. |
| Page builder | Manual title and summary (140 characters), photos/video, long overview, single/recurring schedule, time zone, language and display controls | Reuse the event, agenda, category and speaker models. Preserve one IANA zone per schedule. Validate end after start. Design recurring occurrences separately from the parent event and each ticket inventory. |
| Location | Venue, online or to be announced. Manual venue requires name, address 1, city and country. Address 2 and region are optional. Reserved seating appears for venues. | Store venue and online access separately. Never include restricted join URLs in discovery or flyer data. Keep online-only, in-person and hybrid modes supported. |
| Event information | Age, door time, parking, FAQs, lineup and agenda are optional sections. Parking disappears for a TBA venue. | Show only applicable sections in the public page. Keep speaker/order relationships with event-owned records. |
| Tickets | Paid, free and donation. Free disables price. Name (50), quantity, sales dates/times, optional description (2,500), visibility schedule, min/max, channel, eTicket, will call, optional check-in window and sell-out alerts. Sections share capacity. | Reservation, payment, attendee and admission credentials need separate records. Stock and per-order limits belong in a transaction. Never use a browser-calculated amount as payment authority. |
| Order form | The draft defaulted to collecting name and email from the buyer. Each-attendee collection is optional. The organizer can split questions before and after payment, allow later contact edits, set a completion deadline and add checkout instructions. The screen derives question count and estimated completion time. The help center describes conditional follow-ups and per-ticket rules. | Reuse the existing versioned conditional form engine and server-side submission evaluation. Store order-level and attendee-level answers separately when checkout is introduced. [Custom questions](https://www.eventbrite.com/help/en-us/articles/228823/how-to-create-custom-questions-for-attendees/) |
| Organizer operations | Order confirmation, waitlist, orders, guest lists, add attendees, emails, check-in, reports and analytics. Some controls disabled in draft. | Build on existing registrations, review queues, attendance, communications, tasks, certificates and analytics. Enforce event ownership and team permissions at every mutation. |
| Organization | Events, orders, marketing, reporting, finance, settings and apps were visible in signed-in navigation. | Keep customer tickets and organizer tools in the same identity; platform administration uses a separate guarded entry. Financial workflows need a merchant contract, currency and payout policy. |
| Promotion | Eventbrite documents shareable QR flyers. | Offer an original poster studio with five treatments, editable copy, a stable public event destination and print/PDF. QR must identify the listing, never an attendee or private admission credential. [Product updates](https://www.eventbrite.com/product-updates) |
| Planner requests | Product-specific extension | Capture contact, expected attendance, date/location and scope. Admins triage new requests. Private contact details must never appear in discovery, SEO, or model prompts. |

### Derived values and trust boundaries
The server owns immutable IDs, actor identity, permission scope, issued ticket identifiers, accepted quantities and aggregate counts. The client may preview dates, layouts and total estimates. The API revalidates domain invariants. Draft links, access keys, ticket codes, attendee data and checkout sessions must stay out of canonical URLs and sitemaps.

### Evidence limits
The live review reached manual draft creation, ticket setup, advanced ticket controls and organizer menus. The live order form and disabled-by-default waitlist were also inspected. Waitlists can open at capacity or when a visible ticket type sells out. Maximum list size, optional phone collection and a timed invitation are documented. [Waitlist controls](https://www.eventbrite.com/help/es-mx/articles/811539/como-configurar-una-lista-de-espera-de-un-evento/) Paid checkout, provider settlement, refunds, reserved seating, MFA enrollment and post-publication tools still require independent end-to-end verification. Full new-account registration was not completed in the existing signed-in account.

### NovrEvents delivery and remaining differences

| Area | Available in NovrEvents | Eventbrite workflows still outside this release |
| --- | --- | --- |
| Guest preparation | Organizers set minimum age, accessibility notes, venue parking, a doors-open offset and ordered questions and answers. Public details derive doors-open time from the event’s start and time zone. Online-only events omit venue details. | Reserved seating and seat selection. |
| Ticket orders | One registration per attendee, free tickets, reviewed applications, optional free and paid add-ons, NGN hosted checkout, final server-side verification, protected ticket QR, PDF and duplicate check-in detection. Test charges are verified in Paystack test mode, release the reservation and do not credit organizer settlements. | Multi-attendee baskets, buyer versus guest answers, post-purchase questionnaires, donation tiers and promotional codes. [Eventbrite discounts](https://www.eventbrite.com/help/en-us/articles/448974/create-a-discount-on-tickets/) |
| Capacity and scheduling | Event and ticket-type limits, transactional reservations, hold expiry, agendas, one time zone per event and event duplication. | Waitlist invitation expiry and recurring occurrences with separate inventory. [Time slots](https://www.eventbrite.com/help/en-us/articles/101829/) |
| Settlement | Organizers can set a Nigerian bank destination and request eligible centrally collected proceeds. Staff can approve, decline and reconcile from the settlement desk. Live bank-transfer acceptance is outstanding. | Self-service refunds. [Eventbrite payment processing](https://www.eventbrite.com/help/en-us/articles/426093/getting-started-with-eventbrite-payment-processing/) |
| Promotion | Five customizable flyer designs, QR links to registration, PDF export, a public flyer link and planner requests. | Attribution reporting across campaigns and marketing integrations. |

The private draft provided organizer-side evidence. It did not establish the behavior of published settlement, refunds or a newly registered Eventbrite user. Automated checkout tests use provider fixtures. The hosted merchant test is recorded in the acceptance results below.

### Account entry and form workspace, 28 November

The signed-out Eventbrite entry showed one email field, a Continue action, social sign-in and a human-check notice. Its account help describes emailed codes. NovrEvents uses a self-hosted human check and a six-digit code. First-time email entrants set a password. Returning verified members can use either a code or their password. Google can enroll a new account or sign in a returning member through the same action. Gmail sending requires its own administrator grant. [Eventbrite account help](https://support.eventbrite.com/hc/en-us/articles/37233967299858-Log-in-to-Eventbrite-troubleshooting-guide)

On an attendee’s registration, event managers can inspect the five most recent ticket emails and resend the existing PDF to the registered address. A queued message or a request in the past minute prevents a duplicate copy. Resending keeps the original ticket and seat. Check-in staff retain attendee lookup access.

Organizers can filter form lists by publication status and purpose. The builder groups the outline and question settings under Edit questions. Preview form presents the respondent view. Both use the same form definition and conditional rules.

### Coverage of the production brief

| Area | Implementation and acceptance boundary |
| --- | --- |
| Public experience | Landing, discovery, event details, organizer profiles, event planning, ticket help, guides, legal pages, shared header/footer, original photography, cookie choices, sitemap and robots. Published events supply listing data. |
| Portal | Attending and Organizing have distinct overview views. Forms support publication and purpose filters, a question editor and guest preview. Event setup links directly to basics, schedule, location, registration and branding. Administration is role-guarded. |
| Promotion | Flyer studio provides five editable layouts, print/PDF, a public flyer route and a registration QR. Planner requests appear in administration. |
| Infrastructure and payments | Same-origin web requests proxy to the API. GitHub Actions verifies changes before deploying the release to Contabo. Paystack uses NGN in test mode. Live transactions and payouts require a deliberate mode change and merchant acceptance. |
| Identity and messaging | Password, code and Google entry share the Events account. Gmail sending requires an independent send-only grant from the designated mailbox. Delivery becomes active after Google accepts the confirmation message. |
| Assisted creation | Verified organizers can request a description draft when a dedicated NhaAI key, model and service endpoint are configured. Applying the draft and publishing the event are organizer actions. |
| Quality and security | Desktop and mobile browser checks cover signup, discovery, form creation, attendee check-in, planner requests and flyer sharing. The build also checks the generated API contract, production dependencies, authentication, ownership and ticket boundaries. |

### Local acceptance, 28 November

- An organizer created a ticket tier, selected Gallery, changed it to Boarding Pass and reloaded the editor. The saved design persisted. An issued guest ticket downloaded as a single-page PDF from desktop and phone. Browser checks also issued four tiers on an unlisted local event. At 1360 and 320 pixels, all eight screen and PDF pairs decoded to the same admission. The organizer name and supplied mark appear alongside a separate NovrEvents signature on every design. Linked organizations supply the preferred mark, followed by event artwork and a publicly visible organizer avatar. Organizers without artwork have a monogram.
- The local ₦45,000 forum had a complimentary default tier underneath its paid price text. Paid listings now require an explicitly priced tier or an explicitly complimentary one. The public form opened Paystack test checkout for ₦45,000. The hosted security challenge prevented completion of this particular charge in the automated browser.
- Saving an event opened sign-in over its detail page, and password sign-in returned to the same saved event. The calendar action provided the event time and venue in Google Calendar and an Apple/Outlook calendar download. Private events use the downloaded calendar file.
- A guest submitted a payment complaint and received a case reference. The signed-in admin support desk owns subsequent case status. The planner requires the event date and guest count. Discovery price, location and registration notes wrapped at 320, 390, 768 and 1360 pixels.
- The isolated test mailbox received the signup code, returning-member code and reset link. The browser used all three and signed in after changing the password. See the subsequent acceptance run for the member Google callback and the remaining Zoho checkpoint.

### Hosted checkout and member acceptance on localhost

An organizer created the unlisted Lagos Print & Paper Social with free entry, a ₦3,500 bookbinding workshop, a ₦750 paper sampler and a complimentary postcard. A separate signed-in member chose the workshop and both add-ons. Paystack hosted checkout displayed ₦4,250 and returned to localhost. The server verified a successful NGN test charge of 425,000 kobo and recorded `TEST_PAID`. The test released the seat, issued no live admission and generated no organizer settlement.

A separate complimentary booking issued a ticket with the postcard. Its registration showed the purchased add-on. Both the download and the email attachment opened as single-page PDFs. Add-on prices are frozen at registration. Removing an offered add-on preserves existing orders. The current catalog permits one of each selected add-on per attendee. Stock limits and quantities per add-on remain outside this version.

The localhost member flow delivered signup codes, returning-member codes and reset links through the loopback SMTP inbox. A disposable member completed password recovery and signed in with the changed password. The designated member completed Google sign-in and returned to the dashboard through a dedicated development client. Local email is captured in the preview inbox. Phone delivery remains disabled.

The supplied ticket passed browser and PDF QR checks on desktop and mobile. The event listing showed the city, price and separate payment note at 320, 390, 768 and 1360 pixels. Planning and help accordions passed keyboard checks and each footer showed one mascot. The planning brief required both the date and guest count.

Automated staff access checks cover invitation expiry, verified subject binding and compulsory authenticator verification. A regular member received HTTP 403 on the staff desk. On localhost, the dedicated Events staff client returned a verified Zoho identity for the invited support desk account. NovrEvents consumed the invitation. Opening the admin dashboard before authenticator verification returned the user to setup. After the account holder verified their code, the same browser loaded Platform overview and the protected Planning requests workspace. The localhost database confirmed an active admin account linked to Zoho, a confirmed staff authenticator and a staff session that had completed MFA.

Email verification and authenticator challenges share a six-box input. Desktop and mobile browser checks cover leading zeros, whole-code paste, individual digit replacement, keyboard navigation and incomplete input. A disposable localhost member completed email verification and authenticator enrollment using this control.

### Staff portal acceptance, 28 November 2026

| Area | Evidence |
| --- | --- |
| Production staff entrance | The invited Support Desk account reached Overview, Users and Configuration after Zoho sign-in and authenticator verification. |
| Local account and organizer review | A new account registered and verified its email. It created an organization and published an event through the application. Staff found the account by email, paged the directory, suspended and reinstated the account and organization, and filtered by role and status. |
| Local moderation and intake | A visitor reported the published event. Staff flagged the event, resolved the report, marked a support enquiry as contacted and closed a planning brief. The status filters and audit entries reflected the actions. |
| Local configuration | Staff created and hid a directory category. Changing the conference photograph persisted after reload. The original photograph was restored. |
| Payments and settlements | The local payments queue displayed existing Paystack test receipts. An isolated payment-provider simulation covered checkout, fees, the settlement hold, decline, resubmission, review and one confirmed transfer. Closing the review cleared the approval checkbox. No funds moved. |
| Layout and input | Staff tables were checked at desktop, tablet and phone widths. The phone layout labels each field, and the user role selector supports keyboard selection. |

To repeat the intake check, run `npx playwright test e2e/staff-intake.spec.ts` in the frontend with localhost and its development email integration running. The test creates local records through the registration page and product endpoints. The API test suite includes `settlement-workflow.test.ts` for the isolated transfer review and `staff-access.test.ts` for invitations and authenticator boundaries.

## Organizer and member acceptance on localhost

On 29 November 2026, an organizer created and published the unlisted **Lagos Ink and Paper Weekend** through the event editor. A separate member account verified its email, set a password and placed the order. Workshop photography was uploaded through the branding form. The registration, order, organization and check-in records came from normal application workflows.

| Workflow | Observed result |
| --- | --- |
| Paid admissions and extras | A ₦3,500 Bookbinding workshop ticket, a ₦750 Archival paper pack and a complimentary Studio postcard produced a ₦4,250 order. Paystack’s hosted test checkout returned to the local confirmation screen with payment verified. |
| Ticket email | Mailpit received the sample ticket from the configured Cybernovr Gmail address. The 109,684-byte attachment opened as a one-page Gallery ticket with the correct event, organizer, holder and admission. It displayed **Test • No entry** and had no scannable credential. |
| Admission and check-in | The same buyer booked the free Studio open house, opened its ticket in the wallet and downloaded the PDF. The organizer checked in the ticket by its code. A repeat scan returned **Already used**. The confirmation email contained a separate 115,510-byte PDF for the free admission. |
| Organizer operations | Added a speaker and agenda session, completed a task and checklist item, sent an announcement to the confirmed member, exported the attendee CSV, saved a certificate template, opened its PDF preview and issued a certificate for the checked-in attendee. |
| Collaboration | Created an organization, added the member and opened its member view. Separately granted event check-in access, verified the ticket editor restriction, then removed the event role and verified that the account lost access. |
| Member controls | Updated the member profile and checked persistence, changed an email preference and restored it, cleared unread notifications, and opened the ticket wallet at desktop and phone sizes. |
| Layout and navigation | Reviewed all 34 organizer and member routes at widths of 320, 390, 768 and 1366 pixels. Retested the overflowing event editor, attendee search and filters, task date picker and keyboard event-section navigation after the fixes. |

The sandbox payment releases its inventory hold and produces a sample ticket email. Live admission still requires a verified live payment or a confirmed free registration. The wallet filters on confirmed admission with a valid ticket before counting and paging. The upcoming agenda keeps pending and confirmed registrations. The full registration history also includes released test orders.

The provider-backed payment and all mail checks above ran against the local preview and Mailpit. Settlement holds and approvals have isolated provider tests. Physical camera scanning, bank transfers and Gmail inbox delivery are outside this run.

Verification included 242 backend tests, 37 frontend unit tests and 40 distinct Playwright cases across the suite and focused reruns. After the final agenda filter change, the 24 checkout and registration tests passed again. The signed-in preview showed one valid ticket in both the wallet and the upcoming agenda, and both orders in registration history. The frontend and API production builds passed.
