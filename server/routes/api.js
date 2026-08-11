import express from 'express';
import { getAllData, getPublicData, saveAllData, createFriendApplication } from '../database.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { friendApplyRateLimit } from '../middleware/rateLimit.js';
import {
  asyncHandler,
  validateFriendApplication,
  validateSitePayload,
} from '../utils/validate.js';

const router = express.Router();

router.get('/data', (req, res) => {
  if (req.session?.adminLoggedIn) {
    res.json(getAllData());
  } else {
    res.json(getPublicData());
  }
});

router.post('/data', requireAuth, asyncHandler(async (req, res) => {
  const data = validateSitePayload(req.body);
  saveAllData(data);
  res.json({ success: true });
}));

router.post('/friend-apply', friendApplyRateLimit, asyncHandler(async (req, res) => {
  const payload = validateFriendApplication(req.body);
  createFriendApplication(payload);
  res.json({ success: true });
}));

export default router;
