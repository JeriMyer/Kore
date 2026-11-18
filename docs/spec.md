# Kore — Product Specification & Design Brief

*The operating system for Nigerian private schools. Working draft for build, design, and stakeholder alignment.*

The living copy of this document is the Claude Doc "Kore — Product Specification & Design Brief". This file is the repo's copy for builders. When the two disagree, raise it; do not silently pick one.

## 1. What Kore Is

Kore is a school operating system. It is the single platform on which a Nigerian private school runs its money, its attendance, its communication, and its academic records — and the single window through which parents see their children's school life.

It is not a fee app, a messaging tool, or an attendance gadget. Those are modules. The product is the whole: one source of truth for the school, administered by the proprietor, operated by the bursar and staff, and experienced daily by parents.

**Positioning, by audience**

- **To a proprietor:** Kore runs your school's operations end to end — fees, attendance, staff, parents, records — so you always know where your school stands and your teachers are paid on time.
- **To a parent:** Kore tells you your child is safe, what you owe, and what is happening at school, without a single phone call.
- **To a teacher:** Kore takes paperwork off your hands and keeps parents from messaging you at midnight.

**Build stance.** The full operating suite is built from the start. Lending (school working capital and parent fee credit) is deliberately excluded until Kore holds enough real collection and attendance data to underwrite responsibly.

**Rollout stance.** Every module is built, but each pilot school has modules switched on in sequence — fee collection first, then attendance and parent alerts, then academics — so schools adopt at a manageable pace and the team learns from live use.

**Zero-friction principle.** Nothing in Kore requires a school to buy new hardware or reprint anything to get started. Hardware is always an upgrade path, never a prerequisite.

## 2. Users and Roles

Kore serves five roles on one platform. Each role sees only what it needs, enforced by permissions at the data level, not just hidden in the interface.

| Role | Relationship to Kore | Primary device | What they see |
| --- | --- | --- | --- |
| Proprietor / Principal | The buyer and decision-maker | Laptop and phone | Whole-school command view: money, attendance, staff, reports, approvals |
| Bursar / Admin | The daily operator | Laptop | Student records, fee schedules, reconciliation, reminders, payment plans, payroll, announcements, absence follow-up |
| Teacher | The adoption gate | Phone | Own classes only: register, gradebook, scheme of work, parent messages |
| Parent / Guardian | The retention moat | Phone | Own children only: arrival and pickup, fees and payment, calendar, results, messages |
| Gate officer | The check-in point | Locked Android phone or tablet | Scan screen, child name and photo, authorised pickup adults |

A sixth role — **Head Teacher / Vice Principal** — has oversight of all classes and staff attendance, with no access to school finances.

**Identity rule.** A person's identity is global (their phone number). Their roles are per school. One parent with children at two Kore schools logs in once and sees both children, each under that school's branding. A teacher working at two schools holds separate roles at each, and neither school sees the other's data about them.

## 3. Tenancy

Every school is a tenant on one shared platform.

- **Isolation (POC and early scale):** a single shared Postgres database where every record carries a school identifier, and row-level security guarantees a school can only ever read or write its own rows.
- **Upgrade path:** the data model is designed so a large school or group can be moved to its own dedicated database later without rebuilding.
- **School groups:** a group layer sits above schools, so a proprietor with multiple campuses gets one combined view while each campus remains separate.
- **Tenant profile:** school name, logo, brand colour, subdomain (schoolname.getkore.co), term calendar, fee schedules, attendance cut-off time, SMS/WhatsApp sender name, enabled modules.
- **Money separation:** each school's student virtual accounts settle only into that school's own bank account. Funds from different schools never mix.
- **Data ownership and exit:** the school owns its data. A full, clean export is available from day one.
- **Onboarding target:** a new school is fully set up — profile, roster, fee schedule, virtual accounts, parent invites — in a single visit.

## 4. Access and Sign-in

| Role | Where they go | How they sign in |
| --- | --- | --- |
| Proprietor / Bursar | School-branded web portal (schoolname.getkore.co) on laptop; same portal on phone | Phone or email + password, confirmed by one-time code |
| Parent | Invite link by WhatsApp/SMS; web app saved to home screen | Phone number + one-time code. No password. Children appear automatically |
| Teacher | Invite link by SMS; staff web app | Phone number + one-time code. Lands on today's register |
| Gate officer | Gate device set up once by admin, locked to the gate screen | No login. Admin PIN to unlock settings. Every scan logged to device and time |

Only roles that touch money use passwords. Everyone else signs in with phone and code — nothing to forget, nothing to train.

## 5. Modules

Kore is built as a set of modules on one shared data layer. All are built; each is switched on per school.

### 5.1 Fees and Collections (the core)

- **Fee schedules** per class, arm, and term, with line items (tuition, PTA, uniform, excursion, transport, lunch).
- **Automatic invoicing** at the start of each term, delivered to parents in-app and by WhatsApp/SMS.
- **A virtual account per student**, provisioned through licensed banking partners. Every payment into it is matched to that child automatically — no name-matching, no bank-alert hunting.
- **Live collections dashboard:** expected, collected, outstanding; aged arrears by days overdue; drill-down by class and by family.
- **Reminders:** one-tap per parent, bulk by class or by arrears band, and scheduled automatic reminders.
- **Payment plans:** bursar drafts instalment arrangements; Kore tracks each instalment and flags misses.
- **Exception handling:** cash, cheque, and wrong-channel payments recorded manually with an audit trail.
- **Receipts:** automatic, digital, shareable.
- **Settlement:** funds settle to the school's own nominated bank account.

### 5.2 Attendance

**Default recommendation: biometric check-in and check-out at the gate**, because it cannot be faked by passing a card to a friend.

| Situation | What Kore does |
| --- | --- |
| School already has a biometric device | Integrate with it. Devices that push check-in logs to the cloud feed Kore directly; Kore sends the parent alerts. The school keeps its hardware |
| School wants biometrics, has none | Advise on an affordable cloud-connected device; one or two at the gate |
| School prefers cards | Use the existing ID card: map its student number or barcode, or add a QR or NFC sticker. No reprinting. New smart cards only if the school wants them |
| School wants nothing new | Teacher register on the staff app, plus gate officer search-and-tap on any Android phone |

**Anti-fraud on cards:** every scan shows the child's photo on the gate screen so the officer confirms the face. The teacher register runs as a second check on every model.

**Check-out and pickup:** at closing time the gate screen switches to check-out and shows the photos of adults authorised to collect each child. A "not authorised" flag alerts the admin and the parent instantly.

**Offline mode:** gate scans are stored on the device when the network drops and synced, with alerts sent, as soon as it returns.

### 5.3 Absence Check-in

1. The school sets a daily cut-off time (for example 08:30).
2. At cut-off, Kore compares the expected roll against check-ins.
3. The admin dashboard shows a live **Absent Today** list by class, with each parent one tap away.
4. Each absent child's parent automatically receives: "Your child has not arrived at school today. Please let us know all is well."
5. The parent replies with a reason (sick, travelling, running late). The reason appears on the dashboard and the teacher's register.
6. No reply within a set window (for example one hour) → the child is flagged for a personal call from the admin.

Parents can report absences in advance. Alerts pause automatically on holidays, mid-term breaks, and non-school days.

### 5.4 Announcements and Communication

- **Composer** with attachments and saved templates (resumption, mid-term, PTA, exam timetable).
- **Audience targeting:** whole school, section (nursery, primary, secondary), class, parents owing fees, individual families, staff only.
- **Channels:** in-app always; web push where enabled; WhatsApp and SMS as selected. An estimated messaging cost is shown before sending.
- **Acknowledgement button** for items that need a response (consent forms, excursion permission).
- **Delivery and read tracking** per recipient.
- **Approval flow:** bursar or admin drafts, proprietor approves, where the school wants it.
- **Parent–teacher messaging** with quiet hours: messages after a set time are held until morning.

### 5.5 Academics

- Class registers, subjects, and timetables.
- Gradebook: scores entered through the term; report cards generated automatically with templated comments.
- Results released to parents in-app.
- Scheme of work and lesson materials, uploaded once and shared with students and parents. Curriculum visibility to parents is opt-in per school.
- School calendar: terms, holidays, exams, events.

### 5.6 Staff and Payroll

- Staff records and roles.
- Staff attendance from the same check-in system.
- Payroll: salary calculation, statutory deductions, and disbursement through payment partners.

### 5.7 Reports and Compliance

- One-click reports for the proprietor and board: collections, arrears, attendance, enrolment.
- Ministry and OEQA-style reports produced from data the school already captures daily.
- Full audit trail on every money and record change.

### 5.8 Excluded until the data supports it: Lending

School working capital and parent fee credit are deliberately not built now. They are designed in only once Kore holds enough collection and attendance history to underwrite responsibly, and only with licensed lending partners.

## 6. Notifications and Channels

Every notification is delivered in the web app. Critical ones are also guaranteed through WhatsApp or SMS, because web push alone is not reliable on every phone.

| Channel | Role | Notes |
| --- | --- | --- |
| In-app inbox | Always on | Every alert lands here for every user, on every device. Nothing is ever lost |
| Web push | Bonus, where enabled | Works well on Android Chrome. On iPhone it works only after the web app is added to the Home Screen, permission must be requested from a user tap, and Apple does not guarantee delivery |
| WhatsApp | Primary outbound channel | Via the official WhatsApp Business Platform through a provider (e.g. Termii, Infobip, Twilio). Business-initiated messages use Meta pre-approved templates. Parent opt-in captured at onboarding |
| SMS | Fallback | For parents not on WhatsApp, or when a WhatsApp message fails |

**Critical alerts (always WhatsApp or SMS in addition to in-app):** arrival, absence, pickup and unauthorised-pickup, fee due and overdue, payment received.

**WhatsApp specifics**

- Templates to pre-approve at launch: arrival, absence check-in, pickup, fee invoice, fee reminder, payment receipt, general announcement.
- When a parent replies, the school may respond freely within Meta's customer-service window — used for absence replies.
- **Sender model:** one shared Kore number with the school named in every message (launch). A dedicated, verified number per school is a premium upgrade.
- The API cannot post into existing parent WhatsApp groups. Kore messages each parent individually, with delivery and read receipts.
- Messaging is paid per message by category; cost estimates are shown to the school before any broadcast. Current Nigerian rates to be confirmed with the chosen provider.

**iPhone onboarding requirement:** the parent onboarding flow explicitly walks iPhone users through "Add to Home Screen" and presents a "Turn on alerts" button.

## 7. Platform and Architecture

**Web apps first.** All surfaces ship as installable, mobile-first web apps (PWAs) for speed of testing and proof of concept. Native apps are a later decision driven by usage data.

| Surface | Users | Form |
| --- | --- | --- |
| Admin portal | Proprietor, Bursar, Head Teacher | Desktop-first web app, fully responsive |
| Parent app | Parents | Mobile-first PWA, home-screen installable |
| Staff app | Teachers and Gate officers | Mobile-first PWA; screens determined by role. Gate mode runs locked in kiosk mode on an Android device |

**Stack**

| Layer | Choice | Why |
| --- | --- | --- |
| Frontend | Next.js + TypeScript | One codebase for all surfaces; strong PWA support |
| Styling and components | Tailwind CSS; accessible primitives (Radix) added as needed; Sonner, Vaul; motion sparingly | Accessible, consistent, fast to build; native-feeling mobile interactions |
| Database and auth | Supabase (Postgres) | Row-level security for tenant isolation; phone-number login with one-time codes |
| Hosting | Vercel (Pro plan for commercial use) | Native Next.js hosting; wildcard subdomains for school portals |
| Scheduled jobs | Vercel Cron | Absence cut-off checks, scheduled reminders |
| Background jobs and queues | Inngest or Trigger.dev | Bulk announcements and large sends without timeouts |
| Messaging | Provider covering WhatsApp + SMS (e.g. Termii) | One integration, two channels |
| Payments and virtual accounts | Two or more licensed payment / banking partners behind an abstraction layer | Partner-flexible routing for uptime and pricing |

**Hardware boundary.** Browsers cannot talk directly to biometric devices, and Safari does not support Web NFC. Therefore:

- Biometric integration uses devices that push their logs to the cloud; Kore receives those logs.
- NFC and camera QR scanning at the gate run on Android devices.

**Data protection.** Kore holds children's personal data. Before the first live school: confirm with counsel how the Nigeria Data Protection Act applies to hosting data outside Nigeria, capture parental consent (explicit consent for any biometric data), and publish a school-facing data policy.

## 8. Design Brief

Kore must look and feel like an operating system for an institution — authoritative, calm, and complete — not a lightweight app. A proprietor opening the portal should feel they are running their school from a command centre. The visual direction is Paystack-like: white surfaces, deep navy ink, one confident accent, Inter throughout, flat and data-forward.

### 8.1 Design principles

1. **Institutional weight.** Restrained palette, strong typography, generous structure, nothing playful in the admin experience.
2. **Clarity before density.** Every screen leads with its single most important answer: what is owed, who is absent, is my child safe.
3. **One system, many densities.** One shared design system; each role gets a layout tuned to its task and device.
4. **Built for real conditions.** Mid-range Android phones, patchy data, harsh sunlight at the gate, shared devices. Fast, light, legible.
5. **Plain language.** No jargon. "In school since 07:38", not "Check-in event recorded".
6. **Trust signals everywhere money moves.** Clear confirmations, receipts, audit trails, and named counterparties.

### 8.2 The command-centre experience (Proprietor / Principal)

- **Home is a command centre:** a top band of the school's vital signs — collected this term, outstanding, today's attendance rate, staff present — each with a drill-down.
- **Below:** items needing a decision (payment plans to approve, flagged absences, unauthorised pickup alerts, announcements awaiting approval).
- **Global navigation** across the whole school: Finance, Attendance, Students, Staff, Academics, Communication, Reports, Settings — always visible on desktop, collapsed on mobile.
- **Global search** across students, parents, staff, and payments.
- **Group view** for multi-campus owners.

### 8.3 Role-by-role layout

| Role | Layout character | Key screens |
| --- | --- | --- |
| Proprietor / Principal | Command centre; glanceable, authoritative | Vital signs, decisions queue, reports, group view |
| Bursar / Admin | Workstation; dense, fast, keyboard-friendly | Collections table with filters and bulk actions, reconciliation queue, payment plans, Absent Today, announcement composer |
| Teacher | One-handed mobile; minimal | Today's register (one tap per child), gradebook, messages with quiet hours |
| Parent | Calm, reassuring mobile | A card per child: today's status, fee balance with a single Pay button, upcoming events, inbox |
| Gate officer | Kiosk; maximum legibility | One scan action, child's photo large, green/red result, authorised pickup adults at check-out |

### 8.4 White-label theming

- Each school supplies a logo and a brand colour. The brand colour is used as the **accent** — header, primary buttons, highlights.
- Kore owns the neutrals, typography, spacing, and status colours so every school's Kore remains legible and consistent.
- Automatic contrast check: if a school's colour fails accessibility contrast for text and buttons, Kore darkens it automatically.
- School name and logo appear on sign-in, app icon, header, receipts, and every outbound message.
- A discreet "Powered by Kore" mark in settings and footers.

### 8.5 Visual system

- **Typography:** Inter, tabular figures for money and times. Large, confident numerals on dashboards.
- **Colour:** deep navy ink, white surfaces, one school accent; semantic colours reserved strictly for status. Money states always pair colour with words.
- **Layout:** strict grid, consistent spacing scale, cards for entities, tables for lists of work.
- **Iconography:** one consistent line icon set (Lucide); icons always labelled in navigation.
- **Dark mode:** later; light mode first.

### 8.6 Motion

Purposeful, quick, never in the way (after Emil Kowalski's craft principles). 150–300 ms, ease-out. No animation on high-frequency actions (marking a register, scanning, filtering). Delight reserved for meaningful moments. Respect reduced-motion.

### 8.7 Accessibility and performance

WCAG AA contrast; tap targets ≥ 44 px; full keyboard navigation in the admin portal; light page weight; skeleton states, never blank screens; offline-tolerant gate and teacher screens; every empty state says what to do next.

## 9. Build Approach

Build order follows dependency. Each layer is needed by the next.

1. **Foundations:** tenancy and row-level security, roles and permissions, phone-and-code sign-in, tenant profile and white-label theming, design system.
2. **Students and structure:** schools, sections, classes, arms, students, parents, staff; roster import.
3. **Fees and collections:** fee schedules, invoicing, virtual accounts, payment matching, dashboard, reminders, payment plans, receipts.
4. **Notifications engine:** in-app inbox, web push, WhatsApp and SMS through the provider, templates, delivery tracking, queues.
5. **Attendance:** teacher register, gate app with offline mode, check-out and pickup, biometric log ingestion, Absent Today and absence check-ins.
6. **Announcements:** composer, targeting, approvals, acknowledgements, cost estimates.
7. **Academics:** gradebook, report cards, results, calendar, materials.
8. **Staff and payroll; reports and compliance.**

The clickable prototype (all five roles) is the reference for screens and flows: https://claude.ai/artifact/55BEc2sSdS49GpvNdnuen1

## 10. Open Questions

- Which payment and banking partners provide student virtual accounts, and which two go live first?
- Which WhatsApp + SMS provider, and what are current Nigerian per-message rates?
- Which biometric device models will be supported first?
- Data hosting location and Nigeria Data Protection Act position, confirmed by counsel.
- Pricing model and willingness to pay, to be settled from discovery calls.
- Name clearance: "Kore" vs the Nigerian payments company "Kora"; CAC and trademark searches pending. The product name lives in one constant (`src/lib/brand.ts`) so a rename is cheap.
