export function getPrompts(documentType: 'po' | 'grn' | 'invoice', rawText: string): string {
  const baseInstructions = `
Extract structured data from the following document text.
The document text may have irregular spacing from PDF extraction. Parse carefully and extract all values even if formatting looks broken.
Return ONLY valid JSON matching the exact schema below - no markdown, no backticks, no extra fields, no additional text.
Use null for truly missing values - do not hallucinate or infer values not present in the document.
All dates must be in ISO format (YYYY-MM-DD).
All monetary values and quantities must be numbers (not strings).
The "items" array key must be exactly "items" - do not rename it.
`;

  switch (documentType) {
    case 'po':
      return `${baseInstructions}

Document Type: Purchase Order

Return JSON in this EXACT schema:
{
  "poNumber": "string or null",
  "poDate": "YYYY-MM-DD or null",
  "vendorName": "string or null",
  "vendorGSTIN": "string or null",
  "buyerGSTIN": "string or null",
  "paymentTerms": "string or null",
  "expectedDeliveryDate": "YYYY-MM-DD or null",
  "items": [
    {
      "itemCode": "string or null",
      "sku": "string or null",
      "description": "string or null",
      "hsn": "string or null",
      "quantity": number or null,
      "mrp": number or null,
      "unitPrice": number or null,
      "taxableValue": number or null,
      "cgstRate": number or null,
      "cgstAmount": number or null,
      "sgstRate": number or null,
      "sgstAmount": number or null,
      "totalAmount": number or null
    }
  ],
  "totalQuantity": number or null,
  "totalTaxableValue": number or null,
  "totalGST": number or null,
  "grandTotal": number or null
}

Field extraction guide:
- poNumber: purchase order number (e.g. CI4PO05788)
- poDate: date of the purchase order
- vendorName: vendor/supplier name
- vendorGSTIN: vendor's GSTIN
- buyerGSTIN: buyer's GSTIN
- items[].itemCode: SKU/item code from leftmost column (may be null if not present in document)
- items[].sku: same as itemCode (may be null if itemCode is not present)
- items[].description: item description (required - used as fallback if itemCode is missing)
- items[].quantity: quantity ordered
- items[].unitPrice: price per unit
- items[].taxableValue: quantity × unitPrice
- totalGST: sum of all CGST + SGST amounts
- grandTotal: total including all taxes

Document text:
${rawText}`;

    case 'grn':
      return `${baseInstructions}

Document Type: Goods Receipt Note (GRN)

Return JSON in this EXACT schema:
{
  "grnNumber": "string or null",
  "poNumber": "string or null",
  "grnDate": "YYYY-MM-DD or null",
  "invoiceNumber": "string or null",
  "items": [
    {
      "itemCode": "string or null",
      "sku": "string or null",
      "description": "string or null",
      "expectedQuantity": number or null,
      "receivedQuantity": number or null,
      "unitPrice": number or null,
      "taxableValue": number or null,
      "totalAmount": number or null
    }
  ],
  "totalReceivedQty": number or null,
  "grandTotal": number or null
}

Field extraction guide:
- grnNumber: GRN/receipt note number
- poNumber: linked purchase order number
- grnDate: date of goods receipt
- invoiceNumber: invoice number if referenced
- items[].itemCode: SKU/item code column (may be null if not present in document)
- items[].sku: same as itemCode (may be null if itemCode is not present)
- items[].description: item description (required - used as fallback if itemCode is missing)
- items[].expectedQuantity: Exp Qty column
- items[].receivedQuantity: Recv Qty / actually received column
- totalReceivedQty: sum of all receivedQuantity values

Document text:
${rawText}`;

    case 'invoice':
      return `${baseInstructions}

Document Type: Invoice

Return JSON in this EXACT schema:
{
  "invoiceNumber": "string or null",
  "poNumber": "string or null",
  "invoiceDate": "YYYY-MM-DD or null",
  "vendorName": "string or null",
  "vendorGSTIN": "string or null",
  "items": [
    {
      "itemCode": "string or null",
      "sku": "string or null",
      "description": "string or null",
      "quantity": number or null,
      "unitPrice": number or null,
      "taxableValue": number or null,
      "cgstAmount": number or null,
      "sgstAmount": number or null,
      "totalAmount": number or null
    }
  ],
  "totalQuantity": number or null,
  "totalTaxableValue": number or null,
  "totalGST": number or null,
  "grandTotal": number or null
}

Field extraction guide:
- invoiceNumber: invoice number
- poNumber: customer order number / purchase order number referenced on the invoice
- invoiceDate: date of the invoice
- vendorName: seller/vendor name
- vendorGSTIN: seller's GSTIN
- items[].itemCode: Extract the NUMERIC SKU code for this item. In this invoice format, look for a numeric code associated with each line item. The internal item codes starting with 'FG-' should be ignored. Extract only the numeric vendor SKU (e.g. 11423, 11797, 18003). If you see both an internal code (FG-P-F-xxxx) and a numeric SKU, use the numeric SKU only. If no numeric SKU exists, use null.
- items[].sku: same as itemCode
- items[].description: item description (required - used as fallback if itemCode is missing)
- items[].quantity: billed quantity
- items[].unitPrice: price per unit
- items[].taxableValue: taxable value for this line
- totalGST: sum of all CGST + SGST amounts
- grandTotal: total including all taxes

Document text:
${rawText}`;

    default:
      throw new Error(`Unknown document type: ${documentType}`);
  }
}