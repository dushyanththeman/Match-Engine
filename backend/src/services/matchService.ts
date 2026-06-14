import { PurchaseOrder, IPurchaseOrder } from '../models/PurchaseOrder';
import { GRN, IGRN } from '../models/GRN';
import { Invoice, IInvoice } from '../models/Invoice';
import { MatchResult, IMatchResult, IItemMatch, ItemMatchStatus, MatchStatus, IMatchSummary } from '../models/MatchResult';
import mongoose from 'mongoose';

// Helper function to normalize item key (composite key strategy)
function normalizeItemKey(itemCode: string | null, description?: string): string {
  if (itemCode && itemCode.trim()) {
    const code = itemCode.trim().toLowerCase();
    // Skip internal item codes like fg-p-f-0503
    if (code.startsWith('fg-') || code.startsWith('fg_')) {
      // Fall through to description matching
    } else {
      return code;
    }
  }
  if (description && description.trim()) {
    // Use first 40 chars of normalized description
    return description.trim().toLowerCase()
      .replace(/\s+/g, ' ')
      .substring(0, 40);
  }
  return '';
}

export class MatchService {
  async runMatch(poNumber: string): Promise<IMatchResult> {
    try {
      // Load PO, all GRNs, and all Invoices for this poNumber
      const po = await PurchaseOrder.findOne({ poNumber });
      const grns = await GRN.find({ poNumber });
      const invoices = await Invoice.find({ poNumber });

      // Determine status based on document availability
      if (!po) {
        return this.createOrUpdateMatchResult(poNumber, {
          status: 'insufficient_documents',
          po: null as any,
          grns: [],
          invoices: [],
          itemMatches: [],
          discrepancies: ['po_not_found'],
          summary: {
            totalPOItems: 0,
            matchedItems: 0,
            mismatchedItems: 0,
            missingInGRN: 0,
            missingInInvoice: 0,
          },
        });
      }

      if (grns.length === 0 && invoices.length === 0) {
        return this.createOrUpdateMatchResult(poNumber, {
          status: 'insufficient_documents',
          po: po._id,
          grns: [],
          invoices: [],
          itemMatches: [],
          discrepancies: ['no_grn_or_invoice'],
          summary: {
            totalPOItems: po.items.length,
            matchedItems: 0,
            mismatchedItems: 0,
            missingInGRN: po.items.length,
            missingInInvoice: po.items.length,
          },
        });
      }

      // Perform item-level matching
      const itemMatches = this.performItemMatching(po, grns, invoices);
      
      // Calculate discrepancies
      const discrepancies = this.calculateDiscrepancies(po, grns, invoices, itemMatches);
      
      // Calculate summary
      const summary = this.calculateSummary(po, grns, invoices, itemMatches);
      
      // Determine overall status
      const status = this.determineStatus(discrepancies, itemMatches);

      return this.createOrUpdateMatchResult(poNumber, {
        status,
        po: po._id,
        grns: grns.map(g => g._id),
        invoices: invoices.map(i => i._id),
        itemMatches,
        discrepancies,
        summary,
      });

    } catch (error) {
      console.error('Match service error:', error);
      throw error;
    }
  }

  private performItemMatching(
    po: IPurchaseOrder,
    grns: IGRN[],
    invoices: IInvoice[]
  ): IItemMatch[] {
    const itemMatches: IItemMatch[] = [];
    const itemMap = new Map<string, IItemMatch>();

    // Initialize from PO items
    for (const poItem of po.items) {
      const key = normalizeItemKey(poItem.itemCode, poItem.description);
      if (!key) continue;

      itemMap.set(key, {
        itemCode: poItem.itemCode,
        sku: poItem.sku,
        description: poItem.description,
        poQty: poItem.quantity,
        totalGrnQty: 0,
        totalInvoiceQty: 0,
        status: 'matched' as ItemMatchStatus,
        discrepancies: [],
      });
    }

    // Build description-based lookup map for fallback matching
    const descriptionMap = new Map<string, string>(); // description key -> itemCode key
    for (const [key, match] of itemMap) {
      if (match.description) {
        const descKey = match.description.trim().toLowerCase()
          .replace(/\s+/g, ' ').substring(0, 40);
        descriptionMap.set(descKey, key);
      }
    }

    // Aggregate GRN quantities
    for (const grn of grns) {
      for (const grnItem of grn.items) {
        const key = normalizeItemKey(grnItem.itemCode, grnItem.description);
        if (!key) continue;

        // Try direct key lookup first, then description-based fallback
        const match = itemMap.get(key) || itemMap.get(descriptionMap.get(
          normalizeItemKey(null, grnItem.description)) || '');
        
        if (match) {
          match.totalGrnQty += grnItem.receivedQuantity;
        } else {
          // Item in GRN but not in PO
          itemMap.set(key, {
            itemCode: grnItem.itemCode,
            sku: grnItem.sku,
            description: grnItem.description,
            poQty: 0,
            totalGrnQty: grnItem.receivedQuantity,
            totalInvoiceQty: 0,
            status: 'mismatch' as ItemMatchStatus,
            discrepancies: ['item_missing_in_po'],
          });
        }
      }
    }

    // Aggregate Invoice quantities
    for (const invoice of invoices) {
      for (const invItem of invoice.items) {
        const key = normalizeItemKey(invItem.itemCode, invItem.description);
        if (!key) continue;

        // Try direct key lookup first, then description-based fallback
        const match = itemMap.get(key) || itemMap.get(descriptionMap.get(
          normalizeItemKey(null, invItem.description)) || '');
        
        if (match) {
          match.totalInvoiceQty += invItem.quantity;
        } else {
          // Item in Invoice but not in PO
          itemMap.set(key, {
            itemCode: invItem.itemCode,
            sku: invItem.sku,
            description: invItem.description,
            poQty: 0,
            totalGrnQty: 0,
            totalInvoiceQty: invItem.quantity,
            status: 'mismatch' as ItemMatchStatus,
            discrepancies: ['item_missing_in_po'],
          });
        }
      }
    }

    // Evaluate each item match
    for (const [key, match] of itemMap) {
      const discrepancies: string[] = [];

      // Check quantity rules
      if (match.totalGrnQty > match.poQty && match.poQty > 0) {
        discrepancies.push('grn_qty_exceeds_po_qty');
      }

      if (match.totalInvoiceQty > match.poQty && match.poQty > 0) {
        discrepancies.push('invoice_qty_exceeds_po_qty');
      }

      if (match.totalInvoiceQty > match.totalGrnQty) {
        discrepancies.push('invoice_qty_exceeds_grn_qty');
      }

      // Determine item status
      if (discrepancies.length > 0) {
        match.status = discrepancies.includes('item_missing_in_po') ? 'mismatch' : 'partial';
        match.discrepancies = discrepancies;
      } else if (match.totalGrnQty === 0 && match.poQty > 0) {
        match.status = 'partial';
        match.discrepancies = ['missing_in_grn'];
      } else if (match.totalInvoiceQty === 0 && match.poQty > 0) {
        match.status = 'partial';
        match.discrepancies = ['missing_in_invoice'];
      } else {
        match.status = 'matched';
      }

      itemMatches.push(match);
    }

    return itemMatches;
  }

  private calculateDiscrepancies(
    po: IPurchaseOrder,
    grns: IGRN[],
    invoices: IInvoice[],
    itemMatches: IItemMatch[]
  ): string[] {
    const discrepancies: string[] = [];

    // Check for invoice date after PO date
    for (const invoice of invoices) {
      if (invoice.invoiceDate > po.poDate) {
        discrepancies.push('invoice_date_after_po_date');
        break;
      }
    }

    // Check for duplicate POs (this would be caught at upload time, but check here too)
    const poCount = PurchaseOrder.countDocuments({ poNumber: po.poNumber });
    if (poCount > 1) {
      discrepancies.push('duplicate_po');
    }

    // Add item-level discrepancies
    for (const match of itemMatches) {
      for (const disc of match.discrepancies) {
        if (!discrepancies.includes(disc)) {
          discrepancies.push(disc);
        }
      }
    }

    return discrepancies;
  }

  private calculateSummary(
    po: IPurchaseOrder,
    grns: IGRN[],
    invoices: IInvoice[],
    itemMatches: IItemMatch[]
  ): IMatchSummary {
    const totalPOItems = po.items.length;
    let matchedItems = 0;
    let mismatchedItems = 0;
    let missingInGRN = 0;
    let missingInInvoice = 0;

    for (const match of itemMatches) {
      if (match.status === 'matched') {
        matchedItems++;
      } else if (match.status === 'mismatch') {
        mismatchedItems++;
      } else if (match.status === 'partial') {
        if (match.totalGrnQty === 0 && match.poQty > 0) {
          missingInGRN++;
        }
        if (match.totalInvoiceQty === 0 && match.poQty > 0) {
          missingInInvoice++;
        }
      }
    }

    return {
      totalPOItems,
      matchedItems,
      mismatchedItems,
      missingInGRN,
      missingInInvoice,
    };
  }

  private determineStatus(discrepancies: string[], itemMatches: IItemMatch[]): MatchStatus {
    if (discrepancies.includes('po_not_found') || discrepancies.includes('no_grn_or_invoice')) {
      return 'insufficient_documents';
    }

    const hasCriticalDiscrepancies = discrepancies.some(d =>
      ['duplicate_po', 'invoice_date_after_po_date', 'item_missing_in_po'].includes(d)
    );

    if (hasCriticalDiscrepancies) {
      return 'mismatch';
    }

    const allMatched = itemMatches.every(m => m.status === 'matched');
    if (allMatched) {
      return 'matched';
    }

    const hasMismatches = itemMatches.some(m => m.status === 'mismatch');
    if (hasMismatches) {
      return 'mismatch';
    }

    return 'partially_matched';
  }

  private async createOrUpdateMatchResult(
    poNumber: string,
    data: {
      status: MatchStatus;
      po: mongoose.Types.ObjectId;
      grns: mongoose.Types.ObjectId[];
      invoices: mongoose.Types.ObjectId[];
      itemMatches: IItemMatch[];
      discrepancies: string[];
      summary: IMatchSummary;
    }
  ): Promise<IMatchResult> {
    const result = await MatchResult.findOneAndUpdate(
      { poNumber },
      {
        ...data,
        lastUpdated: new Date(),
      },
      { upsert: true, new: true }
    );

    return result!;
  }

  async getMatchResult(poNumber: string): Promise<IMatchResult | null> {
    return MatchResult.findOne({ poNumber })
      .populate('po')
      .populate('grns')
      .populate('invoices');
  }

  async listMatchResults(page: number = 1, limit: number = 20): Promise<{ results: IMatchResult[]; total: number }> {
    const skip = (page - 1) * limit;
    const results = await MatchResult.find()
      .sort({ lastUpdated: -1 })
      .skip(skip)
      .limit(limit)
      .populate('po')
      .populate('grns')
      .populate('invoices');

    const total = await MatchResult.countDocuments();

    return { results, total };
  }
}

export const matchService = new MatchService();
