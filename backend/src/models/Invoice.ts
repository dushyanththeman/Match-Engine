import mongoose, { Document, Schema } from 'mongoose';

export interface IInvoiceItem {
  itemCode: string | null;
  sku: string | null;
  description: string;
  quantity: number;
  unitPrice: number;
  taxableValue: number;
  cgstAmount: number | null;
  sgstAmount: number | null;
  totalAmount: number;
}

export interface IInvoice extends Document {
  invoiceNumber: string;
  poNumber: string;
  invoiceDate: Date;
  vendorName: string;
  vendorGSTIN: string;
  items: IInvoiceItem[];
  totalQuantity: number;
  totalTaxableValue: number;
  totalGST: number;
  grandTotal: number;
  rawText: string;
  documentId: string;
  createdAt: Date;
  updatedAt: Date;
}

const InvoiceItemSchema = new Schema<IInvoiceItem>({
  itemCode: { type: String, required: false, default: null },
  sku: { type: String, required: false, default: null },
  description: { type: String, required: true },
  quantity: { type: Number, required: true },
  unitPrice: { type: Number, required: true },
  taxableValue: { type: Number, required: true },
  cgstAmount: { type: Number },
  sgstAmount: { type: Number },
  totalAmount: { type: Number, required: true },
});

const InvoiceSchema = new Schema<IInvoice>(
  {
    invoiceNumber: { type: String, required: true, unique: true },
    poNumber: { type: String, required: true },
    invoiceDate: { type: Date, required: true },
    vendorName: { type: String, required: true },
    vendorGSTIN: { type: String, required: true },
    items: [InvoiceItemSchema],
    totalQuantity: { type: Number, required: true },
    totalTaxableValue: { type: Number, required: true },
    totalGST: { type: Number, required: true },
    grandTotal: { type: Number, required: true },
    rawText: { type: String, required: true },
    documentId: { type: String, required: true },
  },
  { timestamps: true }
);

export const Invoice = mongoose.model<IInvoice>('Invoice', InvoiceSchema);
