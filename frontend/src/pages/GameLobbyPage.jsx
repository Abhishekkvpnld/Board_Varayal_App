import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Play, Calendar, Radio, ArrowLeft } from 'lucide-react';
import { useGameLobby } from '../hooks/useApi';

export default function GameLobbyPage() {
  const [searchParams] = useSearchParams();
  const adminCode = searchParams.get('code') || sessionStorage.getItem('varayal_admin_code') || '';
  const { data, isLoading } = useGameLobby(adminCode);

  const liveGames = data?.liveGames || [];
  const upcomingGames = data?.upcomingGames || [];
  const availableGames = [...liveGames, ...upcomingGames];

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Live Events</h1>
          {adminCode && (
            <p className="text-xs text-slate-400 mt-0.5">Admin Code: <span className="text-brand-400 font-bold">{adminCode}</span></p>
          )}
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-dark-850 border border-dark-700 text-xs text-slate-300 hover:text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Change Code
        </Link>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-xs text-slate-400">Loading games...</div>
      ) : availableGames.length === 0 ? (
        <div className="text-center py-12 bg-dark-850 border border-dark-700/80 rounded-2xl text-sm text-slate-400">
          No live or available games found for this Admin Code.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {availableGames.map((game) => {
            const isLive = game.status === 'active' || game.status === 'paused';
            return (
              <div
                key={game._id}
                className="bg-dark-850 border border-dark-700/80 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-slate-400">{game.gameCode}</span>
                    {isLive ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        <Radio className="w-3 h-3 animate-pulse" /> {game.status === 'paused' ? 'PAUSED' : 'LIVE'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                        <Calendar className="w-3 h-3" /> UPCOMING
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-bold text-white">{game.title}</h2>
                  <div className="flex items-center gap-4 text-xs text-slate-400">
                    <span>Board Price: <strong className="text-white">₹{game.ticketPrice}</strong></span>
                    <span>Prizes: <strong className="text-white">{game.totalPrizes || 1}</strong></span>
                  </div>
                </div>

                <Link
                  to={`/game/${game._id}`}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-brand-500 hover:bg-brand-600 text-white rounded-xl font-bold text-sm transition-all"
                >
                  <Play className="w-4 h-4" /> {isLive ? 'Join Live Spin' : 'Select Board'}
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
