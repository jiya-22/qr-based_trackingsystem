# 4ARKS FS-D — QR Asset Tracking Dashboard

## Figma availability

Figma was checked for this project: no Figma integration/tool or MCP resource is connected in this environment. No Figma file has been created and there is no Figma share URL to provide. `prototype.html` is a standalone, navigable HTML prototype (not an editable Figma file).

Importable vector screen references and a step-by-step manual handoff are in [`figma-import/README.md`](figma-import/README.md). They extend the visual direction below into individual SVG screens. They are design references, not Figma files and not screenshots of the running app.

### Design references vs. the live app

The shipped frontend uses a top-header workspace shell, while the prototype and SVGs were drawn with a left sidebar and include some concept-only items. Treat the list below as design intent, not as a description of live UI:

- **Shell:** sidebar navigation and account menu in the design; live app has a top header with brand, name/role, **Log out** and horizontal nav tabs.
- **Asset fields:** the design adds serial, vendor, warranty, condition and custodian concepts; the live form and detail cover name, category, purchase date, cost, room/location, department, status, generated code and QR label only.
- **Operations:** the design has separate Transfer and History screens; live transfer, return and the history timeline all live on `/allotments`, and asset details have no timeline.
- **Scanner:** the design includes manual tag lookup; live `/scan` is camera-only and opens the public record at `/scan/{assetCode}`.
- **Reports:** the design includes date ranges, utilization/replacement or trend ideas and PDF actions; live `/reports` uses role-scoped cards, bar rows and tables with Department (Admin only) and Status filters plus CSV export. There is no delete button in the live UI.
- **Login:** `/login` has email/password fields and **Try Demo Account** buttons. The password is filled only when the backend explicitly enables public demo login; otherwise it must be entered separately.

The QR matrices in the design SVGs are illustrative and non-scannable. See [`../docs/WALKTHROUGH_SCRIPT.md`](../docs/WALKTHROUGH_SCRIPT.md) for the live routes and walkthrough flow.

## Product frame (design references)

- Desktop baseline: 1440 × 1000; responsive content canvas, 240 px sidebar, 72 px top bar.
- Tablet: sidebar collapses to icon rail; tables retain key columns and scroll horizontally.
- Mobile: sidebar becomes a drawer, cards become single column, tables become stacked records, primary actions remain full width.
- In these design references, application screens use the same sidebar shell; the live app uses a top navigation header. Login is outside the workspace shell.
- Prototype screens are illustrative and use sample data; forms, QR actions and charts are not connected to a backend.

## Design system

### Color tokens

| Token | Hex | Use |
|---|---|---|
| Navy 950 | `#101D35` | Sidebar, high-emphasis text |
| Navy 800 | `#1D3557` | Primary actions, active navigation |
| Blue 600 | `#2563EB` | Links, focus, data series |
| Blue 50 | `#EFF6FF` | Selected and informational surfaces |
| Canvas | `#F5F7FA` | App background |
| Surface | `#FFFFFF` | Cards, tables, forms |
| Border | `#E4E9F0` | Dividers and outlines |
| Text | `#172033` | Body text |
| Muted | `#697586` | Supporting labels |
| Success | `#16825D` | In use, completed |
| Warning | `#B7791F` | Repair, pending |
| Danger | `#C2414B` | Disposed, overdue, destructive |

Color is never the only status cue: every status includes a text label.

### Typography

Use **Inter** (fallback `ui-sans-serif, system-ui`). Page title 24/32 px, weight 650; section heading 16/24, weight 600; body 14/20, weight 400; metadata 12/16; KPI value 28/36, weight 650. Use tabular numerals for quantities and dates.

### Layout and components

- 8 px spacing base; common gaps 8, 12, 16, 24, 32 px.
- Card radius 12 px; control radius 8 px; pill radius 999 px.
- 1 px neutral border; restrained shadow `0 2px 8px rgba(16,29,53,.05)`.
- Buttons 40 px high (primary navy, secondary white with border, danger red); icon buttons 36 px.
- Inputs 42 px, visible labels, optional helper/error text and clear focus ring.
- Tables: 48 px header, 56 px rows, left-aligned labels, right-aligned quantities, row action menu.
- Status badges: In use (green), In store (blue), Under repair (amber), Disposed (gray), Pending (amber).
- Use simple 18–20 px stroke icons (Lucide-like); pair icon-only controls with accessible names.
- Charts use labeled axes/legends and a restrained palette; include a tabular alternative.

## Navigation and roles

Shared navigation: Overview, Assets, QR codes, Allotments, Transfers, History, Departments, Users, Reports. Profile and sign out reside in the account menu. Admin sees all modules; Department Head sees overview, department assets, allotments, transfers and history for their own department; Staff sees own assets, QR lookup and allotment history. Enforce role access in the product, not only by hiding navigation.

## Screen inventory / wireframe intent

1. **Login** — centered 420 px card on pale canvas; wordmark and product name; email/password fields, show-password toggle, remember-me, forgot-password link and primary sign-in. Three clearly labeled demo account shortcuts (Admin, Department Head, Staff) sit below a divider. Add inline validation and loading/error states.
2. **Admin dashboard** — page title and date range; five KPI cards (Total, In use, In store, Under repair, Disposed); department-wise horizontal bar chart; recent activities table/list with actor, asset, action and timestamp.
3. **Department Head dashboard** — department name and scope; department-specific KPI row; department asset table with status/search; under-repair panel and recent department activities.
4. **Staff dashboard** — welcome and “My allotted assets” count; assigned asset cards/table with asset tag, name, location and condition; recent allotment history with dates and action.
5. **Asset listing** — title, count, Add asset; search, department/status/category filters and export; table columns Tag, Asset, Category, Department, Location, Status, Updated, actions; pagination and empty state.
6. **Add/Edit asset** — breadcrumb and title; grouped form sections: identity (name, tag, category, serial), assignment (department, location, custodian), purchase (date, vendor, cost, warranty), condition/notes; QR preview; sticky Cancel and Save actions; inline required-field errors.
7. **Asset details** — asset name/tag and status; Edit, Print QR, Transfer actions; summary card, ownership/location, purchase and warranty facts; tabs for Overview, History, Documents; related allotment.
8. **QR code management** — title and Generate/Print actions; search/filter by generation status; table of asset tag/name, code preview, linked date, scan count and actions; bulk select, printable label sheet preview, unlinked/invalid states.
9. **QR scanner** — focused scan workspace with permission guidance, camera frame and manual asset-tag entry; clear scanning/success/not-found states; on match show asset summary and permitted next actions. Camera permission must be explicit; manual lookup is always available.
10. **Allotment management** — title and New allotment; filters for status/department/person; table of asset, assignee, department, issued date, due/return date, status; create/return confirmation flow and history link.
11. **Asset transfer** — source and destination summary; form for asset, from/to department or location, recipient, effective date and reason; review step and confirmation; pending/approved/completed status and audit record.
12. **Asset history timeline** — asset context header and filterable chronological timeline; events show action, actor, date/time and before → after values; distinguish creation, edits, allotment, transfer, repair and disposal.
13. **Department management** — count and Add department; table of code, department, head, asset count and status; create/edit side panel; prevent accidental deletion where assets/users remain.
14. **User management** — invite user; search/role/department/status filters; table of name/email, role, department, last active and status; user form with role and department; role changes require confirmation.
15. **Reports and analytics** — date and department filters; utilization and condition KPI cards; asset distribution by department and status charts; repair/disposal trend; export CSV/PDF action and accessible data tables.
16. **User profile** — avatar/initials, name and role; editable personal details, email (read-only or verified flow), department, password change and notification preferences; Save and Cancel; success feedback.

## Interaction and accessibility notes

- Keyboard-first operation, visible focus, semantic headings, labeled inputs and accessible dialogs.
- Minimum 4.5:1 contrast for normal text; never rely on color alone.
- Confirm destructive actions; show success/error feedback close to the action.
- Preserve entered form values on recoverable errors; prevent duplicate submissions.
- Provide loading skeletons, no-results and permission-denied states for data views.
- Keep timestamps and money formats consistent; disclose the timezone where relevant.

## Figma handoff

Create Figma pages named **00 Foundations**, **01 Authentication**, **02 Dashboards**, **03 Assets & QR**, **04 Operations**, **05 Administration**, **06 Reports & Profile**. Convert color/type/spacing values above into variables and text styles. Build reusable components for app shell, nav item, button, field, KPI card, status badge, data table, filter bar, confirmation dialog and empty state. Use the screen inventory as frame names. The HTML prototype can be opened locally as a side-by-side reference; rebuild the frames with native Figma layers/components for editability.

The import package supplies standalone 1440 × 1000 SVG references for login, Admin/Department Head/Staff dashboards, asset list/create/details, QR labels/scanner, allotments, transfers, history and reports. These were prepared as design references and differ from the finished live frontend as summarized above. Follow its README to import and verify them; replace the illustrative QR matrices with real generated codes before using label artwork operationally.
