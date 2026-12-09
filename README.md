# Food Business · Factory Operations

A connected food-manufacturing workflow demonstration. This repository and its GitHub Pages hosting are separate from the owner's portfolio.

Website: https://jahidhrk.github.io/food-business-factory-operations/

## Staff access

25 individual accounts: one Administrator, eight department heads and two operators under each head. Passwords are provisioned privately in Supabase and are not in this repository or shown on the login page. Old shared `.demo` accounts no longer authenticate against the deployed backend.

| Department | Head | Head user ID | Operator IDs |
|---|---|---|---|
| Warehouse | Mr. Rashel Ahmed | rashel.ahmed | warehouse.op1, warehouse.op2 |
| Production Low-care | Mr. Amin | amin.lowcare | lowcare.op1, lowcare.op2 |
| Production High-care | Ms. Shikha | shikha.highcare | highcare.op1, highcare.op2 |
| QC | Mr. Helal | helal.qc | qc.op1, qc.op2 |
| R&D | Mr. Ismail | ismail.rd | rd.op1, rd.op2 |
| Engineering | Mr. Kalam | kalam.engineering | engineering.op1, engineering.op2 |
| Laboratory | Ms. Sumaia | sumaia.lab | lab.op1, lab.op2 |
| Logistics | Mr. Wali | wali.logistics | logistics.op1, logistics.op2 |
| Administration | Administrator | admin | — |

All staff can view the shared operational records. Operators can create, edit and submit their department's editable records. Heads have those permissions and can approve, return or reject their own department's submissions. Admin can operate across all active departments and maintain master data/document control. Finalized stock transactions remain locked; authorized correction workflows preserve inventory integrity. Actor identity and permissions come from the server-side account, not browser-supplied role fields.

## Department allocation

| Department | Forms |
|---|---|
| Production Low-care | Material Issue by Production; Production Planning |
| Production High-care | Product Packing & Transfer Record |
| R&D | Premix Checking Report; Sieving Report; Premix Preparation Monitoring Form |
| Warehouse | Packing & Warehouse Receiving Report |
| Engineering | Measuring Device Verification |
| Laboratory | Water & Swab Testing Report |
| Logistics | Dispatch / delivery record |
| QC | All remaining active inspection, process, nonconformance and cold-storage records |

The form's own department head now handles approval. Product laboratory remains temporarily inactive. There are 21 defined forms, 20 active; 18 map to source pages 2–19 of the original 19-page PDF. Historical handwritten data is not imported as verified operational data, and the original PDF is not published here.

## Document control

Admin → Master data → Document control maintains document code, revision and revision date. New records snapshot their document version; old saved records retain theirs. Legacy missing revision information is marked not recorded. Material Receiving's current default is REC/QC-004 (REV 4: 5-12-26). Document-control changes are audited.

## Shared saves and draft recovery

The server persists a shared JSON workspace with optimistic version checks. New drafts safely use the latest version even from an older open page. Existing records are never silently overwritten after another user's edit. Browser synchronization retries unrelated conflicts and retains unsaved input. Each staff ID's unsaved form is backed up separately in the same browser tab and can be restored after reload; successful saves or explicit discard clear that backup. Save draft stores durable shared data; browser backup can be removed when its tab or storage is closed/cleared.

Warehouse receipts show packing-transfer approved/received/remaining quantities. Fully received transfers cannot be selected for additional receipt. Submission and approval recheck balances. Traceability separates current responsibilities and next actions from historical sign-offs and material-flow stages.

## Hosting and security

The static frontend is deployed by GitHub Pages from `main` → `/docs`. The Supabase `factory-api` Edge Function performs account validation, per-request permission checks, workflow validation, private attachment access and atomic writes. Each session is tied to a staff username; deactivated accounts lose API access on the next request. Browser tabs keep separate sign-in tokens. Account passwords use unique salts and PBKDF2-SHA256 (210,000 iterations). Service credentials and account password hashes are never shipped to the frontend.

`factory_workspace`, `factory_sessions` and `factory_accounts` have RLS enabled and no browser-role grants. The Edge Function uses server-side service access; absent browser policies are intentional. Its gateway JWT setting remains off because the function verifies its own opaque staff sessions.

This remains a workflow showcase. Approved factory specifications and operational validation are still required for a real rollout.

## Development

- `pnpm install --frozen-lockfile`
- `pnpm typecheck`
- `pnpm test`
- `pnpm build:backend` — regenerate the standalone Edge Function
- `pnpm build:pages` — build the frontend; copy `pages-dist` to `docs` without removing Markdown documentation

Supabase setup files are `supabase/setup.sql` followed by `supabase/staff-accounts.sql`. Staff passwords must be provisioned separately; never commit plaintext credentials. Read `docs/ARCHITECTURE.md` for the deployed account model. The older Sites route files remain legacy source and are not served by GitHub Pages.

## Admin-only User Management

Admin → User Management loads the current accounts directly from the private account service. Admin can create accounts, update names/departments/access, disable/enable, reset passwords, and delete users. Access options are Admin, Department Head, Operator and View only. User IDs remain immutable. Passwords can be generated or entered and are shown only to Admin immediately after creation/reset; existing passwords/hashes are never returned by the user-list API.

Account access updates, resets and deletion revoke old sessions. Deletion preserves operational records and historical names. The built-in `admin` and the current Admin cannot be deleted or stripped of active Admin access through this interface. Per-account version checks prevent silent overwrites between Admins. The page/menu is Admin-only and the server independently returns 403 to non-Admin requests. Active head names are loaded dynamically, so approval labels follow account changes. Run `supabase/user-management.sql` after the initial staff schema to enable per-account revisions and the View only role.
