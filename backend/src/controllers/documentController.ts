import { Request, Response } from 'express';
import { PurchaseOrder } from '../models/PurchaseOrder';
import { GRN } from '../models/GRN';
import { Invoice } from '../models/Invoice';
import { parseService } from '../services/parseService';
import { matchService } from '../services/matchService';
import { extractTextFromFile, cleanupFile } from '../utils/pdfExtractor';
import { AppError } from '../middleware/errorHandler';
import { v4 as uuidv4 } from 'uuid';

// Helper function to generate fallback itemCode from description
function generateFallbackItemCode(description: string): string {
  if (!description) return `fallback_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  return description
    .toLowerCase()
    .substring(0, 20)
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
}

// Helper function to ensure items have itemCode (generate from description if missing)
function ensureItemCodes(items: any[]): any[] {
  if (!items || !Array.isArray(items)) return items;
  
  return items.map(item => {
    if (!item.itemCode && item.description) {
      item.itemCode = generateFallbackItemCode(item.description);
    }
    if (!item.sku && item.itemCode) {
      item.sku = item.itemCode;
    }
    return item;
  });
}

export const uploadDocument = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.file) {
      throw new AppError('No file uploaded', 400);
    }

    const { documentType } = req.body;
    if (!documentType || !['po', 'grn', 'invoice'].includes(documentType)) {
      throw new AppError('Invalid document type. Must be po, grn, or invoice', 400);
    }

    // Extract text from file
    const rawText = await extractTextFromFile(req.file.path);

    // Parse using AI
    const parsedData = await parseService.extractData(rawText, documentType as 'po' | 'grn' | 'invoice');

    // Ensure items have itemCode (generate fallback from description if missing)
    if (parsedData.items && Array.isArray(parsedData.items)) {
      parsedData.items = ensureItemCodes(parsedData.items);
    }

    // Validate parsed data - check if it's essentially null/empty
    const isValid = parseService.validateParsedData(parsedData, documentType as 'po' | 'grn' | 'invoice');
    
    // Additional check: if items array is empty AND all critical fields are null, return helpful error
    const isEmptyResult = 
      (!parsedData.items || parsedData.items.length === 0) &&
      !parsedData.poNumber &&
      !parsedData.grnNumber &&
      !parsedData.invoiceNumber;

    if (!isValid || isEmptyResult) {
      cleanupFile(req.file.path);
      const errorMessage = isEmptyResult 
        ? 'PDF could not be parsed - the document may be image-based, scanned, or in an unsupported format. Please ensure the PDF contains extractable text and try again.'
        : 'Invalid data structure returned from AI - the document format may not be supported.';
      throw new AppError(errorMessage, 422);
    }

    // Generate document ID
    const documentId = uuidv4();

    // Save to appropriate collection (replace if exists)
    let savedDocument;
    let poNumber: string | undefined;

    switch (documentType) {
      case 'po':
        poNumber = parsedData.poNumber;
        // Check if PO with same poNumber exists and replace it
        const existingPO = await PurchaseOrder.findOne({ poNumber: parsedData.poNumber });
        if (existingPO) {
          console.log(`[DocumentController] Replacing existing PO: ${parsedData.poNumber}`);
          savedDocument = await PurchaseOrder.findOneAndUpdate(
            { poNumber: parsedData.poNumber },
            {
              ...parsedData,
              poDate: parsedData.poDate ? new Date(parsedData.poDate) : new Date(),
              expectedDeliveryDate: parsedData.expectedDeliveryDate ? new Date(parsedData.expectedDeliveryDate) : null,
              rawText,
              documentId,
            },
            { new: true, upsert: false }
          );
        } else {
          savedDocument = await PurchaseOrder.create({
            ...parsedData,
            poDate: parsedData.poDate ? new Date(parsedData.poDate) : new Date(),
            expectedDeliveryDate: parsedData.expectedDeliveryDate ? new Date(parsedData.expectedDeliveryDate) : null,
            rawText,
            documentId,
          });
        }
        break;

      case 'grn':
        poNumber = parsedData.poNumber;
        // Check if GRN with same grnNumber exists and replace it
        const existingGRN = await GRN.findOne({ grnNumber: parsedData.grnNumber });
        if (existingGRN) {
          console.log(`[DocumentController] Replacing existing GRN: ${parsedData.grnNumber}`);
          savedDocument = await GRN.findOneAndUpdate(
            { grnNumber: parsedData.grnNumber },
            {
              ...parsedData,
              grnDate: parsedData.grnDate ? new Date(parsedData.grnDate) : new Date(),
              rawText,
              documentId,
            },
            { new: true, upsert: false }
          );
        } else {
          savedDocument = await GRN.create({
            ...parsedData,
            grnDate: parsedData.grnDate ? new Date(parsedData.grnDate) : new Date(),
            rawText,
            documentId,
          });
        }
        break;

      case 'invoice':
        poNumber = parsedData.poNumber;
        // Check if Invoice with same invoiceNumber exists and replace it
        const existingInvoice = await Invoice.findOne({ invoiceNumber: parsedData.invoiceNumber });
        if (existingInvoice) {
          console.log(`[DocumentController] Replacing existing Invoice: ${parsedData.invoiceNumber}`);
          savedDocument = await Invoice.findOneAndUpdate(
            { invoiceNumber: parsedData.invoiceNumber },
            {
              ...parsedData,
              invoiceDate: parsedData.invoiceDate ? new Date(parsedData.invoiceDate) : new Date(),
              rawText,
              documentId,
            },
            { new: true, upsert: false }
          );
        } else {
          savedDocument = await Invoice.create({
            ...parsedData,
            invoiceDate: parsedData.invoiceDate ? new Date(parsedData.invoiceDate) : new Date(),
            rawText,
            documentId,
          });
        }
        break;

      default:
        cleanupFile(req.file.path);
        throw new AppError('Invalid document type', 400);
    }

    // Clean up temp file
    cleanupFile(req.file.path);

    // Trigger matching if we have a poNumber
    let matchTriggered = false;
    if (poNumber) {
      try {
        await matchService.runMatch(poNumber);
        matchTriggered = true;
      } catch (matchError) {
        console.error('Match trigger error:', matchError);
        // Don't fail the upload if matching fails
      }
    }

    res.status(201).json({
      documentId,
      documentType,
      parsedData: savedDocument,
      matchTriggered,
    });
  } catch (error) {
    // Clean up file on error
    if (req.file) {
      cleanupFile(req.file.path);
    }
    throw error;
  }
};

export const getDocumentById = async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;

  // Try to find in all collections
  let document = await PurchaseOrder.findById(id);
  if (!document) {
    document = await GRN.findById(id);
  }
  if (!document) {
    document = await Invoice.findById(id);
  }

  if (!document) {
    throw new AppError('Document not found', 404);
  }

  res.json(document);
};

export const listDocuments = async (req: Request, res: Response): Promise<void> => {
  const { type, poNumber } = req.query;

  let documents: any[] = [];

  switch (type) {
    case 'po':
      documents = await PurchaseOrder.find(poNumber ? { poNumber } : {});
      break;
    case 'grn':
      documents = await GRN.find(poNumber ? { poNumber } : {});
      break;
    case 'invoice':
      documents = await Invoice.find(poNumber ? { poNumber } : {});
      break;
    default:
      // Get all documents
      const pos = await PurchaseOrder.find(poNumber ? { poNumber } : {}).lean();
      const grns = await GRN.find(poNumber ? { poNumber } : {}).lean();
      const invoices = await Invoice.find(poNumber ? { poNumber } : {}).lean();
      
      documents = [
        ...pos.map(doc => ({ ...doc, documentType: 'po' })),
        ...grns.map(doc => ({ ...doc, documentType: 'grn' })),
        ...invoices.map(doc => ({ ...doc, documentType: 'invoice' })),
      ];
  }

  res.json(documents);
};

export const deleteDocument = async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;

  // Try to find and delete in all collections
  let document = await PurchaseOrder.findByIdAndDelete(id);
  let poNumber: string | undefined;

  if (!document) {
    document = await GRN.findByIdAndDelete(id);
    if (document) {
      poNumber = document.poNumber;
    }
  }
  if (!document) {
    document = await Invoice.findByIdAndDelete(id);
    if (document) {
      poNumber = document.poNumber;
    }
  }

  if (!document) {
    throw new AppError('Document not found', 404);
  }

  // Re-trigger matching for the poNumber
  if (poNumber) {
    try {
      await matchService.runMatch(poNumber);
    } catch (matchError) {
      console.error('Match re-trigger error:', matchError);
    }
  }

  res.json({ message: 'Document deleted successfully' });
};
