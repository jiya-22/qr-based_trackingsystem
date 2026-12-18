# Asset API

All endpoints require the existing authenticated `4arks_session` cookie. JSON errors use `{ "error": { "code": "...", "message": "..." } }`.

## Permissions and routes

| Method and route | Access |
| --- | --- |
| `POST /api/assets` | Admin and department head |
| `GET /api/assets` | Admin (all), department head (own department), staff (actively allotted assets only) |
| `GET /api/assets/:id` | Same visibility rules; inaccessible IDs return 404 |
| `PUT /api/assets/:id` | Admin and department head (own department only) |
| `DELETE /api/assets/:id` | Admin and department head (own department only); only if no allotments or history |

Department heads' department is taken from their authenticated account, never from the request. Admin must supply `departmentId` on creation. Asset code is server generated (`AST-YYYY-NNNN`) and cannot be set or edited by clients. `purchaseDate` is an ISO `YYYY-MM-DD` date, `cost` is a non-negative JSON number, and `status` is `AVAILABLE`, `ALLOTTED`, `MAINTENANCE`, or `RETIRED`. Category and name are required on creation. QR code reference is optional and unique.

List filters: `departmentId` (admin only), `category`, `status`, `search` (matches name/code), `page` (default 1), and `limit` (default 20, max 100).

## Create example

`POST /api/assets` (admin; department head omits `departmentId`)

```json
{
  "name": "Dell Latitude 5450",
  "category": "Laptop",
  "purchaseDate": "2026-04-15",
  "cost": 1250.00,
  "departmentId": "dept_cuid",
  "room": "Block A, Room 12",
  "status": "AVAILABLE",
  "qrCodeRef": "qr:asset:dell-latitude-5450"
}
```

Response `201`:

```json
{
  "asset": {
    "id": "cl...",
    "assetCode": "AST-2026-0001",
    "name": "Dell Latitude 5450",
    "category": "Laptop",
    "purchaseDate": "2026-04-15T00:00:00.000Z",
    "cost": "1250",
    "departmentId": "dept_cuid",
    "room": "Block A, Room 12",
    "status": "AVAILABLE",
    "qrCodeRef": "qr:asset:dell-latitude-5450"
  }
}
```

`GET /api/assets?status=AVAILABLE&search=dell&page=1&limit=20` responds `{ "data": [], "pagination": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 } }`. Get-by-id returns `{ "asset": { ... } }`; PUT accepts any non-empty subset of create fields except asset code; DELETE returns `204` with no body. Duplicate QR references return `409 DUPLICATE_VALUE`; delete of a referenced asset returns `409 ASSET_HAS_HISTORY`.

## CRUD flow

Create validates the body and department, then allocates the code and inserts the asset in one transaction under a PostgreSQL transaction advisory lock; the unique DB constraint is a final duplicate safeguard. Read endpoints constrain the query at the database level by role before returning data. Update first checks visibility and permission, then applies validated fields (a department head cannot move an asset across departments). Delete first checks scope and refuses any asset with historical or allotment records, preserving the audit trail.

Apply the added migration (`npm run db:deploy` from `backend`) after generating the Prisma client (`npm run db:generate`).
