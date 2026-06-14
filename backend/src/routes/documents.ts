import { Router } from 'express';
import { uploadDocument, getDocumentById, listDocuments, deleteDocument } from '../controllers/documentController';
import { upload } from '../middleware/upload';
import { errorHandler } from '../middleware/errorHandler';

const router = Router();

/**
 * @swagger
 * /api/documents/upload:
 *   post:
 *     summary: Upload a document (PO, GRN, or Invoice)
 *     tags: [Documents]
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - file
 *               - documentType
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *               documentType:
 *                 type: string
 *                 enum: [po, grn, invoice]
 *     responses:
 *       201:
 *         description: Document uploaded and processed successfully
 *       400:
 *         description: Invalid request
 *       422:
 *         description: Parsing failed
 */
router.post('/upload', upload.single('file'), uploadDocument);

/**
 * @swagger
 * /api/documents/{id}:
 *   get:
 *     summary: Get a document by ID
 *     tags: [Documents]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Document retrieved successfully
 *       404:
 *         description: Document not found
 */
router.get('/:id', getDocumentById);

/**
 * @swagger
 * /api/documents:
 *   get:
 *     summary: List documents with optional filters
 *     tags: [Documents]
 *     parameters:
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [po, grn, invoice]
 *       - in: query
 *         name: poNumber
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Documents retrieved successfully
 */
router.get('/', listDocuments);

/**
 * @swagger
 * /api/documents/{id}:
 *   delete:
 *     summary: Delete a document by ID
 *     tags: [Documents]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Document deleted successfully
 *       404:
 *         description: Document not found
 */
router.delete('/:id', deleteDocument);

router.use(errorHandler);

export default router;
