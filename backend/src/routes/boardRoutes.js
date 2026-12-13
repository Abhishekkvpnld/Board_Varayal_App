const express = require('express');
const router = express.Router();
const {
  getBoardStats,
  triggerGenerateBoards,
  getSessionBoards,
  allocateBoard,
  getMySessionBoard,
  getMyAllocationsHistory,
  getAdminSessionAllocations,
  approveBoardAllocation,
  rejectBoardAllocation
} = require('../controllers/boardController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

router.get('/summary', getBoardStats);
router.post('/generate', protect, adminOnly, triggerGenerateBoards);
router.get('/my-history', protect, getMyAllocationsHistory);
router.get('/session/:gameSessionId', getSessionBoards);
router.post('/allocate', allocateBoard);
router.get('/my/:gameSessionId', protect, getMySessionBoard);

// Admin board approval & live board monitoring routes
router.get('/admin/allocations/:gameSessionId', protect, adminOnly, getAdminSessionAllocations);
router.post('/admin/allocations/:allocationId/approve', protect, adminOnly, approveBoardAllocation);
router.post('/admin/allocations/:allocationId/reject', protect, adminOnly, rejectBoardAllocation);

module.exports = router;

