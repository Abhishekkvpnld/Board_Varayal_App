const Board = require('../models/Board');
const GameSession = require('../models/GameSession');
const GameBoardAllocation = require('../models/GameBoardAllocation');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { generate2000UniqueBoards } = require('../services/boardGeneratorService');
const { getPatternProgress } = require('../services/winnerDetectionService');
const { broadcastToGame, broadcastToAdmin } = require('../services/socketService');

/**
 * @route GET /api/boards/summary
 * Summary of the 2,000 master boards
 */
const getBoardStats = async (req, res) => {
  try {
    const totalCount = await Board.countDocuments();
    res.json({
      success: true,
      totalCount,
      targetCount: 2000,
      isGenerated: totalCount >= 2000
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @route POST /api/boards/generate
 * Admin action: Generate or re-generate 2,000 boards
 */
const triggerGenerateBoards = async (req, res) => {
  try {
    const { forceReset } = req.body;
    const result = await generate2000UniqueBoards(Boolean(forceReset));

    await AuditLog.create({
      action: 'GENERATE_BOARDS',
      category: 'BOARD_MGMT',
      actorId: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      details: { count: result.count, forceReset: Boolean(forceReset) }
    });

    res.json({
      success: true,
      message: `2,000 unique boards successfully prepared in database!`,
      ...result
    });
  } catch (error) {
    console.error('Board Generation Error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @route GET /api/boards/session/:gameSessionId
 * List boards for a game session with booked/available status
 */
const getSessionBoards = async (req, res) => {
  try {
    const { gameSessionId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 60, 200);
    const search = req.query.search ? parseInt(req.query.search) : null;
    const filter = req.query.filter || 'all'; // 'all', 'available', 'booked'

    // 1. Get all booked board numbers for this game session
    const allocations = await GameBoardAllocation.find({ gameSessionId }).select('boardNumber userId userName');
    const bookedBoardNumbers = new Set(allocations.map(a => a.boardNumber));
    const userAllocation = req.user ? allocations.find(a => a.userId.toString() === req.user._id.toString()) : null;

    let query = {};
    if (search && !isNaN(search)) {
      query.boardNumber = search;
    }

    if (filter === 'available') {
      const bookedArr = Array.from(bookedBoardNumbers);
      query.boardNumber = { ...(query.boardNumber ? query.boardNumber : {}), $nin: bookedArr };
    } else if (filter === 'booked') {
      const bookedArr = Array.from(bookedBoardNumbers);
      query.boardNumber = { ...(query.boardNumber ? query.boardNumber : {}), $in: bookedArr };
    }

    const totalBoards = await Board.countDocuments(query);
    const boards = await Board.find(query)
      .sort({ boardNumber: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    const result = boards.map(b => {
      const isBooked = bookedBoardNumbers.has(b.boardNumber);
      const isMyBoard = userAllocation && userAllocation.boardNumber === b.boardNumber;
      return {
        _id: b._id,
        boardNumber: b.boardNumber,
        grid: b.grid,
        numbers: b.numbers,
        isBooked,
        isMyBoard
      };
    });

    res.json({
      success: true,
      boards: result,
      pagination: {
        page,
        limit,
        total: totalBoards,
        totalPages: Math.ceil(totalBoards / limit)
      },
      stats: {
        totalBooked: bookedBoardNumbers.size,
        totalAvailable: 2000 - bookedBoardNumbers.size,
        hasUserBooked: Boolean(userAllocation),
        userBoardNumber: userAllocation ? userAllocation.boardNumber : null
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @route POST /api/boards/allocate
 * ATOMIC Board Allocation for a user in a game session
 */
const allocateBoard = async (req, res) => {
  try {
    const { gameSessionId, boardNumber, userName, userPhone } = req.body;

    if (!gameSessionId || !boardNumber) {
      return res.status(400).json({ success: false, message: 'Game session ID and board number are required' });
    }

    if (!userName || !userName.trim() || !userPhone || !userPhone.trim()) {
      return res.status(400).json({ success: false, message: 'Please enter your Name and Phone Number to lock a board' });
    }

    const cleanName = userName.trim();
    const cleanPhone = userPhone.trim().replace(/\D/g, '').slice(-10);
    if (cleanPhone.length < 10) {
      return res.status(400).json({ success: false, message: 'Please enter a valid 10-digit phone number' });
    }

    const num = parseInt(boardNumber);
    if (isNaN(num) || num < 1 || num > 2000) {
      return res.status(400).json({ success: false, message: 'Board number must be between 1 and 2000' });
    }

    // 1. Fetch game session
    const session = await GameSession.findById(gameSessionId);
    if (!session) {
      return res.status(404).json({ success: false, message: 'Game session not found' });
    }

    // Board selection is only allowed before game starts (scheduled status)
    if (session.status !== 'scheduled') {
      return res.status(400).json({
        success: false,
        message: 'Board selection is locked! Boards cannot be chosen once the game has started.'
      });
    }

    // 2. Retrieve master board template
    const masterBoard = await Board.findOne({ boardNumber: num });
    if (!masterBoard) {
      return res.status(404).json({ success: false, message: `Board #${num} not found in master catalog.` });
    }

    // 3. Compute marked numbers if game already started
    const markedNumbers = session.drawnNumbers ? session.drawnNumbers.filter(n => masterBoard.numbers.includes(n)) : [];

    // 4. ATOMIC INSERTION:
    // Compound unique index { gameSessionId: 1, boardNumber: 1 } in MongoDB guarantees no duplicate allocation
    let allocation;
    try {
      allocation = await GameBoardAllocation.create({
        gameSessionId: session._id,
        boardNumber: num,
        userId: req.user?._id || null,
        userName: cleanName,
        userPhone: cleanPhone,
        approvalStatus: 'pending',
        grid: masterBoard.grid,
        numbers: masterBoard.numbers,
        markedNumbers
      });
    } catch (dbErr) {
      if (dbErr.code === 11000) {
        return res.status(409).json({
          success: false,
          message: `Board #${num} is already locked by another player! Please choose a different board.`
        });
      }
      throw dbErr;
    }

    // Increment booked boards counter
    await GameSession.findByIdAndUpdate(session._id, {
      $inc: { totalBoardsBooked: 1 }
    });

    await AuditLog.create({
      action: 'BOARD_ALLOCATED',
      category: 'BOARD_MGMT',
      actorId: req.user?._id || null,
      actorName: cleanName,
      actorRole: 'user',
      targetId: session._id.toString(),
      details: { boardNumber: num, userPhone: cleanPhone, ticketPrice: session.ticketPrice }
    });

    // Notify room of updated booking count and board occupied
    broadcastToGame(session._id.toString(), 'BOARD_TAKEN', {
      boardNumber: num,
      totalBooked: session.totalBoardsBooked + 1
    });

    res.status(201).json({
      success: true,
      message: `Board #${num} successfully booked!`,
      allocation: {
        _id: allocation._id,
        boardNumber: allocation.boardNumber,
        grid: allocation.grid,
        numbers: allocation.numbers,
        markedNumbers: allocation.markedNumbers,
        allocatedAt: allocation.createdAt
      }
    });
  } catch (error) {
    console.error('Allocation Error:', error);
    res.status(500).json({ success: false, message: error.message || 'Error allocating board' });
  }
};

/**
 * @route GET /api/boards/my/:gameSessionId
 * Get player's active board allocation for a game session
 */
const getMySessionBoard = async (req, res) => {
  try {
    const { gameSessionId } = req.params;
    const userId = req.user._id;

    const allocation = await GameBoardAllocation.findOne({
      gameSessionId,
      userId
    });

    if (!allocation) {
      return res.json({ success: true, allocation: null });
    }

    // Calculate pattern progress
    const progress = getPatternProgress(allocation.grid, allocation.markedNumbers);

    res.json({
      success: true,
      allocation: {
        _id: allocation._id,
        boardNumber: allocation.boardNumber,
        grid: allocation.grid,
        numbers: allocation.numbers,
        markedNumbers: allocation.markedNumbers,
        wonRules: allocation.wonRules,
        progress
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @route GET /api/boards/my-history
 * Get player's allocated boards across games
 */
const getMyAllocationsHistory = async (req, res) => {
  try {
    const allocations = await GameBoardAllocation.find({ userId: req.user._id })
      .populate('gameSessionId', 'title gameCode status scheduledStartTime ticketPrice')
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({
      success: true,
      allocations
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const getAdminSessionAllocations = async (req, res) => {
  try {
    const { gameSessionId } = req.params;
    const allocations = await GameBoardAllocation.find({ gameSessionId })
      .sort({ createdAt: -1 });
    res.json({ success: true, allocations });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const approveBoardAllocation = async (req, res) => {
  try {
    const { allocationId } = req.params;
    const allocation = await GameBoardAllocation.findByIdAndUpdate(
      allocationId,
      { approvalStatus: 'approved' },
      { new: true }
    );
    if (!allocation) {
      return res.status(404).json({ success: false, message: 'Board allocation not found' });
    }
    res.json({ success: true, message: `Board #${allocation.boardNumber} approved`, allocation });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const rejectBoardAllocation = async (req, res) => {
  try {
    const { allocationId } = req.params;
    const allocation = await GameBoardAllocation.findByIdAndDelete(allocationId);
    if (!allocation) {
      return res.status(404).json({ success: false, message: 'Board allocation not found' });
    }
    await GameSession.findByIdAndUpdate(allocation.gameSessionId, {
      $inc: { totalBoardsBooked: -1 }
    });
    res.json({ success: true, message: `Board #${allocation.boardNumber} rejected and freed` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getBoardStats,
  triggerGenerateBoards,
  getSessionBoards,
  allocateBoard,
  getMySessionBoard,
  getMyAllocationsHistory,
  getAdminSessionAllocations,
  approveBoardAllocation,
  rejectBoardAllocation
};

