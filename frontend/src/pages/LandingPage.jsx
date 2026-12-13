import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, ArrowRight, Gamepad2 } from 'lucide-react';

export default function LandingPage() {
  const [adminCode, setAdminCode] = useState(() => sessionStorage.getItem('varayal_admin_code') || '');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleEnter = (e) => {
    e.preventDefault();
    const cleaned = adminCode.trim().toUpperCase();
    if (!cleaned) {
      setError('Please enter an Admin Code');
      return;
    }
    sessionStorage.setItem('varayal_admin_code', cleaned);
    navigate(`/lobby?code=${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-dark-850 border border-dark-700/80 rounded-3xl p-6 sm:p-8 shadow-2xl">
        <div className="text-center space-y-2 mb-6">
          <div className="inline-flex p-3 bg-brand-500/15 text-brand-400 rounded-2xl border border-brand-500/20">
            <Gamepad2 className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Board Varayal</h1>
          <p className="text-xs text-slate-400">Enter Admin Code to view live games</p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-950/50 border border-rose-800/50 text-rose-300 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleEnter} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300 block">Admin Code</label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={adminCode}
                onChange={(e) => {
                  setAdminCode(e.target.value.toUpperCase());
                  setError('');
                }}
                placeholder="e.g. ADM1234"
                className="w-full bg-dark-900 border border-dark-700 rounded-xl pl-10 pr-4 py-3 text-sm text-white uppercase tracking-wider focus:outline-none focus:border-brand-500"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 py-3.5 bg-brand-500 hover:bg-brand-600 text-white rounded-xl font-bold text-sm transition-all shadow-lg shadow-brand-500/20"
          >
            Enter Game <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
