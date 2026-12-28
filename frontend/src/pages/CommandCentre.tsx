import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as echarts from 'echarts';
import {
  FileText, Copy, Clock, Globe, AlertOctagon, Flame, RotateCcw,
  Landmark, Coins, Archive, ArrowRight, Bell, Radar
} from 'lucide-react';
import { apiRequest, formatINR } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';

export const CommandCentre: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const trendRef = useRef<HTMLDivElement>(null);
  const districtRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiRequest('/api/complaints/dashboard/summary')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!data) return;
    let c1: echarts.ECharts | null = null;
    let c2: echarts.ECharts | null = null;

    if (trendRef.current) {
      c1 = echarts.init(trendRef.current);
      c1.setOption({
        tooltip: { trigger: 'axis' },
        grid: { left: 40, right: 16, top: 20, bottom: 28 },
        xAxis: { type: 'category', data: data.dailyTrend.map((d: any) => d.date.slice(5)), axisLabel: { fontSize: 11 } },
        yAxis: { type: 'value', splitLine: { lineStyle: { color: '#e2e8f0' } } },
        series: [{
          name: 'Complaints',
          type: 'line',
          smooth: true,
          data: data.dailyTrend.map((d: any) => d.count),
          itemStyle: { color: '#0F766E' },
          areaStyle: { color: 'rgba(13, 148, 136, 0.14)' },
          lineStyle: { width: 2.5 },
        }],
      });
    }

    if (districtRef.current) {
      c2 = echarts.init(districtRef.current);
      const top = data.districtTrends.slice(0, 10).reverse();
      c2.setOption({
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
        grid: { left: 105, right: 20, top: 10, bottom: 24 },
        xAxis: { type: 'value', splitLine: { lineStyle: { color: '#e2e8f0' } } },
        yAxis: { type: 'category', data: top.map((d: any) => d.district), axisLabel: { fontSize: 11 } },
        series: [{
          name: 'Reports',
          type: 'bar',
          data: top.map((d: any) => d.count),
          itemStyle: { color: '#112240', borderRadius: [0, 4, 4, 0] },
        }],
      });
    }

    const onResize = () => { c1?.resize(); c2?.resize(); };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      c1?.dispose();
      c2?.dispose();
    };
  }, [data]);

  if (loading) return <div className="p-8 text-sm text-slate-500">Loading dynamically calculated command telemetry...</div>;
  if (!data) return <div className="p-8 text-sm text-red-600">Failed to load Command Centre summary.</div>;

  const k = data.kpis;
  const kpiCards = [
    { label: 'Total Complaints', value: k.totalComplaints.toLocaleString(), sub: `${k.independentComplaints} independent`, icon: FileText, to: '/police/complaints', tone: 'text-navy-900' },
    { label: 'Possible Duplicates', value: k.possibleDuplicates, sub: 'Flagged & preserved', icon: Copy, to: '/police/complaints', tone: 'text-amber-700' },
    { label: 'Pending Officer Reviews', value: k.pendingOfficerReviews, sub: 'Human sign-off queue', icon: Clock, to: '/police/verification', tone: 'text-blue-700' },
    { label: 'Active Cyber Patrols', value: k.activeCyberPatrols, sub: 'Evidence-aware scheduler', icon: Globe, to: '/police/patrol', tone: 'text-teal-700' },
    { label: 'High-Priority Cases', value: k.highPriorityInvestigations, sub: 'Critical + High tiers', icon: AlertOctagon, to: '/police/queue', tone: 'text-red-700' },
    { label: 'Discovered Campaigns', value: k.discoveredCampaigns, sub: `${k.possibleReturningCampaigns} returning reincarnation`, icon: Flame, to: '/police/campaigns', tone: 'text-orange-700' },
    { label: 'Payment Investigations', value: k.paymentRelatedInvestigations, sub: 'UPI / Bank UTR linked', icon: Landmark, to: '/police/financial', tone: 'text-indigo-700' },
    { label: 'Crypto (EXPLOITX)', value: k.cryptoRelatedInvestigations, sub: 'Multi-hop wallet traces', icon: Coins, to: '/police/exploitx', tone: 'text-teal-800' },
    { label: 'Evidence Vault Items', value: k.evidenceAwaitingVerification, sub: 'SHA-256 verifiable', icon: Archive, to: '/police/vault', tone: 'text-slate-800' },
    { label: 'Reported Loss Pool', value: formatINR(k.totalReportedLossINR), sub: 'Synthetic dataset total', icon: RotateCcw, to: '/police/financial', tone: 'text-navy-900' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900">Tamil Nadu Police — Cyber Intelligence Command Centre</h1>
          <p className="text-xs text-slate-500 mt-0.5">All metrics dynamically computed from loaded records · Click any card to inspect the underlying investigation module.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => navigate('/police/investigate?case=CMP-2026-DEMO-001')} className="vigil-btn-primary">
            <Radar className="w-4 h-4" /> Launch Flagship Demo Trace (CMP-2026-DEMO-001)
          </button>
          <button onClick={() => navigate('/police/graph')} className="vigil-btn-navy">
            Open Unified Fraud Graph
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.label}
              onClick={() => navigate(c.to)}
              className="vigil-card p-4 text-left hover:border-teal-500/70 hover:shadow transition group"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium text-slate-500">{c.label}</span>
                <Icon className={`w-4 h-4 ${c.tone} opacity-80`} />
              </div>
              <div className={`text-xl font-bold ${c.tone} tracking-tight`}>{c.value}</div>
              <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
                <span>{c.sub}</span>
                <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition text-teal-600" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="vigil-card p-5">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-sm font-bold text-navy-900">Daily Complaint Intake Trend (21-Day Window)</h2>
              <p className="text-xs text-slate-500">Highlights recent multi-district fraud velocity</p>
            </div>
            <button onClick={() => navigate('/police/campaigns')} className="text-xs text-teal-700 font-medium hover:underline">Early Warning →</button>
          </div>
          <div ref={trendRef} className="h-64 w-full" />
        </div>

        <div className="vigil-card p-5">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-sm font-bold text-navy-900">Tamil Nadu District-Level Complaint Distribution</h2>
              <p className="text-xs text-slate-500">Top 10 reporting police districts across 30+ Tamil Nadu regions</p>
            </div>
            <button onClick={() => navigate('/police/complaints')} className="text-xs text-teal-700 font-medium hover:underline">Filter by District →</button>
          </div>
          <div ref={districtRef} className="h-64 w-full" />
        </div>
      </div>

      {/* Alerts & Category Summary */}
      <div className="grid lg:grid-cols-3 gap-5">
        <div className="vigil-card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-navy-900 flex items-center gap-2">
              <Bell className="w-4 h-4 text-teal-700" /> Live Intelligence & Cyber Patrol Alerts
            </h2>
            <span className="text-xs text-slate-500">{data.recentAlerts.length} recent</span>
          </div>
          <div className="divide-y divide-slate-100">
            {data.recentAlerts.map((a: any) => (
              <div key={a.alertId} className="py-2.5 flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-0.5">
                    <StatusBadge label={a.severity} />
                    <span className="text-xs font-semibold text-navy-900">{a.type}</span>
                    <span className="text-[11px] font-mono text-slate-400">{a.caseId}</span>
                  </div>
                  <p className="text-xs text-slate-700">{a.title}</p>
                </div>
                <button
                  onClick={() => navigate(a.caseId?.startsWith('CAMP') ? '/police/campaigns' : `/police/investigate?case=${a.caseId}`)}
                  className="text-xs text-teal-700 font-medium shrink-0 hover:underline"
                >
                  Inspect →
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="vigil-card p-5">
          <h2 className="text-sm font-bold text-navy-900 mb-3">Fraud Categories & Languages</h2>
          <div className="space-y-2.5 mb-4">
            {data.categoryBreakdown.slice(0, 6).map((c: any) => {
              const pct = Math.round((c.count / k.totalComplaints) * 100);
              return (
                <div key={c.category}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-700 truncate pr-2">{c.category}</span>
                    <span className="font-mono font-semibold text-navy-900">{c.count} ({pct}%)</span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-teal-600 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
            {data.languageBreakdown.map((l: any) => (
              <span key={l.language} className="px-2.5 py-1 rounded-md bg-slate-100 text-xs text-slate-700">
                {l.language}: <strong>{l.count}</strong>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
