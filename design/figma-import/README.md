# Figma handoff — 4ARKS Asset Tracking System

## Integration status

No Figma integration or Figma MCP resource was available when this package was prepared. No Figma file was created, and this package does not include or imply a Figma share URL. These are standalone SVG design references; `../prototype.html` remains a browser-based prototype, not a Figma document.

## Importable screens

Every SVG is a 1440 × 1000 desktop artboard with the 4ARKS visual tokens from [`../README.md`](../README.md). The artwork is vector-based and intended as an import/reference starting point, not a production UI capture.

| SVG | Suggested Figma page | Screen |
|---|---|---|
| `00-foundations.svg` | 00 Foundations | Color variables, type, spacing, controls, badges and states |
| `01-login.svg` | 01 Authentication | Login and demo-account shortcuts |
| `02-admin-dashboard.svg` | 02 Dashboards | Institution-wide Admin overview |
| `03-department-head-dashboard.svg` | 02 Dashboards | Department-scoped overview |
| `04-staff-dashboard.svg` | 02 Dashboards | Staff's currently allotted assets |
| `05-asset-list.svg` | 03 Assets & QR | Searchable inventory table |
| `06-asset-create.svg` | 03 Assets & QR | Create/edit asset form |
| `07-asset-details.svg` | 03 Assets & QR | Asset facts, QR panel and recent events |
| `08-qr-labels.svg` | 03 Assets & QR | Printable label-sheet preview |
| `09-qr-scanner.svg` | 03 Assets & QR | Camera and manual-lookup states |
| `10-allotments.svg` | 04 Operations | Assign, transfer, return, active records and history |
| `11-asset-transfer.svg` | 04 Operations | Transfer review and destination |
| `12-asset-history.svg` | 04 Operations | Append-only event timeline |
| `13-reports.svg` | 06 Reports & Profile | Scoped inventory and maintenance reporting |

The QR patterns in `08-qr-labels.svg` and `09-qr-scanner.svg` are illustrative, non-scannable placeholders. Generate actual QR codes in the application; do not print these placeholders as asset labels.

## Live app vs. these references

The frontend was completed while this design package was being prepared. The running app now implements `/login`, `/`, `/assets`, `/assets/new`, `/assets/[id]`, `/assets/[id]/edit`, `/qr-labels`, `/scan`, `/scan/[code]`, `/allotments` (Admin and Department Head) and `/reports`. These SVGs remain useful as visual references, but they are **not screenshots of the live UI** and differ in several ways:

| Area | In these SVG references | In the running app |
|---|---|---|
| Shell | Left sidebar with account area | Top header with brand, user name/role, **Log out**, horizontal nav tabs |
| Asset fields | Concept fields such as serial, vendor, warranty, condition and custodian | Name, category, purchase date, cost, room/location, department, status; generated asset code and QR |
| Asset detail | Facts, history tabs/timeline, print action | Facts plus real QR panel (**Download PNG**, **Open public record**); history is on `/allotments` |
| Operations | Separate Transfer and History screens | One `/allotments` workspace with **Allot asset**, **Transfer asset**, **Return to store**, current allotments and a filtered history timeline |
| Scanner | Camera area plus manual tag lookup | Camera-only `/scan`; scanning opens the public record at `/scan/{code}` |
| Dashboards | Sample totals, charts/panels, attention lists | Role-scoped live totals, workspace shortcuts, recently added assets and recent custody activity |
| Reports | Sample charts, extra metrics, date-range/PDF concepts | Live role-scoped cards, **Assets by department/status** bar rows, department breakdown table, under-repair table, Department (Admin) and Status filters, **Export CSV** |
| Login | Demo hints and account shortcuts | Email/password form; **Try Demo Account** buttons fill the email and, if public demo login is enabled, the password |

For recording and verification, use [`../../docs/WALKTHROUGH_SCRIPT.md`](../../docs/WALKTHROUGH_SCRIPT.md), which is based on the live routes. See [`../README.md`](../README.md) for the full design-token and prototype notes.

## Create the Figma file manually

1. In Figma, choose **New design file** and name it **4ARKS Asset Tracking System**.
2. Add these pages in this order: **00 Foundations**, **01 Authentication**, **02 Dashboards**, **03 Assets & QR**, **04 Operations**, **05 Administration**, **06 Reports & Profile**.
3. Open `design/figma-import/` in Explorer/Finder. Drag each SVG from the table above onto its suggested Figma page. Keep each 1440 × 1000 reference at 100% scale; rename its top-level layer to the SVG's screen name.
4. Confirm an import is vector artwork by expanding its layer tree and selecting an individual shape. SVG text may import as vector outlines depending on the importer. If you need editable copy, replace outlined labels with native Figma text layers; do not mistake a flattened preview image for editable UI.
5. On **00 Foundations**, create Figma color variables and text styles from the tokens in [`../README.md`](../README.md). Use the included SVGs as visual guides, then build native reusable components for the sidebar/app shell, buttons, fields, KPI cards, status badges, tables, filter bars, dialogs and empty states.
6. Convert each imported reference into a 1440 × 1000 Figma frame (select its imported contents and use **Frame selection** if needed). Organize screens in rows with clear spacing; keep the role-specific dashboards together and use consistent frame names from the table.
7. Compare the Figma frames side-by-side with `design/prototype.html`. The prototype is only a reference; it does not convert into a native Figma project automatically.
8. When ready to share, use Figma's **Share** dialog to set the intended access. Copy the URL only after opening it in a signed-out/private browser session and confirming the recipient-level access works. Until you do that, do not describe a link as verified.

## Regenerate the SVGs

The SVGs are generated with Python's standard library only:

```powershell
python design/figma-import/generate_screens.py
```

This rewrites the 14 SVG references in this folder. Open `index.html` in a browser for a contact-sheet preview of all artboards.
