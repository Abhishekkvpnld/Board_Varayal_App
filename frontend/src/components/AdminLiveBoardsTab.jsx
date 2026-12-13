import React, { useState, useEffect } from 'react';
import { Check, X, Lock, RefreshCw, Users, Grid3X3 } from 'lucide-react';
import api from '../api/client';
import { useSocket } from '../context/SocketContext';

export default function AdminLiveBoardsTab({ games = [] }) {
  const [selectedGameId, setSelectedGameId] = useState(games[0]?._id || '');
  const [allocations, setAllocations] = useState([]);
  const [loading, setLoading] = useState(false);
  const { socket, joinGame, leaveGame } = useSocket();

  const selectedGame = games.find((g) => g._id === selectedGameId) || games[0];
  const drawnNumbers = selectedGame?.drawnNumbers || [];

  const fetchAllocations = async (gameId) => {
    if (!gameId) return;
    try {
      setLoading(true);
      const res = await api.get(`/boards/admin/allocations/${gameId}`);
      setAllocations(res.allocations || []);
    } catch (err) {
      console.error('Failed to load allocations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!selectedGameId && games.length > 0) {
      setSelectedGameId(games[0]._id);
    }
  }, [games, selectedGameId]);

  useEffect(() => {
    if (selectedGameId) {
      fetchAllocations(selectedGameId);
      joinGame(selectedGameId);
      return () => leaveGame(selectedGameId);
    }
  }, [selectedGameId]);

  useEffect(() => {
    if (!socket) return;
    const handleUpdate = () => {
      if (selectedGameId) fetchAllocations(selectedGameId);
    };
    socket.on('NUMBER_DRAWN', handleUpdate);
    socket.on('BOARD_TAKEN', handleUpdate);
    return () => {
      socket.off('NUMBER_DRAWN', handleUpdate);
      socket.off('BOARD_TAKEN', handleUpdate);
    };
  }, [socket, selectedGameId]);

  const handleApprove = async (id) => {
    await api.post(`/boards/admin/allocations/${id}/approve`);
    fetchAllocations(selectedGameId);
  };

  const handleReject = async (id) => {
    await api.post(`/boards/admin/allocations/${id}/reject`);
    fetchAllocations(selectedGameId);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-dark-850 border border-dark-700/80 rounded-2xl p-4">
        <div className="flex items-center gap-3">
          <Grid3X3 className="w-5 h-5 text-brand-400" />
          <div>
            <h3 className="text-sm font-bold text-white">Live Player Boards & Approvals</h3>
            <p className="text-xs text-slate-400">Approve user-selected boards and monitor every spin live</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={selectedGameId}
            onChange={(e) => setSelectedGameId(e.target.value)}
            className="bg-dark-900 border border-dark-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-500"
          >
            {games.map((g) => (
              <option key={g._id} value={g._id}>
                {g.title} ({g.gameCode}) - {g.status}
              </option>
            ))}
          </select>
          <button
            onClick={() => fetchAllocations(selectedGameId)}
            className="p-2 rounded-xl bg-dark-900 border border-dark-700 text-slate-300 hover:text-white"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {allocations.length === 0 ? (
        <div className="text-center py-12 bg-dark-850 border border-dark-700/80 rounded-2xl text-xs text-slate-400">
          No boards selected for this game yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {allocations.map((alloc) => {
            const isPending = alloc.approvalStatus === 'pending';
            const isApproved = alloc.approvalStatus === 'approved';
            const markedSet = new Set([...(alloc.markedNumbers || []), ...drawnNumbers]);

            return (
              <div
                key={alloc._id}
                className={`bg-dark-850 border rounded-2xl p-4 space-y-3 ${
                  alloc.isWinnerLocked
                    ? 'border-amber-500/60 bg-amber-950/10'
                    : isPending
                    ? 'border-amber-500/40'
                    : 'border-dark-700/80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">Board #{alloc.boardNumber}</span>
                      {alloc.isWinnerLocked && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400">
                          <Lock className="w-2.5 h-2.5" /> WINNER LOCKED
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-300 mt-0.5 flex items-center gap-1">
                      <Users className="w-3 h-3 text-slate-400" /> {alloc.userName} ({alloc.userPhone})
                    </p>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      isApproved
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-amber-500/15 text-amber-400'
                    }`}
                  >
                    {alloc.approvalStatus}
                  </span>
                </div>

                {/* Live 4x4 Grid */}
                <div className="grid grid-cols-4 gap-1.5 bg-dark-900/80 p-2 rounded-xl border border-dark-800">
                  {(alloc.grid || []).flat().map((num, idx) => {
                    const hit = markedSet.has(num);
                    return (
                      <div
                        key={idx}
                        className={`h-8 flex items-center justify-center rounded-lg text-xs font-bold transition-all ${
                          hit
                            ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/30'
                            : 'bg-dark-800 text-slate-300'
                        }`}
                      >
                        {num}
                      </div>
                    );
                  })}
                </div>

                {isPending && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => handleApprove(alloc._id)}
                      className="flex-1 flex items-center justify-center gap-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      onClick={() => handleReject(alloc._id)}
                      className="flex-1 flex items-center justify-center gap-1 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 text-xs font-bold border border-rose-500/30"
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
