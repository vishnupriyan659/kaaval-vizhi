import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, FilterX, Pin, X } from 'lucide-react';
import { useVigil } from '../../context/VigilContext';
import { MONTHLY_TREND_DATA } from '../../data/syntheticDataset';
import { TamilNaduMap } from './TamilNaduMap';
import { formatInr, formatShortInr } from '../../services/apiAdapter';
import { InteractiveDepthCard } from '../ui/InteractiveDepthCard';

const AnimatedMetric: React.FC<{ value: number; format?: (v: number) => string }> = ({
  value,
  format = (v) => String(Math.round(v)),
}) => {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const start = prevRef.current;
    const end = value;
    if (start === end) return;

    const duration = 380;
    const t0 = performance.now();
    let raf = 0;

    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(start + (end - start) * eased);
      if (p < 1) {
        raf = requestAnimationFrame(step);
      } else {
        prevRef.current = end;
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <>{format(display)}</>;
};

export const CommandCentre: React.FC = () => {
  const {
    complaints,
    campaigns,
    websites,
    dashboardSummary,
    backendHealth,
    selectedDistrict,
    setSelectedDistrict,
    openComplaintInWorkspace,
    setPoliceSection,
  } = useVigil();

  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);
  const [pinnedMonth, setPinnedMonth] = useState<string | null>(null);
  const [visibleSeries, setVisibleSeries] = useState<{
    upi: boolean;
    crypto: boolean;
    phishing: boolean;
  }>({ upi: true, crypto: true, phishing: true });

  const activeMonth =
    pinnedMonth ||
    hoveredMonth ||
    MONTHLY_TREND_DATA[MONTHLY_TREND_DATA.length - 1]?.month ||
    'Feb 27';
  const activeTrendPoint =
    MONTHLY_TREND_DATA.find((d) => d.month === activeMonth) ||
    MONTHLY_TREND_DATA[MONTHLY_TREND_DATA.length - 1];

  const toggleSeries = (key: 'upi' | 'crypto' | 'phishing') => {
    setVisibleSeries((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      // Always keep at least one series visible
      if (!next.upi && !next.crypto && !next.phishing) return prev;
      return next;
    });
  };

  const statsByDistrict = useMemo(() => {
    const map: Record<string, { count: number; lossInr: number; urgentCount: number }> = {};
    complaints.forEach((c) => {
      if (!map[c.district]) {
        map[c.district] = { count: 0, lossInr: 0, urgentCount: 0 };
      }
      map[c.district].count += 1;
      map[c.district].lossInr += c.amountInr;
      if (c.priority === 'Critical' || c.priority === 'High') {
        map[c.district].urgentCount += 1;
      }
    });
    return map;
  }, [complaints]);

  const filteredComplaints = useMemo(() => {
    const base = selectedDistrict
      ? complaints.filter((c) => c.district === selectedDistrict)
      : complaints;
    return [...base].sort((a, b) => b.priorityScore - a.priorityScore);
  }, [complaints, selectedDistrict]);

  const metrics = useMemo(() => {
    const useFullSummary = !selectedDistrict && Boolean(dashboardSummary?.kpis);
    const totalComplaints = useFullSummary
      ? dashboardSummary!.kpis.totalComplaints
      : filteredComplaints.length;
    const urgentCount = useFullSummary
      ? dashboardSummary!.kpis.highPriorityInvestigations
      : filteredComplaints.filter((c) => c.priority === 'Critical' || c.priority === 'High').length;
    const totalLoss = useFullSummary
      ? dashboardSummary!.kpis.totalReportedLossINR
      : filteredComplaints.reduce((sum, c) => sum + c.amountInr, 0);
    const matchingCampaigns = useFullSummary
      ? dashboardSummary!.kpis.discoveredCampaigns
      : selectedDistrict
        ? campaigns.filter((camp) => camp.affectedDistricts.includes(selectedDistrict)).length
        : campaigns.length;
    const activePatrols = useFullSummary
      ? dashboardSummary!.kpis.activeCyberPatrols
      : websites.filter((w) => w.availability !== 'Suspended / Sinkholed').length;

    return { totalComplaints, urgentCount, totalLoss, matchingCampaigns, activePatrols };
  }, [filteredComplaints, campaigns, websites, selectedDistrict, dashboardSummary]);

  const recentFindings = useMemo(() => {
    const items: {
      id: string;
      title: string;
      meta: string;
      detail: string;
      actionLabel: string;
      onAction: () => void;
    }[] = [];

    const returningCamp = campaigns.find((c) => c.status === 'Active Reincarnation') || campaigns[0];
    if (returningCamp) {
      items.push({
        id: `camp-${returningCamp.id}`,
        title: `${returningCamp.title} (${returningCamp.status})`,
        meta: `${returningCamp.codeName} · ${formatShortInr(returningCamp.totalReportedLossInr)}`,
        detail: returningCamp.emergingWarning,
        actionLabel: 'Inspect Campaign',
        onAction: () => setPoliceSection('campaigns'),
      });
    }

    const topComplaint = filteredComplaints[0];
    if (topComplaint) {
      items.push({
        id: `cmp-${topComplaint.id}`,
        title: `Priority #1: ${topComplaint.title}`,
        meta: `${topComplaint.referenceId} · ${topComplaint.district} · Score ${topComplaint.priorityScore}/100`,
        detail: topComplaint.aiSummary || topComplaint.originalDescription.slice(0, 140),
        actionLabel: 'Open Investigation',
        onAction: () => openComplaintInWorkspace(topComplaint.id),
      });
    }

    items.push({
      id: 'ce-safeguard',
      title: 'Counter-Evidence Agent guards against shared-CDN false positives',
      meta: `Atlas ${backendHealth?.mongodbDatabase || 'kaaval_vizhi'} · ${dashboardSummary?.kpis?.possibleDuplicates ?? 0} duplicates isolated`,
      detail:
        'Shared public hosting/CDN infrastructure is explicitly downgraded unless corroborated by independent payment or domain evidence.',
      actionLabel: 'Open Cyber Patrol',
      onAction: () => setPoliceSection('patrol'),
    });

    return items;
  }, [campaigns, filteredComplaints, backendHealth, dashboardSummary, setPoliceSection, openComplaintInWorkspace]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
      className="space-y-8"
    >
      {/* Editorial Title Row & Active Filter Indicator */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#DCE2DE]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#326A54]">
            State Cyber Intelligence Overview
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[#252E2A] mt-1 tracking-tight">
            {selectedDistrict
              ? `${selectedDistrict} District Command Brief`
              : 'Tamil Nadu Command Centre'}
          </h1>
        </div>
        <div className="flex items-center gap-3 text-xs text-[#69756F]">
          {selectedDistrict && (
            <button
              type="button"
              onClick={() => setSelectedDistrict(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C5D8CC] bg-[#EDF4EF] text-[#174539] font-semibold hover:bg-[#DDE9E1] transition-colors cursor-pointer"
            >
              <FilterX className="w-3.5 h-3.5" />
              Clear {selectedDistrict} Filter
            </button>
          )}
          <span className="font-data text-[#69756F]">
            {backendHealth?.mongodbConnected
              ? `MongoDB Atlas (${backendHealth.mongodbDatabase || 'kaaval_vizhi'}) · Live Synced`
              : 'Synthetic Dataset · Live Synced'}
          </span>
        </div>
      </div>

      {/* Compact Unboxed Hairline KPI Ribbon */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-y-6 gap-x-8 py-2 border-b border-[#DCE2DE] pb-7">
        <div>
          <p className="text-xs text-[#69756F]">Total Complaints</p>
          <p className="font-data text-3xl font-semibold text-[#252E2A] mt-1.5">
            <AnimatedMetric value={metrics.totalComplaints} />
          </p>
          <p className="text-[11px] text-[#69756F] mt-1">
            {selectedDistrict ? `In ${selectedDistrict}` : 'Across Tamil Nadu'}
          </p>
        </div>

        <div className="lg:border-l lg:border-[#DCE2DE] lg:pl-7">
          <p className="text-xs text-[#69756F]">Urgent Investigations</p>
          <p className="font-data text-3xl font-semibold text-[#B42318] mt-1.5">
            <AnimatedMetric value={metrics.urgentCount} />
          </p>
          <p className="text-[11px] text-[#69756F] mt-1">Critical &amp; High priority</p>
        </div>

        <div className="lg:border-l lg:border-[#DCE2DE] lg:pl-7">
          <p className="text-xs text-[#69756F]">Reported Financial Loss</p>
          <p className="font-data text-3xl font-semibold text-[#252E2A] mt-1.5">
            <AnimatedMetric value={metrics.totalLoss} format={(v) => formatShortInr(v)} />
          </p>
          <p className="text-[11px] text-[#69756F] mt-1">Cumulative reported value</p>
        </div>

        <div className="lg:border-l lg:border-[#DCE2DE] lg:pl-7">
          <p className="text-xs text-[#69756F]">Emerging Fraud Campaigns</p>
          <p className="font-data text-3xl font-semibold text-[#174539] mt-1.5">
            <AnimatedMetric value={metrics.matchingCampaigns} />
          </p>
          <p className="text-[11px] text-[#69756F] mt-1">1 reincarnation detected</p>
        </div>

        <div className="lg:border-l lg:border-[#DCE2DE] lg:pl-7 col-span-2 lg:col-span-1">
          <p className="text-xs text-[#69756F]">Active Cyber Patrols</p>
          <p className="font-data text-3xl font-semibold text-[#326A54] mt-1.5">
            <AnimatedMetric value={metrics.activePatrols} />
          </p>
          <p className="text-[11px] text-[#69756F] mt-1">Simulated domain monitors</p>
        </div>
      </div>

      {/* Prominent Geographic Intelligence + Trends & Findings */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-7 items-stretch">
        {/* Spacious Redesigned 2D Tamil Nadu District Map */}
        <div className="xl:col-span-6 bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl p-6 flex flex-col shadow-[0_8px_28px_-20px_rgba(23,69,57,0.16)]">
          <TamilNaduMap
            statsByDistrict={statsByDistrict}
            selectedDistrict={selectedDistrict}
            onSelectDistrict={setSelectedDistrict}
          />
        </div>

        {/* Right Stack: Fraud Trends Chart + Recent Intelligence Findings */}
        <div className="xl:col-span-6 flex flex-col gap-7">
          <div className="bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-3.5">
              <div>
                <h3 className="font-editorial text-lg font-bold text-[#252E2A]">
                  Fraud Category Trajectory
                </h3>
                <p className="text-xs text-[#69756F] mt-0.5">
                  Hover across timeline to read exact counts · Click any month to pin inspection
                </p>
              </div>

              {/* Interactive Colour Legend Buttons */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: 'upi', label: 'UPI Fraud', color: '#174539' },
                    { key: 'crypto', label: 'Crypto', color: '#2B6770' },
                    { key: 'phishing', label: 'Phishing', color: '#B45309' },
                  ] as const
                ).map((s) => {
                  const active = visibleSeries[s.key];
                  return (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => toggleSeries(s.key)}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-all cursor-pointer ${
                        active
                          ? 'bg-white border-[#C5D8CC] text-[#252E2A]'
                          : 'bg-[#F4F6F4] border-[#DCE2DE] text-[#8B9791] line-through'
                      }`}
                    >
                      <span
                        style={{ backgroundColor: active ? s.color : '#B8C4BE' }}
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                      />
                      <span>{s.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Fixed Non-Obstructive Numerical Readout Strip (Zero Floating Hover Popups) */}
            {activeTrendPoint && (
              <div className="mb-3.5 px-3.5 py-2.5 rounded-xl bg-white border border-[#DCE2DE] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-data font-bold text-[#174539]">
                    {activeTrendPoint.month}
                  </span>
                  {pinnedMonth ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#174539]">
                      <Pin className="w-3 h-3" />
                      Pinned
                    </span>
                  ) : (
                    <span className="text-[11px] text-[#69756F]">
                      {hoveredMonth ? 'Inspecting' : 'Latest'}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-data tabular-nums text-xs">
                  {visibleSeries.upi && (
                    <span className="inline-flex items-center gap-1.5 text-[#252E2A]">
                      <span className="w-2 h-2 rounded-xs bg-[#174539]" />
                      UPI: <strong>{activeTrendPoint.upi}</strong>
                    </span>
                  )}
                  {visibleSeries.crypto && (
                    <span className="inline-flex items-center gap-1.5 text-[#252E2A]">
                      <span className="w-2 h-2 rounded-xs bg-[#2B6770]" />
                      Crypto: <strong>{activeTrendPoint.crypto}</strong>
                    </span>
                  )}
                  {visibleSeries.phishing && (
                    <span className="inline-flex items-center gap-1.5 text-[#252E2A]">
                      <span className="w-2 h-2 rounded-xs bg-[#B45309]" />
                      Phishing: <strong>{activeTrendPoint.phishing}</strong>
                    </span>
                  )}
                  {pinnedMonth && (
                    <button
                      type="button"
                      onClick={() => setPinnedMonth(null)}
                      className="inline-flex items-center gap-0.5 text-[11px] font-sans font-semibold text-[#174539] hover:underline cursor-pointer ml-1"
                    >
                      <X className="w-3 h-3" />
                      Unpin
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="h-[230px] w-full cursor-crosshair">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={MONTHLY_TREND_DATA}
                  margin={{ top: 10, right: 14, left: -16, bottom: 2 }}
                  onMouseMove={(state) => {
                    if (state && typeof state.activeLabel === 'string') {
                      setHoveredMonth(state.activeLabel);
                    }
                  }}
                  onMouseLeave={() => setHoveredMonth(null)}
                  onClick={(state) => {
                    if (state && typeof state.activeLabel === 'string') {
                      const clicked = state.activeLabel;
                      setPinnedMonth((prev) => (prev === clicked ? null : clicked));
                    }
                  }}
                >
                  <defs>
                    <linearGradient id="gradForest" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#174539" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#174539" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="gradTeal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2B6770" stopOpacity={0.16} />
                      <stop offset="95%" stopColor="#2B6770" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DCE5E0" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11, fill: '#4B5A53', fontWeight: 500 }}
                    axisLine={{ stroke: '#CFDAD4' }}
                    tickLine={false}
                    dy={6}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#4B5A53' }}
                    axisLine={false}
                    tickLine={false}
                    width={36}
                  />
                  {/* Subtle Vertical Crosshair synced to hovered or pinned month */}
                  <ReferenceLine
                    x={activeMonth}
                    stroke="#174539"
                    strokeDasharray={pinnedMonth ? undefined : '4 3'}
                    strokeWidth={pinnedMonth ? 1.5 : 1.15}
                    strokeOpacity={pinnedMonth ? 0.72 : 0.48}
                  />
                  {visibleSeries.upi && (
                    <Area
                      type="monotone"
                      dataKey="upi"
                      name="UPI Fraud"
                      stroke="#174539"
                      strokeWidth={2.5}
                      fill="url(#gradForest)"
                      isAnimationActive={false}
                      dot={(props: { cx?: number; cy?: number; payload?: { month: string } }) => {
                        const isTarget = props.payload?.month === activeMonth;
                        if (!props.cx || !props.cy) return <g key={`upi-empty`} />;
                        return (
                          <circle
                            key={`upi-${props.payload?.month}`}
                            cx={props.cx}
                            cy={props.cy}
                            r={isTarget ? 5 : 2.5}
                            fill={isTarget ? '#174539' : '#FFFFFF'}
                            stroke="#174539"
                            strokeWidth={isTarget ? 2.2 : 1.6}
                          />
                        );
                      }}
                    />
                  )}
                  {visibleSeries.crypto && (
                    <Area
                      type="monotone"
                      dataKey="crypto"
                      name="Crypto Investment"
                      stroke="#2B6770"
                      strokeWidth={2.3}
                      fill="url(#gradTeal)"
                      isAnimationActive={false}
                      dot={(props: { cx?: number; cy?: number; payload?: { month: string } }) => {
                        const isTarget = props.payload?.month === activeMonth;
                        if (!props.cx || !props.cy) return <g key={`crypto-empty`} />;
                        return (
                          <circle
                            key={`crypto-${props.payload?.month}`}
                            cx={props.cx}
                            cy={props.cy}
                            r={isTarget ? 5 : 2.5}
                            fill={isTarget ? '#2B6770' : '#FFFFFF'}
                            stroke="#2B6770"
                            strokeWidth={isTarget ? 2.2 : 1.6}
                          />
                        );
                      }}
                    />
                  )}
                  {visibleSeries.phishing && (
                    <Area
                      type="monotone"
                      dataKey="phishing"
                      name="Phishing Portals"
                      stroke="#B45309"
                      strokeWidth={2.1}
                      fill="transparent"
                      isAnimationActive={false}
                      dot={(props: { cx?: number; cy?: number; payload?: { month: string } }) => {
                        const isTarget = props.payload?.month === activeMonth;
                        if (!props.cx || !props.cy) return <g key={`phish-empty`} />;
                        return (
                          <circle
                            key={`phish-${props.payload?.month}`}
                            cx={props.cx}
                            cy={props.cy}
                            r={isTarget ? 5 : 2.5}
                            fill={isTarget ? '#B45309' : '#FFFFFF'}
                            stroke="#B45309"
                            strokeWidth={isTarget ? 2.2 : 1.6}
                          />
                        );
                      }}
                    />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl p-6 flex-1">
            <h3 className="font-editorial text-lg font-bold text-[#252E2A] mb-4">
              Recent Intelligence Findings
            </h3>
            <div className="space-y-3">
              {recentFindings.map((item) => (
                <InteractiveDepthCard
                  key={item.id}
                  maxTiltDeg={2.4}
                  liftPx={2}
                  className="bg-white border border-[#DCE2DE] hover:border-[#326A54]/60 rounded-xl p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#252E2A]">{item.title}</p>
                    <p className="text-[11px] font-data text-[#326A54] mt-0.5">{item.meta}</p>
                    <p className="text-xs text-[#69756F] mt-1 leading-relaxed">{item.detail}</p>
                  </div>
                  <button
                    type="button"
                    onClick={item.onAction}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#174539] hover:underline whitespace-nowrap shrink-0 mt-1 cursor-pointer"
                  >
                    {item.actionLabel}
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </InteractiveDepthCard>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Prioritized Investigation Queue */}
      <div className="bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-[#EDF1EE] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-editorial text-lg font-bold text-[#252E2A]">
              Prioritized Investigation Queue
              {selectedDistrict ? ` — ${selectedDistrict}` : ''}
            </h3>
            <p className="text-xs text-[#69756F] mt-0.5">
              Ranked by cross-case identifier overlap, campaign risk, and financial velocity
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPoliceSection('complaints')}
            className="text-xs font-semibold text-[#174539] hover:underline cursor-pointer"
          >
            Manage all complaints
          </button>
        </div>

        {filteredComplaints.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#69756F]">
            No synthetic complaints currently logged for {selectedDistrict}. Clear the district
            filter to inspect all Tamil Nadu cases.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EDF1EE] text-[11px] font-medium text-[#69756F] bg-[#F4F6F4]/60">
                  <th className="py-3 px-6">Reference</th>
                  <th className="py-3 px-4">Case &amp; Category</th>
                  <th className="py-3 px-4">District</th>
                  <th className="py-3 px-4 text-right">Loss (INR)</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1EE] text-xs">
                {filteredComplaints.slice(0, 7).map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => openComplaintInWorkspace(c.id)}
                    className="hover:bg-[#EDF4EF]/55 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-6 font-data font-semibold text-[#174539] whitespace-nowrap">
                      {c.referenceId}
                    </td>
                    <td className="py-3.5 px-4 max-w-[320px]">
                      <p className="font-medium text-[#252E2A] truncate">{c.title}</p>
                      <p className="text-[11px] text-[#69756F] mt-0.5">
                        {c.category} · {c.channel}
                        {c.clusterId ? ` · ${c.clusterId}` : ''}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-[#252E2A] whitespace-nowrap">{c.district}</td>
                    <td className="py-3.5 px-4 text-right font-data text-[#252E2A] whitespace-nowrap">
                      {formatInr(c.amountInr)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          c.priority === 'Critical'
                            ? 'text-[#B42318]'
                            : c.priority === 'High'
                              ? 'text-[#B45309]'
                              : 'text-[#69756F]'
                        }`}
                      >
                        {c.priority}
                      </span>
                      <span className="text-[#69756F] font-data ml-1.5">({c.priorityScore})</span>
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <span className="text-[#174539] font-semibold inline-flex items-center gap-1">
                        Investigate
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </motion.div>
  );
};
