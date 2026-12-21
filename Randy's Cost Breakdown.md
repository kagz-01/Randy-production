# Randy Production: Cheapest Sustainable Project Cost Breakdown

**Recommended cheapest fixed development fee:** **KES 320,000**

**Currency:** Kenyan shillings

**Pricing basis:** A fixed build fee for one focused launch release, not an
hourly estimate and not a marketing-revenue guarantee.

**Research date:** 19 December 2026

## Why the previous KES 127,500 price is too low

KES 127,500 is below the realistic minimum for the product that has now been
implemented and reviewed. The delivery is not just a public website. It includes
a database-backed public catalog, homepage CMS, media management, authentication,
role permissions, enquiry handoff, client workspace, Staff workspace, and
Admin operations.

The lowest responsible charge should cover the engineering effort, testing,
deployment configuration, one defect-correction period, and practical
handover. It should not depend on the developer charging below-market or
excluding the work required to launch safely.

## Scope basis

The proposal is based on the actual product areas now present in the project:

- Public website and editorial portfolio
- Published catalog, case details, featured films and media
- Public enquiry-to-proposal booking flow
- Client project portal
- Staff/production workspace
- Admin dashboard and CMS
- Sign-in, invite-only staff access, role routing and server-side permissions
- Private media staging, public media promotion and content revisions
- Studio Updates/events and public event details
- Responsive desktop and mobile layouts
- Database migrations, release build and deployment handover

## Cheapest sustainable investment

| Workstream | Minimum value (KES) | Deliverables included |
| --- | ---: | --- |
| Public website | 38,000 | Responsive homepage, navigation, portfolio presentation, Studio Updates, event and case-detail pages, clear conversion paths |
| Public booking and discovery | 34,000 | Anonymous event enquiry, package guide, room planner, estimate presentation, handoff, confirmation states and mobile sticky actions |
| Homepage and catalog CMS | 42,000 | Homepage editing, published/draft states, catalog CRUD, revisions, media uploads, private staging, public promotion and safe deletion |
| Client portal | 44,000 | Verified client sign-in, project overview, project details, documents, payment milestones and account-level project access |
| Staff/production portal | 48,000 | Role-based `/staff` route, production desk, jobs, briefs, reviews, run sheets, crew, collaboration and assigned-work views |
| Admin dashboard | 52,000 | Enquiry management, people and invite management, roles, operations, finance/receipts entry points, events and content controls |
| Authentication, database and security foundations | 28,000 | Client/staff/admin role resolution, server checks, migrations, access isolation, invite handling and ownership checks |
| Quality assurance and handover | 24,000 | Desktop/mobile checks, migration tests, focused workflow tests, build verification, deployment notes and a release walkthrough |
| Contingency for launch corrections | 10,000 | A small reserved allowance for defects found during the agreed launch acceptance period |
| **Minimum launch fee** | **KES 320,000** | **Cheapest defensible fixed fee for this complete scope** |

## Recommended client-facing price

The lowest sustainable fixed price is **KES 320,000**.

It is appropriate only if this is treated as a focused launch build with:

- The public pages and existing portal structure described above
- No custom native mobile application
- No custom accounting system
- No full payment-provider implementation outside the approved existing
  payment configuration
- No custom third-party logistics or ERP integrations
- No 24/7 support
- No unlimited post-launch feature development

The previous KES 127,500 figure can be used only for a materially smaller
version, such as a brochure/catalogue website plus an enquiry form.

## Cheaper build option

If Randy wants to serve a smaller initial budget, the scope should be reduced
to reduce effort instead of charging less for the full system.

| Option | Fixed fee | Included |
| --- | ---: | --- |
| Public website only | KES 95,000-120,000 | Public pages, portfolio, one enquiry form and basic mobile UI |
| Website plus enquiry and client portal | KES 175,000-210,000 | Public website, enquiry handoff, sign-in and a basic client project view |
| Website, client and Staff portal | KES 220,000-260,000 | Public site, client portal and core staff workflows; limited Admin/CMS controls |
| Full launch system described here | **KES 320,000 minimum** | Public website, CMS, enquiry flow, client portal, Staff portal, Admin dashboard and role controls |

The full system should not be sold for KES 127,500.

## Estimated recurring operating costs

Provider pricing changes over time. The estimates below are planning ranges
before VAT or foreign-exchange movement and should be checked before purchase.

| Service | Cheap launch setup | Monthly estimate |
| --- | --- | ---: |
| Application hosting | Vercel Hobby or lower-traffic Pro plan | KES 0-3,500/month |
| Managed PostgreSQL and Auth | Supabase Free initially, Pro later | KES 0-4,500/month |
| Transactional email | Resend Free initially, Pro if volume grows | KES 0-2,800/month |
| Domain and DNS | Cloudflare Registrar and DNS | KES 1,500-3,000/year |
| Media storage | Supabase included storage allowance, then usage | KES 0-2,000/month at low volume |
| Monitoring and backups | Provider defaults plus manual checks | KES 0-5,000/month |

Planning estimate: **KES 4,000-10,000/month** for a low-volume commercial
launch, plus domain renewal and extra usage.

Provider references used for this estimate:

- [Supabase pricing](https://supabase.com/pricing): Free database with 500 MB,
  or Pro from approximately USD 25/month.
- [Vercel pricing](https://vercel.com/pricing): Hobby hosting from USD 0; Pro
  from approximately USD 20/month.
- [Render pricing](https://render.com/pricing): an alternative low-cost deployment
  and Postgres provider, but it is
  not the current proposed primary setup.
- [Resend pricing](https://resend.com/pricing): Free 3,000 emails/month, or Pro
  from approximately USD 20/month.
- [Cloudflare Registrar](https://www.cloudflare.com/domains/): domain names at
  registry cost without add-on markup.

## Value and cost justification

The price reflects the cost of the complete connected system:

- The public website is the acquisition and portfolio layer.
- The CMS makes it maintainable without developer intervention.
- The enquiry flow converts interest into a tracked lead.
- The Staff/production workspace replaces spreadsheets and manual coordination.
- The client portal provides one reliable source of project and payment status.
- The Admin dashboard controls access and operating information.
- Server-side permissions protect all of these surfaces from unauthorized use.

The full implementation is more valuable than a collection of individual pages
because users can move from portfolio discovery to enquiry, availability
review, account creation, proposal, contract and project progress.

## Scope exclusions

Unless expressly added to the signed scope, this fee excludes:

- Native iOS or Android apps
- Custom advertising or SEO campaigns
- Unlimited content writing or branding
- Advanced accounting or tax-filing automation
- Fully custom payment-gateway development
- Hardware, equipment, venue or ticketing-provider fees
- Hardware networking or on-site show support
- Independent penetration testing
- 24/7 support and guaranteed response-time agreements
- Long-term maintenance

## Suggested milestone payments

| Milestone | Share | Amount (KES) |
| --- | ---: | ---: |
| Scope, architecture and design approval | 40% | 128,000 |
| Public, CMS and workspace core review | 35% | 112,000 |
| Acceptance checks, migration and handover | 25% | 80,000 |
| **Total** | **100%** | **320,000** |

## Acceptance and change control

Before work starts, the parties should agree:

- Exact page and role scope
- Production environments and provider accounts
- Supabase or alternative database setup
- Email and sign-in provider configuration
- Enquiry and proposal acceptance rules
- Desktop/mobile browser and accessibility targets
- Test, defect and handover criteria
- Delivery date and change-request process

Any requested page, role, integration or workflow outside the signed scope
requires written approval and a separate estimate.
