# Food Business — Factory Operations

A paperless food manufacturing **demo** with department usernames/passwords, shared online records, inventory, quality approvals and batch traceability. This repository is separate from the owner's portfolio.

## Finish hosting

The application is prepared for **GitHub Pages + Supabase Free**. No ChatGPT account or sign-in is needed by app users.

**Follow [the setup guide](docs/SUPABASE_SETUP.md):** run the SQL setup in Supabase, deploy the single-file `factory-api` Edge Function, then enable GitHub Pages on `main` → `/docs`.

The production frontend is already included in `docs`. The expected website is `https://jahidhrk.github.io/food-business-factory-operations/`; publication must be enabled in the repository's Pages settings first.

## Demo accounts

Password for every department: **`Demo123!`**.

| Department | User ID |
| --- | --- |
| Administrator | `admin.demo` |
| Production | `production.demo` |
| R&D | `rd.demo` |
| Warehouse | `warehouse.demo` |
| Laboratory | `laboratory.demo` |
| QC | `qc.demo` |
| Management (read-only) | `management.demo` |

These are deliberately public showcase credentials. All departments share one factory workspace. Server-issued sessions last eight hours and are revoked on sign-out. Roles are derived on the server from the logged-in account; management is read-only.

## What is included

- 21 defined forms; Product laboratory is temporarily inactive, leaving 20 active forms.
- Receiving, warehouse, planning, production, quality, laboratory, finished-goods and dispatch workflows.
- Drafts, repeated rows, submission, approval, return, rejection, correction copies and record history.
- Stock receipts, issues, finished-goods receipt and customer dispatch with quantity and expiry checks.
- Production batch inputs, rework genealogy, QC holds and release prerequisites.
- PDF/JPG/PNG attachments, CSV exports, printing, master data and an audit trail.
- Supabase database persistence and version checks that prevent concurrent saves overwriting one another.
- Responsive interface and login directly from the website.

Historical handwritten values and signatures have not been imported as verified records. All sample values are synthetic. The original source PDF is not in this public repository. Retention notes are documented without automatic deletion.

## Local development

Node.js 22.13+ and Corepack are required. Use the committed pnpm lockfile.

```sh
git clone https://github.com/jahidhrk/food-business-factory-operations.git
cd food-business-factory-operations
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

The configured Supabase backend must be deployed for online operations. Its publishable URL/key are in `web/config.ts`; server credentials never enter the frontend. Local development is allowed on localhost/127.0.0.1 port 5173.

```sh
pnpm test
pnpm typecheck
pnpm build
pnpm build:backend
```

`pnpm build` outputs `pages-dist`. To update branch-hosted Pages, copy that output to `docs`, preserve the Markdown guides, and commit. `pnpm build:backend` regenerates the single-file dashboard deployment from the source engine and handler.

## Source map

| File | Purpose |
| --- | --- |
| `app/workspace.tsx` | Department UI, forms and reports |
| `web/main.tsx` | Static React entry |
| `web/client.ts` | Supabase function transport and session handling |
| `web/config.ts` | Public project configuration |
| `lib/catalog.ts` | Form definitions and department assignments |
| `lib/engine.ts` | Server workflow and inventory validation |
| `supabase/setup.sql` | Database tables, grants and private attachment bucket |
| `supabase/handler.ts` | Server session, workflow and attachment endpoints |
| `supabase/functions/factory-api/index.ts` | Generated single-file function to deploy |
| `docs/FORM_COVERAGE.md` | Complete source-to-field mapping |
| `docs/SUPABASE_SETUP.md` | Dashboard setup and verification instructions |

The older Sites/Vinext server routes remain as an implementation reference; they are not used by the GitHub Pages build. `dev:sites`, `build:sites` and `start:sites` are legacy development commands.

## Verification and limits

37 automated tests cover workflows, role validation, session expiry/revocation, shared saves, optimistic concurrency and attachments. The frontend build and TypeScript checks pass locally. Live database and browser verification still require the owner to finish the dashboard deployment steps.

This is a showcase, not a validated factory production system. Shared published passwords and role-based demo actors are not independent employee identities or legally signed approvals. Free hosting quotas apply; Supabase may pause inactive free projects.

## Department allocation

| Department | Forms |
|---|---|
| Production | Material Issue by Production; Production Planning; Product Packing & Transfer Record |
| R&D | Premix Checking Report; Sieving Report; Premix Preparation Monitoring Form |
| Warehouse | Packing & Warehouse Receiving Report |
| Laboratory | Measuring Device Verification; Water & Swab Testing Report |
| QC | All remaining forms and reports, including receiving, process monitoring, cold storage and dispatch |

Creation, editing, submission, correction copies and attachments follow this allocation. QC reviews submitted records; Admin has full access. Existing record IDs, history and stock are preserved. Old receiving/planning/dispatch demo accounts are retired. Measuring Device Verification is a new digital template whose procedure, tolerance and retention must be confirmed by the factory.

## Document control and inactive forms

Admin → Master data → Document control maintains the code, revision number and revision date for every active document. New records snapshot that configuration. Saved records retain their original document revision when the template changes, independently of their edit revision. Document-control changes are audited; exports and print views include the saved document identity. Legacy records without a recorded template revision show “not recorded”. Material Receiving defaults to the requested REC/QC-004 (REV 4: 5-12-26); other revision numbers/dates require administrator confirmation rather than invented values.

Water & Swab Testing belongs to Laboratory. Product laboratory is temporarily disabled in the active catalog and server write permissions, and is excluded from required batch checks, including previously saved settings. Existing historical data is retained.

Warehouse receiving shows approved, previously received and available packs for the selected packing transfer. Fully received transfers cannot be selected for new receipts. Submission and approval both verify the current balance; submitted records with an exhausted transfer must be returned for correction, linked to an appropriate new approved Production transfer, and resubmitted. No production quantities or posted stock are changed automatically.

Traceability separates process-stage labels from responsibility. The current-action desk derives department ownership from the form allocation and review status, links active NC holds to QC, highlights product/batch mismatches, and displays pending checks, upstream material holds and unexplained stored hold flags. Historical sign-off names are not used to assign current work. No hold, record or stock is automatically released by the trace view.

Shared-workspace saves automatically refresh and retry explicit version conflicts when only unrelated records changed. The edited record’s fingerprint is captured when its editor opens; edits or review actions are not replayed over a changed target. Form entries remain open on errors. Retries are bounded, and network/validation failures are not automatically replayed. Packing & Warehouse Receiving no longer includes a Product code input.

Unsaved forms are backed up on each change in sessionStorage, separately for each department and browser tab. Reloading the same tab restores the editor and section after login; closing a form leaves a Restore/Discard banner. Backups are cleared after successful server save or explicit discard. Storage failures are shown, and inputs are disabled during save to avoid losing edits made while a request is in flight. Closing the browser tab or clearing browser storage can remove this temporary backup; Save draft stores the durable shared record. New-record saves execute against the latest workspace version on the server with bounded CAS retries, including requests from older open browser pages. Existing-record writes retain version conflict protection.
