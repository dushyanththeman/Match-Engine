import swaggerJsdoc from 'swagger-jsdoc';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'MatchIQ API',
      version: '1.0.0',
      description: 'Three-Way Match Engine for Purchase Orders, Goods Receipt Notes, and Invoices',
      contact: {
        name: 'MatchIQ Support',
      },
    },
    servers: [
      {
        url: 'http://localhost:3001',
        description: 'Development server',
      },
    ],
    components: {
      schemas: {
        PurchaseOrder: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            poNumber: { type: 'string' },
            poDate: { type: 'string', format: 'date-time' },
            vendorName: { type: 'string' },
            vendorGSTIN: { type: 'string' },
            buyerGSTIN: { type: 'string' },
            paymentTerms: { type: 'string' },
            expectedDeliveryDate: { type: 'string', format: 'date-time' },
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  itemCode: { type: 'string' },
                  sku: { type: 'string' },
                  description: { type: 'string' },
                  hsn: { type: 'string' },
                  quantity: { type: 'number' },
                  mrp: { type: 'number' },
                  unitPrice: { type: 'number' },
                  taxableValue: { type: 'number' },
                  cgstRate: { type: 'number' },
                  cgstAmount: { type: 'number' },
                  sgstRate: { type: 'number' },
                  sgstAmount: { type: 'number' },
                  totalAmount: { type: 'number' },
                },
              },
            },
            totalQuantity: { type: 'number' },
            totalTaxableValue: { type: 'number' },
            totalGST: { type: 'number' },
            grandTotal: { type: 'number' },
            rawText: { type: 'string' },
            documentId: { type: 'string' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        GRN: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            grnNumber: { type: 'string' },
            poNumber: { type: 'string' },
            grnDate: { type: 'string', format: 'date-time' },
            invoiceNumber: { type: 'string' },
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  itemCode: { type: 'string' },
                  sku: { type: 'string' },
                  description: { type: 'string' },
                  expectedQuantity: { type: 'number' },
                  receivedQuantity: { type: 'number' },
                  unitPrice: { type: 'number' },
                  taxableValue: { type: 'number' },
                  totalAmount: { type: 'number' },
                },
              },
            },
            totalReceivedQty: { type: 'number' },
            grandTotal: { type: 'number' },
            rawText: { type: 'string' },
            documentId: { type: 'string' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        Invoice: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            invoiceNumber: { type: 'string' },
            poNumber: { type: 'string' },
            invoiceDate: { type: 'string', format: 'date-time' },
            vendorName: { type: 'string' },
            vendorGSTIN: { type: 'string' },
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  itemCode: { type: 'string' },
                  sku: { type: 'string' },
                  description: { type: 'string' },
                  quantity: { type: 'number' },
                  unitPrice: { type: 'number' },
                  taxableValue: { type: 'number' },
                  cgstAmount: { type: 'number' },
                  sgstAmount: { type: 'number' },
                  totalAmount: { type: 'number' },
                },
              },
            },
            totalQuantity: { type: 'number' },
            totalTaxableValue: { type: 'number' },
            totalGST: { type: 'number' },
            grandTotal: { type: 'number' },
            rawText: { type: 'string' },
            documentId: { type: 'string' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        MatchResult: {
          type: 'object',
          properties: {
            _id: { type: 'string' },
            poNumber: { type: 'string' },
            status: {
              type: 'string',
              enum: ['matched', 'partially_matched', 'mismatch', 'insufficient_documents'],
            },
            po: { type: 'string' },
            grns: { type: 'array', items: { type: 'string' } },
            invoices: { type: 'array', items: { type: 'string' } },
            itemMatches: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  itemCode: { type: 'string' },
                  sku: { type: 'string' },
                  description: { type: 'string' },
                  poQty: { type: 'number' },
                  totalGrnQty: { type: 'number' },
                  totalInvoiceQty: { type: 'number' },
                  status: { type: 'string', enum: ['matched', 'mismatch', 'partial'] },
                  discrepancies: { type: 'array', items: { type: 'string' } },
                },
              },
            },
            discrepancies: { type: 'array', items: { type: 'string' } },
            summary: {
              type: 'object',
              properties: {
                totalPOItems: { type: 'number' },
                matchedItems: { type: 'number' },
                mismatchedItems: { type: 'number' },
                missingInGRN: { type: 'number' },
                missingInInvoice: { type: 'number' },
              },
            },
            lastUpdated: { type: 'string', format: 'date-time' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
  },
  apis: ['./src/routes/*.ts'],
};

export const swaggerSpec = swaggerJsdoc(options);
