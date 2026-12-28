import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, Lock, ArrowLeft } from 'lucide-react';
import { apiRequest, setAuthSession } from '../lib/api';

const DEMO_USERS = [
  { username: 'inspector.arjun', pass: 'Vigil@2026', label: 'Insp. Arjun (Investigator)' },
  { username: 'dsp.kavitha', pass: 'Vigil@2026', label: 'DSP Kavitha (Supervisor)' },
  { username: 'admin.cyber', pass: 'Admin@2026', label: 'SP Vikramaditya (Admin)' },
];

export const PoliceLogin: React.FC = () => {
  const navigate = useNavigate();
  const [username, setUsername] = useState('inspector.arjun');
  const [password, setPassword] = useState('Vigil@2026');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest('/api/auth/login', { method: 'POST', body: { username, password } });
      setAuthSession(res.token, res.user);
      navigate('/police');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-navy-900 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 p-7">
        <button onClick={() => navigate('/')} className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-navy-900 mb-5">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Portal Selection
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-navy-900 text-teal-400 flex items-center justify-center">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-navy-900">VIGIL Police Intelligence</h1>
            <p className="text-xs text-slate-500">Authorized Cybercrime Officer Sign-In (RBAC)</p>
          </div>
        </div>

        {error && <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Officer Username</label>
            <input className="vigil-input" value={username} onChange={(e) => setUsername(e.target.value)} required />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
            <input type="password" className="vigil-input" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <button type="submit" disabled={loading} className="vigil-btn-primary w-full py-2.5">
            <Lock className="w-4 h-4" /> {loading ? 'Verifying Credentials...' : 'Sign In to Command Centre'}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-slate-200">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
            Quick-Fill Hackathon Demo Accounts
          </div>
          <div className="space-y-1.5">
            {DEMO_USERS.map((u) => (
              <button
                key={u.username}
                type="button"
                onClick={() => { setUsername(u.username); setPassword(u.pass); }}
                className="w-full text-left px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200 text-xs flex items-center justify-between"
              >
                <span className="font-medium text-navy-900">{u.label}</span>
                <span className="font-mono text-[11px] text-slate-500">{u.username}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
