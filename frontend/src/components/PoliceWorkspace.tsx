import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion';
import {
  Bell,
  ChevronDown,
  Compass,
  FileCheck2,
  FileSearch,
  GitBranch,
  History,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Radar,
  RotateCcw,
  Search,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { useVigil } from '../context/VigilContext';
import { PoliceSection } from '../types/vigil';
import { VigilWordmark } from './VigilWordmark';
import { CommandCentre } from './police/CommandCentre';
import { ComplaintIntelligence } from './police/ComplaintIntelligence';
import { CyberPatrol } from './police/CyberPatrol';
import { InvestigationWorkspace } from './police/InvestigationWorkspace';
import { FraudNetworkExplorer } from './police/FraudNetworkExplorer';
import { CampaignIntelligence } from './police/CampaignIntelligence';
import { EvidenceReports } from './police/EvidenceReports';
import { useDismissableLayer } from '../hooks/useDismissableLayer';

interface NavItem {
  id: PoliceSection;
  label: string;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PRIMARY_NAV: NavItem[] = [
  { id: 'command', label: 'Command Centre', icon: LayoutDashboard },
  { id: 'complaints', label: 'Complaints', icon: FileSearch },
  { id: 'investigations', label: 'Investigations', icon: Compass },
  { id: 'network', label: 'Fraud Network', icon: GitBranch },
];

const INTELLIGENCE_GROUP: NavItem[] = [
  {
    id: 'patrol',
    label: 'Cyber Patrol',
    description: 'Simulated domain monitoring, clone clusters & forensic diffs',
    icon: Radar,
  },
  {
    id: 'campaigns',
    label: 'Campaign Intelligence',
    description: 'Reincarnation waves & 3D Investigation Time Machine',
    icon: History,
  },
  {
    id: 'evidence',
    label: 'Evidence & Reports',
    description: 'Section 94 BNSS drafts & court-ready dossiers',
    icon: FileCheck2,
  },
];

const ALL_NAV_ITEMS: NavItem[] = [
  PRIMARY_NAV[0],
  PRIMARY_NAV[1],
  INTELLIGENCE_GROUP[0],
  PRIMARY_NAV[2],
  PRIMARY_NAV[3],
  INTELLIGENCE_GROUP[1],
  INTELLIGENCE_GROUP[2],
];

type FloatingPanel = 'intel' | 'search' | 'notifications' | 'profile' | 'mobile' | null;

export const PoliceWorkspace: React.FC = () => {
  const {
    policeSection,
    setPoliceSection,
    setView,
    policeUser,
    loginPolice,
    logoutPolice,
    backendHealth,
    socketConnected,
    isSyncingPoliceData,
    complaints,
    notifications,
    markAllNotificationsRead,
    openComplaintInWorkspace,
    resetDemoState,
    pushToast,
  } = useVigil();

  const [loginUsername, setLoginUsername] = useState('dsp.kavitha');
  const [loginPassword, setLoginPassword] = useState('Vigil@2026');
  const [loginError, setLoginError] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);

  const [openPanel, setOpenPanel] = useState<FloatingPanel>(null);
  const [globalQuery, setGlobalQuery] = useState('');
  const [scrolled, setScrolled] = useState(false);

  const intelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (openPanel === 'search') {
      const id = window.setTimeout(() => searchInputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
  }, [openPanel]);

  useDismissableLayer(openPanel === 'intel', () => setOpenPanel(null), [intelRef]);
  useDismissableLayer(openPanel === 'search', () => setOpenPanel(null), [searchRef]);
  useDismissableLayer(openPanel === 'notifications', () => setOpenPanel(null), [notifRef]);
  useDismissableLayer(openPanel === 'profile', () => setOpenPanel(null), [profileRef]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const isIntelActive = INTELLIGENCE_GROUP.some((item) => item.id === policeSection);
  const activeIntelItem = INTELLIGENCE_GROUP.find((item) => item.id === policeSection);

  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return complaints.slice(0, 4);
    return complaints
      .filter(
        (c) =>
          c.referenceId.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.district.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q) ||
          c.identifiers.upiIds.some((u) => u.toLowerCase().includes(q)) ||
          c.identifiers.walletAddresses.some((w) => w.toLowerCase().includes(q)) ||
          c.identifiers.urls.some((u) => u.toLowerCase().includes(q)) ||
          c.identifiers.bankAccounts.some((b) => b.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [complaints, globalQuery]);

  const togglePanel = (panel: FloatingPanel) => {
    setOpenPanel((prev) => (prev === panel ? null : panel));
  };

  const handleNavClick = (section: PoliceSection) => {
    setPoliceSection(section);
    setOpenPanel(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePoliceLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginBusy(true);
    try {
      await loginPolice(loginUsername.trim(), loginPassword);
    } catch (err: any) {
      setLoginError(err?.message || 'Authentication failed. Check officer credentials.');
    } finally {
      setLoginBusy(false);
    }
  };

  const officerInitials = useMemo(() => {
    const name = policeUser?.fullName || 'KV';
    const parts = name.replace(/[^a-zA-Z\s]/g, '').trim().split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  }, [policeUser]);

  if (!policeUser) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
        className="min-h-screen bg-[#F4F6F4] text-[#252E2A] flex flex-col"
      >
        <header className="bg-[#FAFBFA] border-b border-[#DCE2DE]">
          <div className="max-w-5xl mx-auto h-16 px-4 sm:px-7 flex items-center justify-between gap-4">
            <VigilWordmark size="sm" onClick={() => setView('landing')} />
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setView('citizen')}
                className="text-xs font-medium text-[#55625B] hover:text-[#174539] cursor-pointer"
              >
                Citizen Portal
              </button>
              <button
                type="button"
                onClick={() => setView('landing')}
                className="text-xs font-medium text-[#55625B] hover:text-[#174539] cursor-pointer"
              >
                Home
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-10">
          <div className="w-full max-w-md bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl p-7 shadow-[0_20px_48px_-20px_rgba(23,69,57,0.18)] space-y-6">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#326A54]">
                <Lock className="w-3.5 h-3.5" />
                Authorized Police Access (RBAC)
              </div>
              <h1 className="font-editorial text-3xl font-bold text-[#252E2A] mt-1.5">
                Officer Sign-In
              </h1>
              <p className="text-xs text-[#69756F] mt-1 leading-relaxed">
                Authenticate with your authorized Tamil Nadu Cyber Crime Wing credentials to access
                live MongoDB Atlas case intelligence, cyber patrol, and evidence vault.
              </p>
            </div>

            {backendHealth && (
              <div className="bg-[#EDF4EF] border border-[#C5D8CC] rounded-xl px-3.5 py-2.5 text-[11px] text-[#252E2A] flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#174539]" />
                  {backendHealth.mongodbConnected
                    ? `MongoDB Atlas (${backendHealth.mongodbDatabase || 'kaaval_vizhi'})`
                    : `Storage: ${backendHealth.storageMode}`}
                </span>
                <span className="font-data text-[#326A54]">
                  AI: {backendHealth.aiServiceStatus}
                </span>
              </div>
            )}

            <form onSubmit={handlePoliceLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="kv-officer-user"
                  className="block text-xs font-medium text-[#252E2A] mb-1.5"
                >
                  Officer Username
                </label>
                <input
                  id="kv-officer-user"
                  type="text"
                  required
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-data bg-white border border-[#DCE2DE] rounded-lg focus:border-[#174539]"
                  placeholder="dsp.kavitha"
                />
              </div>

              <div>
                <label
                  htmlFor="kv-officer-pass"
                  className="block text-xs font-medium text-[#252E2A] mb-1.5"
                >
                  Password
                </label>
                <input
                  id="kv-officer-pass"
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DCE2DE] rounded-lg focus:border-[#174539]"
                  placeholder="••••••••"
                />
              </div>

              {loginError && (
                <p className="text-xs text-[#B42318] font-medium" role="alert">
                  {loginError}
                </p>
              )}

              <button
                type="submit"
                disabled={loginBusy}
                className="w-full py-2.5 px-4 rounded-xl bg-[#174539] text-white text-sm font-medium hover:bg-[#11352C] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {loginBusy ? 'Authenticating…' : 'Enter Police Intelligence Workspace'}
              </button>
            </form>

            <div className="pt-4 border-t border-[#EDF1EE] space-y-2">
              <p className="text-[11px] font-medium text-[#69756F]">
                Demo Officer Accounts (Hackathon Prototype):
              </p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Supervisor', user: 'dsp.kavitha', pass: 'Vigil@2026' },
                  { label: 'Investigator', user: 'inspector.arjun', pass: 'Vigil@2026' },
                  { label: 'Admin', user: 'admin.cyber', pass: 'Admin@2026' },
                ].map((acc) => (
                  <button
                    key={acc.user}
                    type="button"
                    onClick={() => {
                      setLoginUsername(acc.user);
                      setLoginPassword(acc.pass);
                      setLoginError('');
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-[#DCE2DE] bg-white hover:border-[#174539] text-[11px] text-[#252E2A] transition-colors cursor-pointer"
                  >
                    <span className="font-semibold block">{acc.label}</span>
                    <span className="font-data text-[10px] text-[#69756F]">{acc.user}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </main>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="min-h-screen bg-[#F4F6F4] text-[#252E2A] flex flex-col"
    >
      {/* Sticky Horizontal Top Navigation Bar */}
      <header
        className={`sticky top-0 z-40 transition-all duration-200 border-b ${
          scrolled
            ? 'bg-[#FAFBFA]/92 backdrop-blur-md border-[#DCE2DE] shadow-[0_8px_28px_-20px_rgba(23,69,57,0.3)]'
            : 'bg-[#FAFBFA] border-[#DCE2DE]'
        }`}
      >
        <div className="max-w-[1600px] mx-auto h-16 px-4 sm:px-7 flex items-center justify-between gap-4">
          {/* Left: Kaaval Vizhi Wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <VigilWordmark size="sm" onClick={() => setView('landing')} />
          </div>

          {/* Centre: Primary Investigation Navigation + Grouped Intelligence Dropdown */}
          <nav
            className="hidden xl:flex items-center gap-1"
            aria-label="Police Intelligence Navigation"
          >
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const active = policeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`relative px-3.5 py-2 rounded-lg text-[13px] font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[#174539]'
                      : 'text-[#55625B] hover:text-[#174539] hover:bg-[#EDF4EF]/70'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="kv-police-top-nav"
                      transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                      className="absolute inset-0 rounded-lg bg-[#DDE9E1]/80 border border-[#C5D8CC]"
                    />
                  )}
                  <Icon
                    className={`w-3.5 h-3.5 relative z-10 shrink-0 ${
                      active ? 'text-[#174539]' : 'text-[#69756F]'
                    }`}
                  />
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}

            {/* Grouped Floating Dropdown: Intelligence Modules */}
            <div ref={intelRef} className="relative">
              <button
                type="button"
                onClick={() => togglePanel('intel')}
                aria-expanded={openPanel === 'intel'}
                className={`relative px-3.5 py-2 rounded-lg text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isIntelActive || openPanel === 'intel'
                    ? 'text-[#174539]'
                    : 'text-[#55625B] hover:text-[#174539] hover:bg-[#EDF4EF]/70'
                }`}
              >
                {isIntelActive && (
                  <motion.span
                    layoutId="kv-police-top-nav"
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                    className="absolute inset-0 rounded-lg bg-[#DDE9E1]/80 border border-[#C5D8CC]"
                  />
                )}
                <Radar
                  className={`w-3.5 h-3.5 relative z-10 shrink-0 ${
                    isIntelActive ? 'text-[#174539]' : 'text-[#69756F]'
                  }`}
                />
                <span className="relative z-10">
                  {activeIntelItem ? activeIntelItem.label : 'Intelligence'}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 relative z-10 transition-transform duration-200 ${
                    openPanel === 'intel' ? 'rotate-180 text-[#174539]' : 'text-[#69756F]'
                  }`}
                />
              </button>

              <AnimatePresence>
                {openPanel === 'intel' && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute left-0 top-full mt-2.5 w-80 bg-white border border-[#DCE2DE] rounded-xl shadow-[0_20px_44px_-16px_rgba(23,69,57,0.22)] p-2 z-50"
                  >
                    <p className="px-3 pt-1.5 pb-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#69756F]">
                      Specialised Intelligence Modules
                    </p>
                    <div className="space-y-1">
                      {INTELLIGENCE_GROUP.map((item) => {
                        const Icon = item.icon;
                        const active = policeSection === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleNavClick(item.id)}
                            className={`w-full text-left px-3 py-2.5 rounded-lg flex items-start gap-3 transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#EDF4EF] text-[#174539]'
                                : 'hover:bg-[#F4F6F4] text-[#252E2A]'
                            }`}
                          >
                            <span
                              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                active
                                  ? 'bg-[#174539] text-white'
                                  : 'bg-[#F4F6F4] text-[#326A54] border border-[#DCE2DE]'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold leading-tight">{item.label}</p>
                              <p className="text-[11px] text-[#69756F] mt-0.5 leading-snug">
                                {item.description}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </nav>

          {/* Right: Global Search, Notifications, Officer Profile & Mobile Menu */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Independent Floating Global Search */}
            <div ref={searchRef} className="relative">
              <button
                type="button"
                onClick={() => togglePanel('search')}
                aria-label="Global investigation search"
                aria-expanded={openPanel === 'search'}
                className={`h-9 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  openPanel === 'search'
                    ? 'bg-[#EDF4EF] border-[#174539] text-[#174539]'
                    : 'bg-[#F4F6F4] border-[#DCE2DE] text-[#55625B] hover:border-[#326A54] hover:text-[#174539]'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Search</span>
              </button>

              <AnimatePresence>
                {openPanel === 'search' && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="fixed sm:absolute left-4 right-4 sm:left-auto sm:right-0 top-[70px] sm:top-full sm:mt-2.5 sm:w-[400px] bg-white border border-[#DCE2DE] rounded-xl shadow-[0_24px_48px_-16px_rgba(23,69,57,0.24)] z-50 overflow-hidden"
                  >
                    <div className="p-3 border-b border-[#EDF1EE] flex items-center gap-2.5 bg-[#FAFBFA]">
                      <Search className="w-4 h-4 text-[#326A54] shrink-0" />
                      <input
                        ref={searchInputRef}
                        type="text"
                        value={globalQuery}
                        onChange={(e) => setGlobalQuery(e.target.value)}
                        placeholder="Search case ID, UPI VPA, wallet, domain, district…"
                        className="w-full text-xs bg-transparent text-[#252E2A] placeholder:text-[#69756F] focus:outline-none"
                      />
                      {globalQuery && (
                        <button
                          type="button"
                          onClick={() => setGlobalQuery('')}
                          className="p-1 text-[#69756F] hover:text-[#252E2A] cursor-pointer"
                          aria-label="Clear search"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="max-h-72 overflow-y-auto divide-y divide-[#EDF1EE]">
                      {searchResults.length === 0 ? (
                        <p className="px-4 py-5 text-xs text-[#69756F] text-center">
                          No matching synthetic cases or identifiers found.
                        </p>
                      ) : (
                        <>
                          <p className="px-4 py-2 text-[10px] font-medium uppercase tracking-[0.12em] text-[#69756F] bg-[#FAFBFA]">
                            {globalQuery.trim() ? 'Matching Cases' : 'Quick Access Investigations'}
                          </p>
                          {searchResults.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                openComplaintInWorkspace(c.id);
                                setGlobalQuery('');
                                setOpenPanel(null);
                              }}
                              className="w-full text-left px-4 py-2.5 hover:bg-[#F4F6F4] transition-colors cursor-pointer"
                            >
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-data font-semibold text-[#174539]">
                                  {c.referenceId}
                                </span>
                                <span className="text-[#69756F]">{c.district}</span>
                              </div>
                              <p className="text-xs text-[#252E2A] truncate mt-0.5">{c.title}</p>
                            </button>
                          ))}
                        </>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Independent Floating Notifications Popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => togglePanel('notifications')}
                aria-label="Intelligence notifications"
                aria-expanded={openPanel === 'notifications'}
                className={`relative h-9 w-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                  openPanel === 'notifications'
                    ? 'bg-[#EDF4EF] border-[#174539] text-[#174539]'
                    : 'bg-[#F4F6F4] border-[#DCE2DE] text-[#55625B] hover:border-[#326A54] hover:text-[#174539]'
                }`}
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#174539] text-white font-data text-[10px] flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {openPanel === 'notifications' && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="fixed sm:absolute left-4 right-4 sm:left-auto sm:right-0 top-[70px] sm:top-full sm:mt-2.5 sm:w-[340px] bg-white border border-[#DCE2DE] rounded-xl shadow-[0_24px_48px_-16px_rgba(23,69,57,0.24)] z-50 overflow-hidden"
                  >
                    <div className="px-4 py-3 border-b border-[#EDF1EE] flex items-center justify-between text-xs bg-[#FAFBFA]">
                      <span className="font-semibold text-[#252E2A]">Intelligence Alerts</span>
                      <button
                        type="button"
                        onClick={() => {
                          markAllNotificationsRead();
                          pushToast({
                            tone: 'info',
                            title: 'Alerts marked read',
                          });
                        }}
                        className="text-[11px] font-medium text-[#174539] hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="divide-y divide-[#EDF1EE] max-h-80 overflow-y-auto">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (n.targetComplaintId) {
                              openComplaintInWorkspace(n.targetComplaintId);
                            } else {
                              setPoliceSection(n.targetSection);
                            }
                            setOpenPanel(null);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-[#F4F6F4] transition-colors cursor-pointer ${
                            n.read ? 'opacity-75' : 'bg-[#EDF4EF]/55'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-[#252E2A]">{n.title}</span>
                            <span className="font-data text-[#69756F] shrink-0">{n.timestamp}</span>
                          </div>
                          <p className="text-[11px] text-[#55625B] mt-0.5 leading-relaxed">
                            {n.detail}
                          </p>
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Independent Floating Officer Profile Popover */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => togglePanel('profile')}
                aria-expanded={openPanel === 'profile'}
                className={`h-9 pl-1.5 pr-2.5 rounded-lg border flex items-center gap-2 transition-colors cursor-pointer ${
                  openPanel === 'profile'
                    ? 'bg-[#EDF4EF] border-[#174539]'
                    : 'bg-[#F4F6F4] border-[#DCE2DE] hover:border-[#326A54]'
                }`}
              >
                <span className="w-6 h-6 rounded-md bg-[#174539] text-[#DDE9E1] font-editorial font-bold text-xs flex items-center justify-center shrink-0">
                  {officerInitials}
                </span>
                <span className="hidden sm:inline text-xs font-semibold text-[#252E2A] whitespace-nowrap">
                  {policeUser.fullName}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#69756F] transition-transform duration-200 ${
                    openPanel === 'profile' ? 'rotate-180 text-[#174539]' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {openPanel === 'profile' && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute right-0 top-full mt-2.5 w-72 bg-white border border-[#DCE2DE] rounded-xl shadow-[0_24px_48px_-16px_rgba(23,69,57,0.24)] z-50 p-2.5 space-y-1 text-xs"
                  >
                    <div className="px-2.5 py-2 border-b border-[#EDF1EE] mb-1">
                      <p className="font-semibold text-[#252E2A]">{policeUser.fullName}</p>
                      <p className="text-[11px] text-[#69756F]">
                        Role: {policeUser.role} · {policeUser.badgeNo || policeUser.username}
                      </p>
                      <p className="text-[10px] font-data text-[#326A54] mt-1">
                        {backendHealth?.mongodbConnected
                          ? `Atlas (${backendHealth.mongodbDatabase || 'kaaval_vizhi'})`
                          : backendHealth?.storageMode || 'Live API'}{' '}
                        · {socketConnected ? 'Realtime Live' : 'HTTP Sync'}
                        {isSyncingPoliceData ? ' · Syncing…' : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenPanel(null);
                        setView('citizen');
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[#F4F6F4] text-[#252E2A] inline-flex items-center justify-between cursor-pointer"
                    >
                      <span>Open Citizen Portal</span>
                      <UserCheck className="w-3.5 h-3.5 text-[#326A54]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenPanel(null);
                        setView('landing');
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[#F4F6F4] text-[#252E2A] cursor-pointer"
                    >
                      Return to Landing Page
                    </button>
                    <div className="pt-1 mt-1 border-t border-[#EDF1EE] space-y-1">
                      <button
                        type="button"
                        onClick={async () => {
                          await resetDemoState();
                          setOpenPanel(null);
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[#FEF2F2] text-[#B45309] inline-flex items-center gap-2 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset Synthetic Demo Data
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          setOpenPanel(null);
                          await logoutPolice();
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[#FEF2F2] text-[#B42318] inline-flex items-center gap-2 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Sign Out Officer Session
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Responsive Hamburger Menu Trigger (< xl) */}
            <button
              type="button"
              onClick={() => togglePanel('mobile')}
              aria-label="Toggle navigation menu"
              aria-expanded={openPanel === 'mobile'}
              className="xl:hidden h-9 w-9 rounded-lg border border-[#DCE2DE] bg-[#F4F6F4] text-[#252E2A] hover:border-[#174539] hover:text-[#174539] flex items-center justify-center transition-colors cursor-pointer"
            >
              {openPanel === 'mobile' ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Thin Scroll Progress Indicator */}
        <motion.div
          style={{ scaleX: smoothProgress, transformOrigin: '0% 50%' }}
          className="h-[2px] w-full bg-[#174539]"
        />
      </header>

      {/* Independent Floating Mobile / Tablet Navigation Drawer */}
      <AnimatePresence>
        {openPanel === 'mobile' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 xl:hidden bg-[#252E2A]/25 backdrop-blur-[2px] flex justify-end"
            onClick={() => setOpenPanel(null)}
          >
            <motion.aside
              initial={{ x: 290 }}
              animate={{ x: 0 }}
              exit={{ x: 290 }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              className="w-[290px] max-w-[85vw] bg-[#FAFBFA] h-full border-l border-[#DCE2DE] shadow-2xl flex flex-col"
            >
              <div className="h-16 px-5 flex items-center justify-between border-b border-[#DCE2DE]">
                <VigilWordmark size="sm" onClick={() => setView('landing')} />
                <button
                  type="button"
                  onClick={() => setOpenPanel(null)}
                  className="p-1.5 rounded-md text-[#69756F] hover:text-[#252E2A] hover:bg-[#EDF4EF] cursor-pointer"
                  aria-label="Close navigation"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {ALL_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = policeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#174539] text-white'
                          : 'text-[#55625B] hover:bg-[#EDF4EF] hover:text-[#174539]'
                      }`}
                    >
                      <Icon className={`w-4 h-4 ${active ? 'text-[#DDE9E1]' : 'text-[#326A54]'}`} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="p-4 border-t border-[#DCE2DE] space-y-2.5 bg-white">
                <button
                  type="button"
                  onClick={() => {
                    setOpenPanel(null);
                    setView('citizen');
                  }}
                  className="w-full inline-flex items-center justify-between px-3 py-2 rounded-lg bg-[#F4F6F4] border border-[#DCE2DE] text-xs font-medium text-[#252E2A] hover:border-[#174539] hover:text-[#174539] transition-colors cursor-pointer"
                >
                  <span>Switch to Citizen Portal</span>
                  <UserCheck className="w-3.5 h-3.5 text-[#174539]" />
                </button>
                <p className="text-[10px] text-[#69756F] leading-relaxed">
                  Tamil Nadu Police Hackathon 2027 · PS2 Prototype
                </p>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Intelligence Viewport */}
      <main className="flex-1 px-4 sm:px-7 py-6 sm:py-8 max-w-[1600px] w-full mx-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={policeSection}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {policeSection === 'command' && <CommandCentre />}
            {policeSection === 'complaints' && <ComplaintIntelligence />}
            {policeSection === 'patrol' && <CyberPatrol />}
            {policeSection === 'investigations' && <InvestigationWorkspace />}
            {policeSection === 'network' && <FraudNetworkExplorer />}
            {policeSection === 'campaigns' && <CampaignIntelligence />}
            {policeSection === 'evidence' && <EvidenceReports />}
          </motion.div>
        </AnimatePresence>
      </main>
    </motion.div>
  );
};
