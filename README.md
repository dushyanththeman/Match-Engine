# MatchIQ — Three-Way Match Engine

A backend service with a React dashboard for automating three-way matching 
between Purchase Orders (PO), Goods Receipt Notes (GRN), and Invoices using 
AI-powered document parsing.

## What It Does

In procurement workflows, a three-way match verifies that what was ordered 
(PO), what was received (GRN), and what was billed (Invoice) all agree before 
a payment is approved. MatchIQ automates this by:

- Accepting PDF uploads of PO, GRN, and Invoice documents
- Extracting structured line-item data using Gemini AI
- Storing parsed documents in MongoDB linked by PO number
- Running item-level matching with configurable validation rules
- Returning a detailed match result with discrepancies and status

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Node.js + Express + TypeScript |
| Database | MongoDB with Mongoose |
| AI Parsing | Gemini 1.5 Flash (Groq llama-3.3-70b as fallback) |
| File Upload | Multer |
| PDF Extraction | pdf-parse |
| Frontend | React + TypeScript + Vite + Tailwind CSS |
| API Docs | Swagger/OpenAPI (swagger-jsdoc + swagger-ui-express) |

---

## Approach

### Document Parsing Flow
PDF Upload → Multer (temp storage) → pdf-parse (text extraction)

→ AI Provider (structured JSON) → MongoDB (storage)

→ matchService.runMatch() → MatchResult upsert

1. User uploads a PDF with a `documentType` field (po / grn / invoice)
2. `pdf-parse` extracts raw text from the PDF
3. Raw text is sent to the AI provider with a document-type-specific prompt
4. The AI returns structured JSON (poNumber, items[], quantities, dates, etc.)
5. Parsed data is saved to the appropriate MongoDB collection
6. The matching engine runs immediately for the linked `poNumber`
7. A `MatchResult` document is upserted with the latest match state

### AI Provider Abstraction

Both Gemini and Groq implement the same `AIProvider` interface:

```typescript
interface AIProvider {
  extractStructuredData(
    rawText: string, 
    documentType: 'po' | 'grn' | 'invoice'
  ): Promise<any>;
}
```

Switching providers requires only a single environment variable change — 
zero code changes. Gemini 1.5 Flash is the default due to its large context 
window (1M tokens), which handles long multi-page PO documents reliably.
Groq is available as an alternative for environments where Gemini is 
unavailable, with automatic text truncation to stay within free tier limits.

---

## Data Model

### Collections

**PurchaseOrder**
poNumber (unique), poDate, vendorName, vendorGSTIN, buyerGSTIN,

paymentTerms, expectedDeliveryDate,

items[]: { itemCode, sku, description, hsn, quantity, mrp,

unitPrice, taxableValue, cgstRate, cgstAmount,

sgstRate, sgstAmount, totalAmount }

totalQuantity, totalTaxableValue, totalGST, grandTotal

**GRN**
grnNumber (unique), poNumber, grnDate, invoiceNumber,

items[]: { itemCode, sku, description,

expectedQuantity, receivedQuantity,

unitPrice, taxableValue, totalAmount }

totalReceivedQty, grandTotal

**Invoice**
invoiceNumber (unique), poNumber, invoiceDate, vendorName, vendorGSTIN,

items[]: { itemCode, sku, description, quantity,

unitPrice, taxableValue, cgstAmount,

sgstAmount, totalAmount }

totalQuantity, totalTaxableValue, totalGST, grandTotal

**MatchResult**
poNumber (unique), status, po (ref), grns (ref[]), invoices (ref[]),

itemMatches[]: { itemCode, sku, description, poQty, totalGrnQty,

totalInvoiceQty, status, discrepancies[] }

discrepancies[], summary: { totalPOItems, matchedItems,

mismatchedItems, missingInGRN,

missingInInvoice }

lastUpdated

### Relationships
PurchaseOrder ──┐

├── linked via poNumber ──→ MatchResult

GRN ────────────┤                          (references ObjectIds)

│

Invoice ────────┘

---

## Item Matching Key

Items are matched using a **3-tier strategy**, chosen because real-world 
procurement documents frequently use inconsistent codes across systems:

**Tier 1 — Numeric SKU exact match (primary)**
If both items have a numeric-only `itemCode` (e.g. `11423`, `18003`), 
match directly on that value. This is the most reliable key as numeric 
SKUs are consistent across PO and GRN documents.

**Tier 2 — Normalized description match (fallback)**
Descriptions are normalized by:
- Stripping brand prefixes (`PSM`, `Meatigo`, `RTC`, `Everyday`, `Frozen`)
- Removing weight/unit suffixes (`g`, `kg`, `pcs`, `pieces`)
- Removing percentage annotations like `(5%)`
- Lowercasing and collapsing whitespace

If normalized descriptions match, the items are considered the same product.

**Tier 3 — GRN SKU as canonical anchor**
GRN numeric SKUs are treated as the most reliable canonical identifier. 
When a GRN item matches a PO item via description (Tier 2), the GRN's 
numeric SKU becomes the canonical key for that product across all three 
documents.

**Why this matters:** Invoice documents in this domain use vendor-internal 
item codes that do not correspond to the buyer's numeric SKU system. 
Truncated slug codes (e.g. `psm_frozen_chicken_s`) collide across multiple 
distinct products, causing false quantity aggregation. The 3-tier approach 
correctly resolves these collisions by anchoring on GRN numeric SKUs and 
normalized descriptions.

---

## Matching Logic

Implemented in `backend/src/services/matchService.ts`.

### Validation Rules (per item)

| Rule | Condition | Discrepancy Code |
|---|---|---|
| GRN over-receipt | GRN qty > PO qty | `grn_qty_exceeds_po_qty` |
| Invoice overbilling | Invoice qty > PO qty | `invoice_qty_exceeds_po_qty` |
| Invoice exceeds receipt | Invoice qty > GRN qty | `invoice_qty_exceeds_grn_qty` |
| Late invoice | Invoice date > PO date | `invoice_date_after_po_date` |
| Unknown item | Item in GRN/Invoice not in PO | `item_missing_in_po` |
| Duplicate PO | Second PO with same poNumber | `duplicate_po` |

### Status Logic
insufficient_documents → PO missing, or no GRN and no Invoice

matched               → All items match, no rule violations

partially_matched     → Some items present but missing in GRN or Invoice

mismatch             → Any rule violation or critical discrepancy

### Execution Flow
runMatch(poNumber)

├── Load PO + all GRNs + all Invoices from MongoDB

├── Build canonical item map from PO (Tier 1: numeric SKU, Tier 2: desc)

├── Aggregate GRN receivedQty per item key

├── Aggregate Invoice qty per item key

├── Evaluate all 6 rules per item

├── Calculate summary statistics

├── Determine overall status

└── Upsert MatchResult (findOneAndUpdate, upsert: true)

---

## Out-of-Order Upload Handling

Documents are stored independently — no document type needs to be uploaded 
first. `runMatch()` is called after every upload regardless of document type.

| Scenario | Behavior |
|---|---|
| Only PO uploaded | `insufficient_documents` |
| GRN before PO | Saved to MongoDB; when PO arrives, match recalculates |
| Invoice before GRN | Saved; match runs with available documents |
| All 3 present | Full three-way match evaluates all rules |

The `MatchResult` collection uses `upsert: true` on `poNumber`, so the 
result is continuously recalculated and overwritten — never stale.

---

## Assumptions

- One PO per `poNumber`; duplicate PO uploads flag `duplicate_po`
- Multiple GRNs and Invoices per PO are fully supported
- GRN partial receipts (Recv Qty < Exp Qty) are valid; matching uses 
  received quantity, not expected
- Invoice `itemCode` fields may be null or contain vendor-internal codes 
  that don't match buyer SKU numbers — the 3-tier matching handles this
- PDF documents are text-based (not scanned images); pdf-parse extracts 
  text before sending to AI
- The `invoice_date_after_po_date` rule is a legitimate business flag, 
  not a system error — invoices should not predate the order they bill for

---

## Tradeoffs

**Synchronous matching on upload**
Chosen for simplicity and immediate feedback. A production system at scale 
would use a job queue (BullMQ/SQS) for async processing with retry logic.

**PDF text extraction before AI**
Sending extracted text rather than raw PDFs to the AI is cheaper, faster, 
and more reliable for structured table documents. The tradeoff is that 
scanned/image-based PDFs would return empty text and fail gracefully with 
a clear error message.

**Temporary file storage**
Uploaded files are deleted after processing. A production system would 
persist originals in cloud storage (S3/GCS) for audit trails and 
reprocessing.

**Description normalization is heuristic**
The brand prefix strip list (`PSM`, `Meatigo`, `RTC`, etc.) is derived 
from the sample data. A production system would use a product master 
catalog as the canonical source of truth rather than cross-document 
description matching.

**Single-provider fallback chain**
The fallback from Gemini to Groq handles API outages gracefully, but 
the two providers may return slightly different parsed values for 
ambiguous fields. A production system would validate and normalize 
AI output against a strict schema with confidence scores.

---

## What I'd Improve With More Time

1. **Job queue (BullMQ)** — async parsing with retry, dead letter queues, 
   and progress tracking for large document batches
2. **Product master catalog** — replace heuristic description matching 
   with a canonical SKU database for deterministic item resolution
3. **Vision-based parsing** — handle scanned PDFs and handwritten documents 
   using Gemini's native vision API instead of pdf-parse text extraction
4. **User authentication** — multi-tenant support with JWT auth and 
   role-based access (approver, viewer, admin)
5. **Webhook notifications** — alert stakeholders when match status changes 
   or discrepancies are detected
6. **Cloud file storage** — S3/GCS for original document persistence and 
   audit trail
7. **Audit logging** — immutable log of every document operation and 
   match recalculation
8. **Configurable rules engine** — allow business users to define custom 
   matching tolerance thresholds (e.g. allow ±2% quantity variance)
9. **Export and reporting** — PDF match reports, scheduled summaries, 
   analytics on vendor accuracy over time
10. **Redis caching** — cache frequent match lookups to reduce MongoDB 
    load for high-read scenarios

---

## Running Locally

### Prerequisites
- Node.js 18+
- MongoDB 7.0+
- Gemini API key (get one free at [aistudio.google.com](https://aistudio.google.com))

### Backend

```bash
cd backend
npm install
cp .env.example .env
# Add your GEMINI_API_KEY and MONGODB_URI to .env
npm run dev
# Runs on http://localhost:3001
# Swagger docs: http://localhost:3001/api/docs
```

### Frontend

```bash
cd frontend
npm install
npm run dev
# Runs on http://localhost:3000
```

### Switching AI Provider

```bash
# Default — Gemini 1.5 Flash
AI_PROVIDER=gemini
GEMINI_API_KEY=your_key

# Alternative — Groq llama-3.3-70b
AI_PROVIDER=groq
GROQ_API_KEY=your_key
```

---

## API Reference

Full documentation at `http://localhost:3001/api/docs` (Swagger UI).

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/documents/upload` | Upload and parse a PDF document |
| GET | `/api/documents/:id` | Get parsed document by ID |
| GET | `/api/documents` | List documents (filter by type, poNumber) |
| DELETE | `/api/documents/:id` | Delete a document and re-trigger match |
| GET | `/api/match/:poNumber` | Get three-way match result |
| GET | `/api/match` | List all match results (paginated) |
| GET | `/api/health` | Health check with active provider info |

Import `docs/matchiq.postman_collection.json` into Postman and set the 
`baseUrl` variable to `http://localhost:3001` to test all endpoints.

---

## Sample Outputs

See `sample-outputs/` for example parsed JSON and match results:

- `po-parsed.json` — Parsed Purchase Order with 39 line items
- `grn-parsed.json` — Parsed GRN with received quantities
- `invoice-parsed.json` — Parsed Invoice with billing details
- `match-result.json` — Three-way match result with item-level status

---

## Project Structure
matchiq/

├── backend/

│   ├── src/

│   │   ├── config/        # DB connection, env validation

│   │   ├── providers/     # Gemini + Groq AI provider implementations

│   │   ├── models/        # Mongoose schemas (PO, GRN, Invoice, MatchResult)

│   │   ├── services/      # parseService.ts, matchService.ts

│   │   ├── controllers/   # documentController.ts, matchController.ts

│   │   ├── routes/        # documents.ts, match.ts

│   │   ├── middleware/    # Multer upload, error handler

│   │   ├── utils/         # prompts.ts, pdfExtractor.ts

│   │   └── app.ts

│   └── .env.example

├── frontend/

│   └── src/

│       ├── components/

│       ├── pages/         # Dashboard, Upload, Matches, Documents

│       └── services/      # API client

├── docs/

│   └── matchiq.postman_collection.json

├── sample-outputs/

│   ├── po-parsed.json

│   ├── grn-parsed.json

│   ├── invoice-parsed.json

│   └── match-result.json

└── README.md
