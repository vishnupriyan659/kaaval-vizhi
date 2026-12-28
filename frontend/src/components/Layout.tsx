import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Shield,
  LayoutDashboard,
  FileSearch,
  ListOrdered,
  Radar,
  Globe,
  Landmark,
  Coins,
  Network,
  Flame,
  Archive,
  History,
  Bot,
  CheckSquare,
  FileText,
  Settings,
  LogOut,
  Bell,
  Users,
  Menu,
  X,
} from 'lucide-react';
import { clearAuthSession, getSocket, getStoredUser } from '../lib/api';

const NAV_ITEMS = [
  { to: '/police', label: 'Command Centre', icon: LayoutDashboard, end: true },
  { to: '/police/complaints', label: 'Complaint Intel & NCRP', icon: FileSearch },
  { to: '/police/queue', label: 'Priority Queue', icon: ListOrdered },
  { to: '/police/investigate', label: 'One-Click Trace', icon: Radar },
  { to: '/police/patrol', label: 'Live Cyber Patrol', icon: Globe },
  { to: '/police/financial', label: 'UPI & Banking Intel', icon: Landmark },
  { to: '/police/exploitx', label: 'EXPLOITX Crypto', icon: Coins },
  { to: '/police/graph', label: 'Fraud Network Graph', icon: Network },
  { to: '/police/campaigns', label: 'Campaigns & Stress Test', icon: Flame },
  { to: '/police/vault', label: 'Evidence Vault', icon: Archive },
  { to: '/police/replay', label: 'Time Machine & Memory', icon: History },
  { to: '/police/verification', label: 'Officer Verification', icon: CheckSquare },
  { to: '/police/reports', label: 'Reports & Sec 79(3)(b)', icon: FileText },
  { to: '/police/assistant', label: 'AI Assistant', icon: Bot },
  { to: '/police/admin', label: 'System & Evaluation', icon: Settings },
];

export const PoliceLayout: React.FC = () => {
  const navigate = useNavigate();
  const user = getStoredUser();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [liveToast, setLiveToast] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      navigate('/police/login');
      return;
    }
    const socket = getSocket();
    const onNewComplaint = (d: any) => {
      setLiveToast(`New Citizen Complaint ${d.complaintId} (${d.district}) — ${d.priorityTier} Priority`);
      setTimeout(() => setLiveToast(null), 7000);
    };
    const onPatrolChange = (d: any) => {
      setLiveToast(`PATROL CHANGE ALERT: ${d.url} rotated UPI to ${d.newUpi}`);
      setTimeout(() => setLiveToast(null), 9000);
    };
    socket.on('complaint:new', onNewComplaint);
    socket.on('patrol:change_detected', onPatrolChange);
    return () => {
      socket.off('complaint:new', onNewComplaint);
      socket.off('patrol:change_detected', onPatrolChange);
    };
  }, [navigate, user]);

  const handleLogout = () => {
    clearAuthSession();
    navigate('/police/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-navy-900 text-slate-200 flex flex-col border-r border-navy-800 transform transition-transform lg:translate-x-0 lg:static ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-4 border-b border-navy-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-teal-600/20 border border-teal-500/40 flex items-center justify-center text-teal-400">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-wide text-white">VIGIL</div>
              <div className="text-[11px] text-slate-400">TN Police Cyber Intel</div>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition ${
                  isActive
                    ? 'bg-teal-700 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-navy-800 space-y-2">
          <button
            onClick={() => navigate('/citizen')}
            className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg bg-navy-800 hover:bg-navy-700 text-xs text-teal-300 border border-navy-700"
          >
            <Users className="w-3.5 h-3.5" /> Switch to Citizen Portal
          </button>
          <div className="flex items-center justify-between px-2 pt-1">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{user?.fullName || 'Officer'}</div>
              <div className="text-[11px] text-slate-400 truncate uppercase">{user?.role} · {user?.badgeNo}</div>
            </div>
            <button onClick={handleLogout} title="Sign Out" className="p-1.5 text-slate-400 hover:text-red-400">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 lg:px-6 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-1.5 rounded-lg border border-slate-200">
              <Menu className="w-5 h-5 text-slate-700" />
            </button>
            <div className="flex items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-medium">
                <span className="w-2 h-2 rounded-full bg-teal-600 animate-pulse" />
                PUBLIC DEMO ENVIRONMENT (SYNTHETIC DATA)
              </span>
              <span className="hidden md:inline text-slate-500">
                Human-in-the-Loop Enforced · No Autonomous Enforcement
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="hidden sm:inline font-mono text-[11px] bg-slate-100 px-2 py-1 rounded border border-slate-200">
              {user?.unit}
            </span>
          </div>
        </header>

        {liveToast && (
          <div className="mx-4 lg:mx-6 mt-3 px-4 py-2.5 rounded-lg bg-navy-900 text-white text-sm flex items-center justify-between shadow-md border-l-4 border-teal-500">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-teal-400 shrink-0" />
              <span>{liveToast}</span>
            </div>
            <button onClick={() => setLiveToast(null)} className="text-slate-400 hover:text-white text-xs ml-4">Dismiss</button>
          </div>
        )}

        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
