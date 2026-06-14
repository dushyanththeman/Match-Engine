import { Router } from 'express';
import { getMatchByPoNumber, listMatches } from '../controllers/matchController';
import { errorHandler } from '../middleware/errorHandler';

const router = Router();

/**
 * @swagger
 * /api/match/{poNumber}:
 *   get:
 *     summary: Get match result for a specific PO number
 *     tags: [Matching]
 *     parameters:
 *       - in: path
 *         name: poNumber
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Match result retrieved successfully
 *       404:
 *         description: Match result not found
 */
router.get('/:poNumber', getMatchByPoNumber);

/**
 * @swagger
 * /api/match:
 *   get:
 *     summary: List all match results with pagination
 *     tags: [Matching]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: Match results retrieved successfully
 */
router.get('/', listMatches);

router.use(errorHandler);

export default router;
