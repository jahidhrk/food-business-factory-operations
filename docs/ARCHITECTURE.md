# Deployed architecture

GitHub Pages serves the prebuilt React app in `docs`. Requests go to the Supabase Edge Function `factory-api`. All staff share operational data; account identity and mutation permissions remain individual.

## Authentication and authorization

1. A user submits the assigned individual ID/password.
2. The function loads the active account from the private `factory_accounts` table and verifies its salted PBKDF2-SHA256 password hash (210,000 iterations).
3. A random 32-byte opaque session token is issued. Its SHA-256 hash, username, department and expiry are saved in `factory_sessions`. Only the raw token is returned to that tab's sessionStorage.
4. Each operational request resolves the session, reloads the active account and derives the actor's name, department and access level. Browser role/actor values cannot change permissions.
5. Operators create/edit/submit only their department's records. Heads additionally review only their department's records. One Admin has full active-workflow and master-data access. Every valid staff account can read the workspace.
6. The workflow engine executes with the trusted actor. History, created-by and approval sign-offs record that actor's actual name. The shared payload is persisted with profile cleared and actor omitted; one staff member's identity is never stored as the whole factory's role.
7. Version-matched persistence prevents lost updates. Safe new-draft retries and frontend synchronization retain input. Same-record conflicts are not silently overwritten.

## Data and credentials

The accounts, sessions and workspace tables have RLS enabled and browser-role access revoked. No public read policy is needed: the role-checking function uses service access. Private attachments are likewise served through the authenticated function. Published Supabase client configuration contains only the publishable key.

Plaintext staff passwords are supplied directly to the owner and are not in source, frontend assets, documentation or logs. Old shared demo usernames/passwords no longer work with the deployed function. Account deactivation takes effect on the next request, including existing sessions. The function uses its own sessions, so gateway JWT verification stays disabled.

## Departments and preservation

See README for the current eight-department ownership matrix and 25-account directory. Product laboratory remains inactive. Ownership changes affect current permissions and responsibility displays; existing records, posted inventory and historical events remain intact. Finalized transactions cannot be freely edited to avoid corrupting stock; the established correction/NC workflow applies.

## Document versions and drafts

Document control is maintained by Admin. New records snapshot code/revision/date while saved legacy records retain known values or an explicit missing-revision marker. Each username has a separate unsaved-form backup in its current browser tab; reload restores it after sign-in. Browser backups are temporary, while Save draft persists shared server data.

## User administration

The `/users` function endpoint checks both trusted Admin department and Admin access level before listing or mutating accounts. GET and mutation results use a strict public-field projection; passwords, salts and password hashes are excluded. POST actions support create, update, reset_password and delete. Account revisions provide optimistic concurrency, and account changes revoke that username's sessions. The protected built-in Admin prevents loss of the final administrative account. Factory records are not deleted with account rows.

`/directory` requires a staff session and returns only active head names grouped by department, so operational approval labels are not based on a stale source-controlled roster. View only staff can read shared operations but fail all workflow mutation permission checks. No service key or credential hash is shipped to the browser.
