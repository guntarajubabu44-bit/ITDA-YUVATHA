import { Router } from 'express';
import { Itda } from '../models/Itda.model.js';
import { Opportunity } from '../models/Opportunity.model.js';
import { User } from '../models/User.model.js';
import { sendResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const [registeredYouth, activeTrainings, itdasCovered] = await Promise.all([
      User.countDocuments({ role: 'youth', isActive: true }),
      Opportunity.countDocuments({
        status: 'published',
        type: { $in: ['training', 'coaching', 'skill_course'] },
        lastDate: { $gte: now },
      }),
      Itda.countDocuments({ isActive: true }),
    ]);

    return sendResponse(res, {
      message: 'Public portal statistics fetched successfully',
      data: { registeredYouth, activeTrainings, itdasCovered },
    });
  })
);

export default router;
