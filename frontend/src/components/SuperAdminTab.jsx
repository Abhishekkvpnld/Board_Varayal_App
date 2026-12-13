import React, { useState, useEffect } from 'react';
import { ShieldPlus, KeyRound, UserCheck } from 'lucide-react';
import api from '../api/client';

export default function SuperAdminTab() {
  const [admins, setAdmins] = useState([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchAdmins = async () => {
    try {
      const res = await api.get('/admin/admins');
      setAdmins(res.admins || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchAdmins();
  }, []);

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      setMsg('');
      setErr('');
      const res = await api.post('/admin/create-admin', { name, phone });
      setMsg(res.message || 'Admin created!');
      setName('');
      setPhone('');
      fetchAdmins();
    } catch (error) {
      setErr(error.message || 'Failed to create admin');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="bg-dark-850 border border-dark-700/80 rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-white font-bold text-sm">
          <ShieldPlus className="w-4 h-4 text-brand-400" /> Create New Admin
        </div>
        {msg && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 text-xs font-semibold break-all">
            {msg}
          </div>
        )}
        {err && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-400 text-xs font-semibold">
            {err}
          </div>
        )}
        <form onSubmit={handleCreateAdmin} className="space-y-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Admin Name (optional)"
            className="w-full bg-dark-900 border border-dark-700 rounded-xl px-3 py-2.5 text-xs text-white"
          />
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="10-digit Phone Number"
            className="w-full bg-dark-900 border border-dark-700 rounded-xl px-3 py-2.5 text-xs text-white"
            required
          />
          <p className="text-[11px] text-slate-400">Password will be generated automatically.</p>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-xs font-bold"
          >
            {loading ? 'Creating...' : 'Create Admin & Generate Password'}
          </button>
        </form>
      </div>

      <div className="lg:col-span-2 bg-dark-850 border border-dark-700/80 rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-white font-bold text-sm">
          <UserCheck className="w-4 h-4 text-emerald-400" /> Registered Admins & Codes
        </div>
        <div className="space-y-2">
          {admins.map((a) => (
            <div key={a._id} className="flex items-center justify-between p-3 bg-dark-900/80 border border-dark-800 rounded-xl text-xs">
              <div>
                <p className="font-bold text-white">{a.name}</p>
                <p className="text-slate-400">{a.phone}</p>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-brand-500/15 border border-brand-500/30 text-brand-400 font-mono font-bold">
                <KeyRound className="w-3.5 h-3.5" /> {a.adminCode || 'N/A'}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
