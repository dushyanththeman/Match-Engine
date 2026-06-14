# MatchIQ - Three-Way Match Engine

A production-quality backend service with a polished frontend dashboard for performing three-way matching between Purchase Orders (PO), Goods Receipt Notes (GRN), and Invoices using AI-powered document parsing.

## Overview

MatchIQ enables organizations to automate the verification process by comparing PO, GRN, and Invoice data at the item level, identifying discrepancies such as quantity mismatches, missing documents, and billing errors.

## Tech Stack

- **Backend:** Node.js + Express + TypeScript
- **Database:** MongoDB with Mongoose
- **AI Parsing:** Provider-abstracted (Gemini 1.5 Flash OR Groq llama-3.3-70b-versatile)
- **File Upload:** Multer (PDF/image support)
- **PDF Parsing:** pdf-parse
- **Frontend:** React + TypeScript + Vite + Tailwind CSS
- **API Docs:** Swagger/OpenAPI via swagger-jsdoc + swagger-ui-express

## Approach

MatchIQ uses a provider-abstracted AI parsing system that allows switching between different AI providers (Gemini or Groq) without changing code. Documents are uploaded via a REST API, parsed using AI to extract structured data, stored in MongoDB, and automatically trigger three-way matching logic. The matching is performed at the item level using a composite key strategy, and results are upserted to allow for out-of-order document uploads.

### Key Features

- **Provider-Agnostic AI:** Switch between Gemini and Groq via environment variable
- **Out-of-Order Handling:** Documents can be uploaded in any order; matching is triggered on each upload
- **Item-Level Matching:** Detailed comparison at SKU/item level with discrepancy tracking
- **Real-Time Status:** Immediate feedback on match status and issues
- **RESTful API:** Clean API design with Swagger documentation
- **Modern Frontend:** Professional React dashboard with Tailwind CSS

## Switching AI Provider

MatchIQ supports two AI providers for document parsing. Switching is as simple as changing an environment variable:

### Using Gemini (Default)
```bash
# backend/.env
AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key_here
```

### Using Groq
```bash
# backend/.env
AI_PROVIDER=groq
GROQ_API_KEY=your_groq_api_key_here
```

Both providers implement the same `AIProvider` interface and return identical JSON schemas, ensuring seamless switching.

## Data Model

### Collections

#### PurchaseOrder
Stores purchase order data with line items, taxes, and totals. Linked to GRNs and Invoices via `poNumber`.

#### GRN (Goods Receipt Note)
Stores goods receipt data with expected vs. received quantities. Linked to PO via `poNumber`.

#### Invoice
Stores invoice data with billing details and line items. Linked to PO via `poNumber`.

#### MatchResult
Stores the result of three-way matching with item-level details, discrepancies, and summary statistics. Linked to PO, GRNs, and Invoices via ObjectId references.

### Relationships
- PO, GRN, and Invoice are linked via `poNumber` field
- MatchResult references the actual document ObjectIds
- Multiple GRNs and Invoices can be linked to a single PO

## Item Matching Key

Items are matched using a **composite key strategy**:

1. **Primary Key:** Normalized `itemCode` (SKU code) trimmed to lowercase
   - Example: "11423" → "11423", "SKU-123" → "sku-123"

2. **Fallback Key:** Normalized `description` (first 40 characters, lowercase, trimmed)
   - Used when `itemCode` is absent or invalid

This strategy was chosen because SKU codes appear consistently across PO, GRN, and Invoice documents in the sample data (e.g., SKU 11423, 18003, etc.), providing a reliable matching mechanism. The description fallback ensures robustness when SKU codes are missing.

## Matching Logic

The three-way matching logic (`matchService.ts`) evaluates the following rules:

### Quantity Rules (Per Item)
1. **GRN quantity exceeds PO quantity:** Sum of receivedQty across all GRNs > PO qty
2. **Invoice quantity exceeds PO quantity:** Sum of invoice qty across all Invoices > PO qty  
3. **Invoice quantity exceeds GRN quantity:** Sum of invoice qty > sum of received qty

### Global Rules
4. **Invoice date after PO date:** Any invoice's invoiceDate > PO's poDate
5. **Item missing in PO:** Item in GRN or Invoice not found in PO
6. **Duplicate PO:** If a second PO with same poNumber is uploaded

### Status Determination
- **matched:** All items match exactly across all 3 documents
- **partially_matched:** Some items match, some have issues
- **mismatch:** Critical rule violations or item-level mismatches
- **insufficient_documents:** PO missing, or no GRN and no Invoice

### Process
1. Load PO, all GRNs, and all Invoices for a given `poNumber`
2. Aggregate quantities by item key across all documents
3. Evaluate each matching rule
4. Calculate item-level status and discrepancies
5. Determine overall match status
6. Upsert MatchResult document

## Out-of-Order Upload

Documents are stored independently on upload without requiring all three document types to be present. The matching system handles this gracefully:

1. **Document Upload:** Any document (PO, GRN, or Invoice) can be uploaded first
2. **Match Trigger:** `matchService.runMatch()` is called after every upload for the linked `poNumber`
3. **Insufficient Documents:** If PO is missing, status becomes `insufficient_documents`
4. **Auto-Update:** When the missing PO eventually arrives, the system re-triggers and recalculates
5. **Upsert Strategy:** MatchResult is always an upsert (findOneAndUpdate with upsert:true on poNumber)

This approach ensures:
- No strict upload order requirements
- Immediate feedback on document processing
- Automatic resolution when missing documents arrive
- Idempotent operations (re-uploading same document is safe)

## Assumptions

- One PO per `poNumber` (duplicate PO uploads trigger discrepancy flagging)
- Multiple GRNs and Invoices per PO are supported
- Partial receipts in GRN (Recv Qty < Exp Qty) are stored as received; matching uses received quantity
- PDF text extraction is sufficient for structured table data (vision-based parsing not used)
- AI providers return valid JSON (with error handling for parse failures)
- Documents have consistent SKU/itemCode fields across all types

## Tradeoffs

### Sync vs Async Matching
- **Choice:** Synchronous matching on upload
- **Reason:** Simpler implementation for this scope, immediate feedback
- **Tradeoff:** Not suitable for high-volume scenarios where queue-based processing would be better

### PDF Text vs Vision Parsing  
- **Choice:** Extract text with pdf-parse, send to AI as text
- **Reason:** Cheaper, faster, more reliable for structured tables
- **Tradeoff:** May not handle handwritten content or complex layouts as well

### File Storage
- **Choice:** Temporary local storage, deleted after processing
- **Reason:** Simple for demo/development
- **Tradeoff:** Not suitable for production; should use cloud storage (S3, etc.)

### Composite Key Strategy
- **Choice:** SKU code primary, description fallback
- **Reason:** SKU codes are consistent in sample data, provides reliable matching
- **Tradeoff:** May fail if SKU codes are inconsistent or missing across documents

## What I'd Improve

For a production deployment, I would add:

1. **Job Queue (BullMQ):** Async parsing at scale with retry logic and dead letter queues
2. **File Validation & Virus Scanning:** Security scanning before processing
3. **User Authentication:** Multi-tenant support with role-based access control
4. **Webhook Notifications:** Alert stakeholders on match status changes
5. **Cloud Storage:** S3/GCS integration for file persistence and backup
6. **Audit Logging:** Track all document operations and match changes
7. **Advanced Matching Rules:** Configurable rules engine for business-specific logic
8. **Export/Reporting:** PDF exports, scheduled reports, analytics dashboard
9. **Vision-Based OCR:** Handle scanned documents and handwritten content
10. **Caching:** Redis cache for frequent match lookups

## API Documentation

API documentation is available via Swagger UI at `/api/docs` when the backend is running.

### Key Endpoints

- `POST /api/documents/upload` - Upload and parse documents
- `GET /api/documents/:id` - Get document by ID
- `GET /api/documents` - List documents with filters
- `DELETE /api/documents/:id` - Delete document
- `GET /api/match/:poNumber` - Get match result for PO
- `GET /api/match` - List all match results
- `GET /api/health` - Health check

See `docs/matchiq.postman_collection.json` for a complete Postman collection.

## Running Locally

### Prerequisites
- Node.js 18+
- MongoDB 4.4+
- API key for Gemini or Groq

### Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your API keys and MongoDB URI
npm run dev
```

Backend will run on `http://localhost:3001`
Swagger docs: `http://localhost:3001/api/docs`

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Frontend will run on `http://localhost:3000`

### Sample Data

Sample parsed outputs are available in `sample-outputs/`:
- `po-parsed.json` - Example PO structure
- `grn-parsed.json` - Example GRN structure
- `invoice-parsed.json` - Example Invoice structure
- `match-result.json` - Example match result with partial match

## Project Structure

```
matchiq/
├── backend/
│   ├── src/
│   │   ├── config/          # Configuration (env, db)
│   │   ├── providers/       # AI provider abstraction
│   │   ├── models/          # MongoDB/Mongoose models
│   │   ├── services/        # Business logic (parse, match)
│   │   ├── controllers/     # Request handlers
│   │   ├── routes/          # API routes
│   │   ├── middleware/      # Express middleware
│   │   ├── utils/           # Utilities (pdf, prompts)
│   │   └── app.ts          # Application entry point
│   ├── uploads/            # Temporary file storage
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/      # Reusable components
│   │   ├── pages/          # Page components
│   │   ├── services/       # API client
│   │   └── App.tsx        # App with routing
│   └── package.json
├── docs/
│   └── matchiq.postman_collection.json
├── sample-outputs/         # Example JSON outputs
└── README.md
```

## License

ISC

## Support

For issues and questions, please refer to the project documentation or create an issue in the repository.
