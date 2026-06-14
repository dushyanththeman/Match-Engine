import mongoose, { Document, Schema } from 'mongoose';

export interface IPOItem {
  itemCode: string | null;
  sku: string | null;
  description: string;
  hsn: string | null;
  quantity: number;
  mrp: number | null;
  unitPrice: number;
  taxableValue: number;
  cgstRate: number | null;
  cgstAmount: number | null;
  sgstRate: number | null;
  sgstAmount: number | null;
  totalAmount: number;
}

export interface IPurchaseOrder extends Document {
  poNumber: string;
  poDate: Date;
  vendorName: string;
  vendorGSTIN: string;
  buyerGSTIN: string;
  paymentTerms: string;
  expectedDeliveryDate: Date;
  items: IPOItem[];
  totalQuantity: number;
  totalTaxableValue: number;
  totalGST: number;
  grandTotal: number;
  rawText: string;
  documentId: string;
  createdAt: Date;
  updatedAt: Date;
}

const POItemSchema = new Schema<IPOItem>({
  itemCode: { type: String, required: false, default: null },
  sku: { type: String, required: false, default: null },
  description: { type: String, required: true },
  hsn: { type: String },
  quantity: { type: Number, required: true },
  mrp: { type: Number },
  unitPrice: { type: Number, required: true },
  taxableValue: { type: Number, required: true },
  cgstRate: { type: Number },
  cgstAmount: { type: Number },
  sgstRate: { type: Number },
  sgstAmount: { type: Number },
  totalAmount: { type: Number, required: true },
});

const PurchaseOrderSchema = new Schema<IPurchaseOrder>(
  {
    poNumber: { type: String, required: true, unique: true },
    poDate: { type: Date, required: true },
    vendorName: { type: String, required: true },
    vendorGSTIN: { type: String, required: true },
    buyerGSTIN: { type: String, required: true },
    paymentTerms: { type: String },
    expectedDeliveryDate: { type: Date },
    items: [POItemSchema],
    totalQuantity: { type: Number, required: true },
    totalTaxableValue: { type: Number, required: true },
    totalGST: { type: Number, required: true },
    grandTotal: { type: Number, required: true },
    rawText: { type: String, required: true },
    documentId: { type: String, required: true },
  },
  { timestamps: true }
);

export const PurchaseOrder = mongoose.model<IPurchaseOrder>('PurchaseOrder', PurchaseOrderSchema);
