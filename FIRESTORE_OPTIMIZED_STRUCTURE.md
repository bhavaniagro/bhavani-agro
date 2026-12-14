# Bhavani Agro ERP — Optimized Firestore Database Architecture & Migration Blueprint

> **Status:** Design Specification Only (No code or database changes applied yet)  
> **Target Project:** `bhavani-agro-937c7` (Firebase Spark Plan — 50K reads/day, 20K writes/day, 20K deletes/day)  
> **Scope:** All **24** active Firestore collections + client-side fallback reconciliation

---

## 1. Why the Current Firestore Structure Consumes High Reads & Writes

Based on the current codebase (`server/repositories/*`, `server/middlewares/cache.middleware.ts`, `client/src/context/ERPContext.tsx`, and `client/src/services/firestore/erpPersistence.service.ts`):

1. **24 Flat Top-Level Collections (`1 record = 1 document`)**:
   Every master item, order, invoice, payment, stock movement, machine history log, and historical sale is stored as its own top-level document.
2. **Full-Collection Scans on Sync (`getAll*()`)**:
   `ERPContext.tsx` triggers `syncRealtimeData()` on initial load, tab focus (`> 15s`), cross-tab `BroadcastChannel`, and every `30s` polling interval—calling all 24 endpoints. Whenever the server's 30-second in-memory cache (`CACHE_TTL_MS = 30000`) expires, every `getAll*()` executes `collection.get()` across the entire collection with no date boundary or bundling.
3. **Read-After-Write on Every Mutation**:
   Every `create*` and `update*` repository method executes `docRef.set(...)` (1 write) followed immediately by `docRef.get()` (1 extra read).
4. **Client-Side Direct Firestore Fallback Divergence**:
   `client/src/services/firestore/erpPersistence.service.ts` writes directly to Firestore on API failure and uses `"invoices"` instead of the server's `"salesInvoices"` collection name.

---

## 2. Architecture Alignment with the 6 Optimization Rules

| # | Rule | How This Design Implements It |
|---|---|---|
| **1** | **Group related data inside documents** | Master catalogs, company profile, sync state, and monthly transaction logs are bundled into shared container documents instead of 1-record-per-doc. |
| **2** | **Use maps and arrays** | Records inside bucket documents use an **`items` map (`{ [id]: Record }`)** for `O(1)` partial updates (`update({ "items.<id>": ... })`) and `O(1)` deletes (`FieldValue.delete()`), while nested child lines (`BOM.items`, `QCInspection.parameters`, `ProductionOrder.materialCheck`, `ProductionBatch.rawMaterialLots`) stay embedded as **subdocument arrays**. |
| **3** | **Date-wise / month-wise grouping** | Transactional and historical collections are grouped **month-wise (`YYYY-MM`)** (and active vs closed month-wise for Leads; branch + month-wise for Historical Sales). |
| **4** | **Sharding / chunking for large datasets** | Every catalog and monthly bucket uses deterministic **byte-aware sharding** (`_00`, `_01`, `_02`...) tracked via a parent `shardManifest` map. |
| **5** | **Respect Firestore's 1 MiB limit** | Soft limit of **650 KB (665,600 bytes)** per document (leaving ~380 KB headroom below Firestore's 1,048,576-byte hard limit for BSON/field-name overhead). Binary files stay in `/uploads` or Storage—never inline base64 in Firestore. |
| **6** | **Optimize read/write efficiency** | Introduces `erp_core/sync_state` (**1 read** to check which modules changed instead of 24 full scans), removes `docRef.get()` read-after-write, and uses dot-notation map updates (**1 write per mutation**). |

---

## 3. Complete New Firestore Structure (Collections, Subcollections & Subdocuments)

Firestore paths strictly alternate `collection / document / subcollection / document`.

```text
firestore (default)
│
├── erp_core/                                      [Root Collection]
│   ├── company                                    [Doc] CompanyProfile + bankDetails subdocument
│   ├── sync_state                                 [Doc] Per-module lastUpdatedAt & counts map (1-read delta gate)
│   └── masters                                    [Doc] Catalog shardManifest + master summary counters
│       ├── catalogs/                              [Subcollection]
│       │   ├── customers_00, customers_01...      [Doc] items: { [id]: Customer }
│       │   ├── suppliers_00, ...                  [Doc] items: { [id]: Supplier }
│       │   ├── rawMaterials_00, ...               [Doc] items: { [id]: RawMaterial }
│       │   ├── products_00, ...                   [Doc] items: { [id]: FinishedProduct }
│       │   ├── boms_00, ...                       [Doc] items: { [id]: BOM (embeds items[] subdocs) }
│       │   ├── vehicles_00, ...                   [Doc] items: { [id]: VehicleMaster }
│       │   ├── employees_00, ...                  [Doc] items: { [id]: Employee }
│       │   └── machinery_00, ...                  [Doc] items: { [id]: Machinery }
│       └── machine_history/                       [Subcollection — Month-wise + Sharded]
│           └── YYYY-MM_00, YYYY-MM_01...          [Doc] items: { [id]: MachineStatusHistory }
│
├── erp_sales/                                     [Root Collection]
│   ├── leads                                      [Doc] Lead shardManifest + pipeline stage counts
│   │   └── buckets/                               [Subcollection]
│   │       ├── active_00, active_01...            [Doc] Open leads (New, Contacted, Follow-up, Quotation, Negotiation)
│   │       └── closed_YYYY-MM_00...               [Doc] Won / Lost leads grouped by month
│   ├── orders                                     [Doc] SalesOrder shardManifest + monthly totals
│   │   └── months/                                [Subcollection — Month-wise by orderDate]
│   │       └── YYYY-MM_00, YYYY-MM_01...          [Doc] summary map + items: { [id]: SalesOrder }
│   ├── historical_sales                           [Doc] shardManifest + pre-aggregated customer totals map
│   │   └── buckets/                               [Subcollection — Branch + Month-wise + Sharded]
│   │       └── {branch}_{YYYY-MM}_00...           [Doc] e.g. bhavnagar_2025-04_00, palej_2025-04_00
│   └── dispatches                                 [Doc] Dispatch shardManifest + status summary
│       └── months/                                [Subcollection — Month-wise by dispatchDate]
│           └── YYYY-MM_00, YYYY-MM_01...          [Doc] items: { [id]: DispatchChallan (embeds transport map) }
│
├── erp_procurement/                               [Root Collection]
│   ├── purchase_orders                            [Doc] PO shardManifest + monthly spend summary
│   │   └── months/                                [Subcollection — Month-wise by orderDate]
│   │       └── YYYY-MM_00, YYYY-MM_01...          [Doc] items: { [id]: PurchaseOrder }
│   ├── grns                                       [Doc] GRN shardManifest + QC pending counters
│   │   └── months/                                [Subcollection — Month-wise by date]
│   │       └── YYYY-MM_00, YYYY-MM_01...          [Doc] items: { [id]: GRN }
│   └── qc_inspections                             [Doc] QC shardManifest + pass/fail summary
│       └── months/                                [Subcollection — Month-wise by inspectionDate]
│           └── YYYY-MM_00, YYYY-MM_01...          [Doc] items: { [id]: QCInspection (embeds parameters[] subdocs) }
│
├── erp_production/                                [Root Collection]
│   ├── orders                                     [Doc] ProductionOrder shardManifest + line summary
│   │   └── months/                                [Subcollection — Month-wise by plannedStartDate]
│   │       └── YYYY-MM_00, YYYY-MM_01...          [Doc] items: { [id]: ProductionOrder (embeds materialCheck[]) }
│   ├── batches                                    [Doc] ProductionBatch shardManifest + stock MT summary
│   │   └── months/                                [Subcollection — Month-wise by productionDate]
│   │       └── YYYY-MM_00, YYYY-MM_01...          [Doc] items: { [id]: ProductionBatch (embeds rawMaterialLots[]) }
│   └── stock_movements                            [Doc] StockMovement shardManifest + type counters
│       └── months/                                [Subcollection — Month-wise by date + Sharded]
│           └── YYYY-MM_00, YYYY-MM_01...          [Doc] items: { [id]: StockMovement }
│
└── erp_finance_docs/                              [Root Collection]
    ├── sales_invoices                             [Doc] Invoice shardManifest + receivable summary
    │   └── months/                                [Subcollection — Month-wise by invoiceDate]
    │       └── YYYY-MM_00, YYYY-MM_01...          [Doc] items: { [id]: SalesInvoice (embeds taxBreakdown map) }
    ├── payments                                   [Doc] Payment shardManifest + cashflow summary
    │   └── months/                                [Subcollection — Month-wise by paymentDate]
    │       └── YYYY-MM_00, YYYY-MM_01...          [Doc] items: { [id]: PaymentTransaction }
    ├── expenses                                   [Doc] Expense shardManifest + category totals map
    │   └── months/                                [Subcollection — Month-wise by date]
    │       └── YYYY-MM_00, YYYY-MM_01...          [Doc] items: { [id]: ExpenseRecord }
    └── documents                                  [Doc] Document shardManifest + type counts
        └── months/                                [Subcollection — Month-wise by uploadDate]
            └── YYYY-MM_00, YYYY-MM_01...          [Doc] items: { [id]: ErpDocument (URL metadata only) }
```

---

## 4. Complete Collection Mapping (All 24 Collections Covered)

Every existing collection in `server/repositories/*` (plus the client fallback `"invoices"` collection) maps 1:1 into the new hierarchy:

| # | Old Collection (`server/repositories/`) | Old Date / Key Field | New Firestore Path | Grouping & Sharding Strategy |
|---|---|---|---|---|
| 1 | `company` | Singleton (`profile`) | `erp_core/company` | Single document with embedded `profile` & `bankDetails` maps |
| 2 | `customers` | `id`, `code` | `erp_core/masters/catalogs/customers_{NN}` | Map `items[id]`, sharded at 650 KB |
| 3 | `suppliers` | `id`, `code` | `erp_core/masters/catalogs/suppliers_{NN}` | Map `items[id]`, sharded at 650 KB |
| 4 | `rawMaterials` | `id`, `sku` | `erp_core/masters/catalogs/rawMaterials_{NN}` | Map `items[id]`, sharded at 650 KB |
| 5 | `products` | `id`, `sku` | `erp_core/masters/catalogs/products_{NN}` | Map `items[id]`, sharded at 650 KB |
| 6 | `boms` | `id`, `productId` | `erp_core/masters/catalogs/boms_{NN}` | Map `items[id]`, embedded `items: BOMItem[]` subdocs |
| 7 | `vehicles` | `id`, `vehicleNumber` | `erp_core/masters/catalogs/vehicles_{NN}` | Map `items[id]`, sharded at 650 KB |
| 8 | `employees` | `id`, `employeeCode` | `erp_core/masters/catalogs/employees_{NN}` | Map `items[id]`, sharded at 650 KB |
| 9 | `machinery` | `id`, `machineCode` | `erp_core/masters/catalogs/machinery_{NN}` | Map `items[id]`, sharded at 650 KB |
| 10 | `machineStatusHistory` | `changedAt` | `erp_core/masters/machine_history/{YYYY-MM}_{NN}` | Month-wise (`changedAt`) + sharded at 650 KB |
| 11 | `leads` | `status`, `createdAt` | `erp_sales/leads/buckets/{active \| closed_YYYY-MM}_{NN}` | Active pipeline doc + closed month-wise shards |
| 12 | `salesOrders` | `orderDate` | `erp_sales/orders/months/{YYYY-MM}_{NN}` | Month-wise (`orderDate`) + sharded + monthly `summary` |
| 13 | `historicalSales` | `branch`, `orderDate` | `erp_sales/historical_sales/buckets/{branch}_{YYYY-MM}_{NN}` | Branch + month-wise + sharded + `totalsByCustomerKey` on parent |
| 14 | `dispatches` | `dispatchDate` | `erp_sales/dispatches/months/{YYYY-MM}_{NN}` | Month-wise (`dispatchDate`) + sharded + embedded `transport` |
| 15 | `purchaseOrders` | `orderDate` | `erp_procurement/purchase_orders/months/{YYYY-MM}_{NN}` | Month-wise (`orderDate`) + sharded + monthly `summary` |
| 16 | `grns` | `date` | `erp_procurement/grns/months/{YYYY-MM}_{NN}` | Month-wise (`date`) + sharded |
| 17 | `qcInspections` | `inspectionDate` | `erp_procurement/qc_inspections/months/{YYYY-MM}_{NN}` | Month-wise (`inspectionDate`) + embedded `parameters[]` |
| 18 | `productionOrders` | `plannedStartDate` | `erp_production/orders/months/{YYYY-MM}_{NN}` | Month-wise (`plannedStartDate`) + embedded `materialCheck[]` |
| 19 | `productionBatches` | `productionDate` | `erp_production/batches/months/{YYYY-MM}_{NN}` | Month-wise (`productionDate`) + embedded `rawMaterialLots[]` |
| 20 | `stockMovements` | `date` | `erp_production/stock_movements/months/{YYYY-MM}_{NN}` | Month-wise (`date`) + high-capacity sharding (650 KB cap) |
| 21 | `salesInvoices` *(+ legacy `invoices`)* | `invoiceDate` | `erp_finance_docs/sales_invoices/months/{YYYY-MM}_{NN}` | Month-wise (`invoiceDate`) + sharded + merges stray `invoices` docs |
| 22 | `payments` | `paymentDate` | `erp_finance_docs/payments/months/{YYYY-MM}_{NN}` | Month-wise (`paymentDate`) + sharded |
| 23 | `expenses` | `date` | `erp_finance_docs/expenses/months/{YYYY-MM}_{NN}` | Month-wise (`date`) + sharded + category totals |
| 24 | `documents` | `uploadDate` | `erp_finance_docs/documents/months/{YYYY-MM}_{NN}` | Month-wise (`uploadDate`) + sharded (URLs only, no binary blobs) |

> **Notes on client-only structures in `client/src/types/erp.ts`:**
> - **`ErpAlert` (`alerts`)**: Currently stored only in browser `localStorage` (`ERPContext.tsx`); no Firestore collection exists. Keep local or optionally add `erp_core/alerts` if cross-device persistence is needed later.
> - **`Quotation` & `ProductionEntry`**: Defined in `erp.ts` / `seedTransactions.ts`, with no Firestore collections today. If persisted later, they slot cleanly into `erp_sales/quotations/months/{YYYY-MM}_{NN}` and `erp_production/entries/months/{YYYY-MM}_{NN}`.

---

## 5. Document Schemas & Subdocument Structures

### 5.1 `erp_core/sync_state` (1-Read Delta Gate)

Eliminates unnecessary reads during 30s polling and tab-focus syncs:

```json
{
  "schemaVersion": 2,
  "updatedAt": "2026-12-14T10:30:00.000Z",
  "modules": {
    "company":          { "lastUpdatedAt": 1797244200000, "docCount": 1 },
    "customers":        { "lastUpdatedAt": 1797244200000, "recordCount": 142, "shards": 1 },
    "suppliers":        { "lastUpdatedAt": 1797240000000, "recordCount": 38,  "shards": 1 },
    "rawMaterials":     { "lastUpdatedAt": 1797244100000, "recordCount": 85,  "shards": 1 },
    "products":         { "lastUpdatedAt": 1797240000000, "recordCount": 44,  "shards": 1 },
    "boms":             { "lastUpdatedAt": 1797240000000, "recordCount": 30,  "shards": 1 },
    "vehicles":         { "lastUpdatedAt": 1797200000000, "recordCount": 12,  "shards": 1 },
    "employees":        { "lastUpdatedAt": 1797200000000, "recordCount": 25,  "shards": 1 },
    "machinery":        { "lastUpdatedAt": 1797241000000, "recordCount": 18,  "shards": 1 },
    "machineHistory":   { "lastUpdatedAt": 1797241000000, "recordCount": 64,  "shards": 2 },
    "leads":            { "lastUpdatedAt": 1797244000000, "recordCount": 90,  "shards": 2 },
    "salesOrders":      { "lastUpdatedAt": 1797244200000, "recordCount": 210, "shards": 3 },
    "historicalSales":  { "lastUpdatedAt": 1796600000000, "recordCount": 1450,"shards": 8 },
    "dispatches":       { "lastUpdatedAt": 1797243000000, "recordCount": 180, "shards": 3 },
    "purchaseOrders":   { "lastUpdatedAt": 1797242000000, "recordCount": 120, "shards": 2 },
    "grns":             { "lastUpdatedAt": 1797242000000, "recordCount": 115, "shards": 2 },
    "qcInspections":    { "lastUpdatedAt": 1797242000000, "recordCount": 140, "shards": 2 },
    "productionOrders": { "lastUpdatedAt": 1797243500000, "recordCount": 95,  "shards": 2 },
    "productionBatches":{ "lastUpdatedAt": 1797243500000, "recordCount": 110, "shards": 2 },
    "stockMovements":   { "lastUpdatedAt": 1797244200000, "recordCount": 890, "shards": 4 },
    "salesInvoices":    { "lastUpdatedAt": 1797243900000, "recordCount": 205, "shards": 3 },
    "payments":         { "lastUpdatedAt": 1797243900000, "recordCount": 175, "shards": 2 },
    "expenses":         { "lastUpdatedAt": 1797241500000, "recordCount": 160, "shards": 2 },
    "documents":        { "lastUpdatedAt": 1797230000000, "recordCount": 75,  "shards": 1 }
  }
}
```

### 5.2 Parent Index Document Schema (e.g., `erp_sales/orders`, `erp_core/masters`)

Every subcollection's parent document holds a **`shardManifest`** and **`idIndex`** (or `id -> shardDocId` lookup map) so single-record updates/deletes know the exact target shard in **0 extra query reads**:

```json
{
  "entity": "salesOrders",
  "totalCount": 210,
  "updatedAt": "2026-12-14T10:30:00.000Z",
  "shardManifest": {
    "2026-11_00": {
      "month": "2026-11",
      "shard": 0,
      "count": 88,
      "approxBytes": 142300,
      "isFull": false,
      "updatedAt": 1796083200000
    },
    "2026-12_00": {
      "month": "2026-12",
      "shard": 0,
      "count": 122,
      "approxBytes": 198400,
      "isFull": false,
      "updatedAt": 1797244200000
    }
  },
  "idToShard": {
    "SO-1001": "2026-11_00",
    "SO-1002": "2026-12_00"
  }
}
```

> **Size note on `idToShard`**: Each entry (`"id": "YYYY-MM_00"`) is ~30 bytes, so even 10,000 IDs is ~300 KB (well under 1 MiB). For ultra-high-volume logs (`stockMovements`, `historicalSales`) exceeding ~8,000 records, `idToShard` can itself be split into `id_index_00` or omitted in favor of passing `(month, shard)` or querying only the target month.

### 5.3 Master Catalog Shard Schema (`erp_core/masters/catalogs/customers_00`)

```json
{
  "entity": "customers",
  "shard": 0,
  "count": 142,
  "approxBytes": 118500,
  "updatedAt": 1797244200000,
  "items": {
    "cust_01": {
      "id": "cust_01",
      "code": "CUST-001",
      "customerName": "Patel Agro Agencies",
      "companyName": "Patel Agro Agencies Pvt Ltd",
      "contactPerson": "Ramesh Patel",
      "mobile": "9876543210",
      "email": "patel@example.com",
      "addresses": {
        "billing": "...",
        "shipping": "...",
        "state": "Gujarat"
      },
      "taxAndCredit": {
        "gstin": "24AAAAA0000A1Z5",
        "creditLimit": 500000,
        "paymentTerms": "Net 30 Days"
      },
      "customerType": "Dealer",
      "assignedSalesperson": "Kiran",
      "totalSales": 1250000,
      "outstandingBalance": 85000,
      "createdAt": "2026-10-22T04:39:00.000Z",
      "updatedAt": "2026-12-14T09:15:00.000Z"
    }
  }
}
```

### 5.4 Monthly Transaction Shard Schema (`erp_sales/orders/months/2026-12_00`)

```json
{
  "entity": "salesOrders",
  "month": "2026-12",
  "shard": 0,
  "count": 45,
  "approxBytes": 84200,
  "updatedAt": 1797244200000,
  "summary": {
    "totalAmount": 3480000,
    "totalQuantityMT": 412.5,
    "byStatus": {
      "Confirmed": 12,
      "In Production": 8,
      "Dispatched": 15,
      "Completed": 10
    }
  },
  "items": {
    "so_abc123": {
      "id": "so_abc123",
      "orderNumber": "SO-2612-045",
      "customerId": "cust_01",
      "customerName": "Patel Agro Agencies",
      "orderDate": "2026-12-14",
      "deliveryDate": "2026-12-18",
      "productId": "prod_01",
      "productName": "Bentonite Granules",
      "quantityMT": 20,
      "ratePerMT": 4500,
      "discountPercent": 0,
      "taxPercent": 5,
      "totalAmount": 94500,
      "status": "Confirmed",
      "packaging": {
        "material": "50kg HDPE Bag",
        "materialId": "rm_bag_50",
        "units": 400,
        "packSizeKg": 50,
        "deducted": true,
        "unitsDeducted": 400
      },
      "links": {
        "quotationId": null,
        "productionOrderId": null,
        "dispatchId": null,
        "invoiceId": null
      },
      "createdAt": "2026-12-14T08:00:00.000Z",
      "updatedAt": "2026-12-14T08:00:00.000Z"
    }
  }
}
```

### 5.5 Historical Sales Bucket Schema (`erp_sales/historical_sales/buckets/bhavnagar_2025-04_00`)

- **Parent doc (`erp_sales/historical_sales`)** stores `totalsByCustomerKey: { [customerIdOrCode]: number }` and `shardManifest`.
- **Bucket docs** group by normalized branch (`bhavnagar` / `palej` / `other`) + `YYYY-MM` + shard (`_00`, `_01`...):

```json
{
  "entity": "historicalSales",
  "branch": "Bhavnagar Sale",
  "month": "2025-04",
  "shard": 0,
  "count": 180,
  "approxBytes": 122000,
  "updatedAt": 1796600000000,
  "summary": {
    "totalAmount": 4215000,
    "totalQuantity": 510
  },
  "items": {
    "hs_001": {
      "id": "hs_001",
      "billNumber": "BHV-001",
      "branch": "Bhavnagar Sale",
      "customerId": "cust_01",
      "customerCode": "CUST-001",
      "customerName": "Patel Agro Agencies",
      "sheetPartyName": "PATEL AGRO AGENCIES",
      "orderDate": "2025-04-12",
      "productName": "Gypsum Granules",
      "quantity": 10,
      "unit": "MT",
      "bardanBags": 200,
      "taxes": { "baseAmount": 40000, "cgst": 1000, "sgst": 1000, "igst": 0 },
      "totalAmount": 42000,
      "status": "Completed"
    }
  }
}
```

---

## 6. Read/Write Optimization Impact & 1 MiB Safety Rules

### 6.1 Expected Read/Write Reduction

| Operation | Old Architecture | New Architecture | Reduction |
|---|---|---|---|
| **30s Delta Poll (no changes)** | Up to **24 full collection scans** when 30s server cache misses (1,000s of reads) | **1 read** on `erp_core/sync_state` (0 reads while cached in server memory) | **~99% fewer reads** |
| **Full Initial App Load** | ~2,500–5,000+ document reads (1 per record across 24 collections) | **~30–60 bucket document reads** across all 24 modules | **~95–98% fewer reads** |
| **Create / Update 1 Record** | `set()` (1 write) + `get()` (1 read) = **1 write + 1 read** | `update({ "items.<id>": payload })` (1 write) + return constructed payload in memory (**0 reads**) | **100% fewer mutation reads** |
| **Load Recent Month Orders / Stock** | Scans entire history collection | Reads only `2026-12_00` (+ `_01` if sharded) = **1–2 reads** | **~95%+ fewer reads** |

### 6.2 1 MiB Document Limit Guardrails

- **Soft Cap (`650 KB`)**: Before writing into any shard, compute `Buffer.byteLength(JSON.stringify(shardDoc), "utf8")`. If adding a record pushes the shard past **650,000 bytes**, seal the current shard (`isFull: true`) and write to `shard + 1`.
- **Single-Record Safety**: An average ERP record is `350 B – 1.5 KB`, meaning each shard safely holds **~400–1,200 records** while remaining at `< 65%` of Firestore's `1,048,576`-byte limit.
- **Attachments (`documents` & `qcInspections`)**: Only `fileUrl`, `fileName`, and `fileSize` are stored in Firestore—never base64 file strings.

---

## 7. Old Database → New Database Migration & Accuracy Guarantee

### Can the old database data be integrated/mapped with ZERO error and 100% accuracy?

**Yes — 100% complete, zero-loss migration is achievable**, provided the migration follows a deterministic, idempotent 4-phase pipeline:

1. **Phase 1 — Non-Destructive Read & Export Snapshot**
   - Read all 24 old collections (plus check the legacy client-fallback `"invoices"` collection so any stray invoice docs are captured and deduplicated by `id`).
   - Save a local JSON backup snapshot of all raw records before any write.

2. **Phase 2 — Deterministic Transform & Byte-Aware Sharding**
   - Preserve **every original `id` and every original field** (lossless mapping inside `items[id]`; if optional fields are nested into helper maps like `packaging` or `taxes`, API response mappers return the exact TypeScript shape expected by `client/src/types/erp.ts`).
   - **Safe Date Bucketing**: Extract `YYYY-MM` from the module's date field (`orderDate`, `invoiceDate`, `paymentDate`, `date`, `inspectionDate`, `productionDate`, `plannedStartDate`, `dispatchDate`, `uploadDate`, `changedAt`).
     - Supports `YYYY-MM-DD`, `DD/MM/YYYY`, `DD-MM-YYYY`, ISO strings, and Firestore `Timestamp` objects.
     - Records with missing/unparseable dates route safely to an `"undated_00"` shard (never dropped or errored).
   - **Inline Blob Guard**: If any old `documents` or `qcInspections` record contains an inline `data:...;base64,...` string, extract it to `/uploads/` and replace it with a URL before sharding so no single record ever breaks the 1 MiB Firestore limit.
   - **Chunked `WriteBatch`**: Write shards + parent `shardManifest` + `erp_core/sync_state` using batches of max 400 writes / `< 5 MB` payload. (Because records are bundled into ~40–80 shard docs total, the entire migration uses only **~50–150 Firestore writes**—easily fitting inside the Spark plan's 20,000 writes/day limit.)

3. **Phase 3 — Automated 100% Verification Audit (Zero-Error Gate)**
   Before switching the app or touching any old collection, an automated verifier script asserts:
   - **Count Parity**: `oldTotalCount === newTotalCount` for every single one of the 24 collections.
   - **ID Set Equality**: Every single old `doc.id` exists in the new shard structure (`missingIds.length === 0`, `duplicateIds.length === 0`).
   - **Field-by-Field Deep Equality**: Every primitive field and nested array (`BOM.items`, `QCInspection.parameters`, `ProductionOrder.materialCheck`, `ProductionBatch.rawMaterialLots`, numeric balances, strings) matches the old snapshot.
   - **Max Document Size Check**: Every newly written Firestore document is verified `< 700 KB`.

4. **Phase 4 — Cutover & Safety Rules**
   - **Do NOT delete old collections** during migration; keep them read-only as an instant rollback fallback until production verification passes.
   - **Stop concurrent writes during cutover** (or run a final delta sync on `updatedAt >= migrationStartTime`) and disable direct client Firestore writes in `erpPersistence.service.ts` so all writes go exclusively through the updated server repositories.
