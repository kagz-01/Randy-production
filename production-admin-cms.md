# Randy Production Admin CMS

## Overview

Build a production-grade Admin workspace so authorized Randy Production staff
can manage public catalog, homepage, event, and media content without code
changes. Preserve the existing visual system and keep operational, financial,
and commercial controls behind separate permissions.

## Project type and stack

- Web application: TanStack React Start, React, TypeScript.
- Database: Supabase PostgreSQL with ordered SQL migrations.
- Media: Supabase Storage; the current public bucket serves published media.
- Deployment: Vercel; privileged storage operations remain server-side.

## Approved decisions

- Deliver catalog and media CRUD as the first CMS vertical slice.
- Use drafts, authenticated preview, explicit publish, revision history, and
  rollback.
- Use built-in roles with module permissions; do not build arbitrary custom
  role definitions in the first release.
- Content Editors may publish and roll back their own content.
- Only the Owner may grant or revoke Admin access. Admins may assign ordinary
  module roles. Never allow removal or demotion of the last Owner.
- Keep job title/team separate from authorization.
- Keep draft media private; publish media to public storage only when content is
  published. Never expose the Supabase secret key to browser code.

## Success criteria

- Existing public pages continue to work with seeded database content before
  any new content is published.
- Public requests read only published, validated content.
- Every content and role mutation is authorized on the server and recorded in
  an audit trail.
- Admins can create, edit, preview, publish, reorder, archive, and restore
  catalog stories and associated media.
- Draft media is not anonymously readable; published media is served from the
  existing public storage path.
- Admins can manage the homepage hero and selected typed sections without
  arbitrary HTML, script injection, or unrestricted layout changes.
- Built-in roles grant only their documented modules; the last Owner remains
  protected.
- Mobile, keyboard, validation, migration, typecheck, lint, and build checks
  pass.

## Architecture

- Move portfolio records and media ordering from `src/data/portfolio.ts` into
  relational content tables; seed the current catalog before switching reads.
- Store homepage content as validated, versioned section data with explicit
  schemas for the hero, service/story sections, trust strip, and calls to
  action—not a free-form page builder.
- Keep a stable published revision separate from the editable draft so public
  reads cannot expose incomplete changes.
- Add private staging storage for draft uploads. A server-authorized flow
  creates scoped upload URLs; publishing copies approved objects to the public
  bucket and updates references. Deletion is blocked while media is referenced.
- Centralize built-in role definitions and permission checks. Apply checks to
  server functions, not only navigation or buttons.
- Audit content publication, role assignment, and sensitive setting changes.
- Preserve existing `profiles.role` semantics for client/staff/admin
  compatibility while introducing explicit administrative role assignments.

## Phased tasks

### Phase 1 — Authorization foundation

- Add explicit built-in role assignments and permission checks.
- Bootstrap the configured studio owner without removing current admin access.
- Enforce owner-only Admin grants, ordinary module-role grants, and last-Owner
  protection.
- Keep staff position/team labels separate from permission roles.
- Verify denied server operations, invite acceptance, role changes, and legacy
  Admin access.

### Phase 2 — Catalog and media CMS

- Add migrations and seed the current portfolio with a reversible fallback.
- Add media metadata, upload validation, ordering, private draft preview,
  publication, archive, revision history, and rollback.
- Add Admin forms and public database-backed reads while preserving existing
  routes and content.
- Verify create/edit/reorder/preview/publish/rollback and public visibility.

### Phase 3 — Homepage CMS

- Move hero video/poster, headline, CTA, and selected typed sections into
  versioned content.
- Add preview, publish, restore, accessibility fields, and responsive checks.
- Keep quote-calculation logic outside ordinary marketing content editing.

### Phase 4 — Complete Admin console

- Add role-aware site settings, SEO/social metadata, and approved reusable
  content settings.
- Extend existing bookings, operations, finance, events, and knowledge tools
  rather than duplicating them.
- Add searchable audit history, safe exports, and non-secret integration
  health indicators.

### Phase 5 — Verification and release

- Test authorization on direct server calls, not just UI visibility.
- Test migration safety and seeded-data parity.
- Exercise all CMS workflows on desktop and mobile; check keyboard and
  accessibility behavior.
- Run focused tests, auth invariants, typecheck, lint, and production-style
  build before release.

## Current milestone

Phase 1 authorization foundation is in place. Phase 2 is in progress:

- The catalog migration adds draft/published state and immutable content
  revisions; the initial published records are seeded once from the existing
  portfolio without overwriting later CMS edits.
- Admin catalog operations are guarded by server-side content permissions and
  audited. Content Editors can edit, publish, and roll back only stories they
  created; Owners and Admins can manage all stories.
- Read-only catalog access returns published stories only, and the editor
  exposes write and publish actions only when the assigned role grants them.
- Work, case-detail, and Case Forge pages read published database content.
  Draft changes stay out of public reads until an explicit publish.
- The current editor can manage story copy, service, order, archive/restore,
  approved public media URLs, private uploads, signed previews, and published
  history. Verified staged media is copied to the public bucket on publish.

Reference-aware media cleanup is implemented: draft saves and deletion
serialize on media-asset rows, and assets referenced by current story content
or revision history cannot be removed. The Media Library lets authorized
editors remove unused uploads and retry interrupted storage cleanup.

Phase 3 homepage CMS is also in place. The Admin Homepage tab manages hero
copy and media, trust-strip values, the three-step story journey, and closing
CTA copy. Homepage drafts and explicit publication are server-guarded and
stored separately, with published revisions.

Live verification remains: provision the private
`randy-production-media-staging` bucket in Supabase and verify private upload,
preview, promotion, and cleanup against the intended project. Do not test
against production storage until the required bucket and server-side secret
are configured.
