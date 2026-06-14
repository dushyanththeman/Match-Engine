import mongoose, { Document, Schema } from 'mongoose';

export interface IGRNItem {
  itemCode: string | null;
  sku: string | null;
  description: string;
  expectedQuantity: number;
  receivedQuantity: number;
  unitPrice: number;
  taxableValue: number;
  totalAmount: number;
}

export interface IGRN extends Document {
  grnNumber: string;
  poNumber: string;
  grnDate: Date;
  invoiceNumber: string;
  items: IGRNItem[];
  totalReceivedQty: number;
  grandTotal: number;
  rawText: string;
  documentId: string;
  createdAt: Date;
  updatedAt: Date;
}

const GRNItemSchema = new Schema<IGRNItem>({
  itemCode: { type: String, required: false, default: null },
  sku: { type: String, required: false, default: null },
  description: { type: String, required: true },
  expectedQuantity: { type: Number, required: true },
  receivedQuantity: { type: Number, required: true },
  unitPrice: { type: Number, required: true },
  taxableValue: { type: Number, required: true },
  totalAmount: { type: Number, required: true },
});

const GRNSchema = new Schema<IGRN>(
  {
    grnNumber: { type: String, required: true, unique: true },
    poNumber: { type: String, required: true },
    grnDate: { type: Date, required: true },
    invoiceNumber: { type: String, required: true },
    items: [GRNItemSchema],
    totalReceivedQty: { type: Number, required: true },
    grandTotal: { type: Number, required: true },
    rawText: { type: String, required: true },
    documentId: { type: String, required: true },
  },
  { timestamps: true }
);

export const GRN = mongoose.model<IGRN>('GRN', GRNSchema);
