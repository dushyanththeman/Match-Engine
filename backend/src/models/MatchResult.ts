import mongoose, { Document, Schema } from 'mongoose';

export type MatchStatus = 'matched' | 'partially_matched' | 'mismatch' | 'insufficient_documents';
export type ItemMatchStatus = 'matched' | 'mismatch' | 'partial';

export interface IItemMatch {
  itemCode: string | null;
  sku: string | null;
  description: string;
  poQty: number;
  totalGrnQty: number;
  totalInvoiceQty: number;
  status: ItemMatchStatus;
  discrepancies: string[];
}

export interface IMatchSummary {
  totalPOItems: number;
  matchedItems: number;
  mismatchedItems: number;
  missingInGRN: number;
  missingInInvoice: number;
}

export interface IMatchResult extends Document {
  poNumber: string;
  status: MatchStatus;
  po: mongoose.Types.ObjectId;
  grns: mongoose.Types.ObjectId[];
  invoices: mongoose.Types.ObjectId[];
  itemMatches: IItemMatch[];
  discrepancies: string[];
  summary: IMatchSummary;
  lastUpdated: Date;
}

const ItemMatchSchema = new Schema<IItemMatch>({
  itemCode: { type: String, required: false, default: null },
  sku: { type: String, required: false, default: null },
  description: { type: String, required: true },
  poQty: { type: Number, required: true },
  totalGrnQty: { type: Number, required: true },
  totalInvoiceQty: { type: Number, required: true },
  status: { type: String, enum: ['matched', 'mismatch', 'partial'], required: true },
  discrepancies: [{ type: String }],
});

const MatchSummarySchema = new Schema<IMatchSummary>({
  totalPOItems: { type: Number, required: true },
  matchedItems: { type: Number, required: true },
  mismatchedItems: { type: Number, required: true },
  missingInGRN: { type: Number, required: true },
  missingInInvoice: { type: Number, required: true },
});

const MatchResultSchema = new Schema<IMatchResult>(
  {
    poNumber: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: ['matched', 'partially_matched', 'mismatch', 'insufficient_documents'],
      required: true,
    },
    po: { type: Schema.Types.ObjectId, ref: 'PurchaseOrder' },
    grns: [{ type: Schema.Types.ObjectId, ref: 'GRN' }],
    invoices: [{ type: Schema.Types.ObjectId, ref: 'Invoice' }],
    itemMatches: [ItemMatchSchema],
    discrepancies: [{ type: String }],
    summary: MatchSummarySchema,
    lastUpdated: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const MatchResult = mongoose.model<IMatchResult>('MatchResult', MatchResultSchema);
