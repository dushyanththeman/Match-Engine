import { Request, Response } from 'express';
import { matchService } from '../services/matchService';
import { AppError } from '../middleware/errorHandler';

export const getMatchByPoNumber = async (req: Request, res: Response): Promise<void> => {
  const { poNumber } = req.params;

  try {
    let matchResult = await matchService.getMatchResult(poNumber);

    // If match doesn't exist, try to run it
    if (!matchResult) {
      matchResult = await matchService.runMatch(poNumber);
    }

    if (!matchResult) {
      throw new AppError('Match result not found', 404);
    }

    res.json(matchResult);
  } catch (error) {
    throw error;
  }
};

export const listMatches = async (req: Request, res: Response): Promise<void> => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;

  const { results, total } = await matchService.listMatchResults(page, limit);

  res.json({
    results,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
};
