import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  FileSpreadsheet,
  GitMerge,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useVigil } from '../../context/VigilContext';
import { SAMPLE_CSV_IMPORT_TEXT } from '../../data/syntheticDataset';
import { formatInr } from '../../services/apiAdapter';
import { ComplaintRecord } from '../../types/vigil';
import { SignatureButton } from '../ui/SignatureButton';

const ANALYSIS_STAGES = [
  'Reading complaints',
  'Understanding content',
  'Extracting identifiers',
  'Identifying duplicates',
  'Detecting patterns',
  'Assigning priorities',
];

export const ComplaintIntelligence: React.FC = () => {
  const {
    complaints,
    correlationsByComplaint,
    importCsvComplaints,
    importNcrpFile,
    runComplaintAnalysis,
    openComplaintInWorkspace,
    pushToast,
  } = useVigil();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [channelFilter, setChannelFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'newest' | 'priority' | 'loss'>('priority');
  const [selectedId, setSelectedId] = useState<string>(complaints[0]?.id || 'cmp-001');

  // Analysis pipeline animation state
  const [isAnalysing, setIsAnalysing] = useState(false);
  const [stageIndex, setStageIndex] = useState<number>(-1);
  const [analysisBanner, setAnalysisBanner] = useState<string>('');
  const [csvFeedback, setCsvFeedback] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints
      .filter((c) => {
        if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
        if (channelFilter !== 'All' && c.channel !== channelFilter) return false;
        if (!q) return true;
        return (
          c.referenceId.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.district.toLowerCase().includes(q) ||
          c.originalDescription.toLowerCase().includes(q) ||
          c.identifiers.upiIds.some((u) => u.toLowerCase().includes(q)) ||
          c.identifiers.walletAddresses.some((w) => w.toLowerCase().includes(q)) ||
          c.identifiers.urls.some((u) => u.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (sortBy === 'loss') return b.amountInr - a.amountInr;
        if (sortBy === 'newest') return b.reportedAt.localeCompare(a.reportedAt);
        return b.priorityScore - a.priorityScore;
      });
  }, [complaints, search, categoryFilter, channelFilter, sortBy]);

  const activeComplaint: ComplaintRecord | undefined =
    complaints.find((c) => c.id === selectedId) || filtered[0];

  const relatedGroup = useMemo(() => {
    if (!activeComplaint?.clusterId) return [];
    return complaints.filter(
      (c) => c.id !== activeComplaint.id && c.clusterId === activeComplaint.clusterId
    );
  }, [complaints, activeComplaint]);

  const unanalysedCount = complaints.filter((c) => !c.analysed).length;

  const triggerAnalyseSequence = async () => {
    if (isAnalysing) return;
    setIsAnalysing(true);
    setStageIndex(0);
    setAnalysisBanner('');

    const timers = ANALYSIS_STAGES.map((_, idx) =>
      window.setTimeout(() => setStageIndex(idx), idx * 240)
    );

    try {
      const targetIds = activeComplaint ? [activeComplaint.id] : complaints.slice(0, 3).map((c) => c.id);
      await runComplaintAnalysis(targetIds);
      setAnalysisBanner(
        `Live AI analysis & cross-complaint correlation complete via FastAPI + MongoDB Atlas for ${targetIds.join(', ')}. Original statements preserved verbatim.`
      );
    } catch (err: any) {
      pushToast({
        tone: 'error',
        title: 'AI analysis failed',
        detail: err?.message || 'Check backend & FastAPI AI service status.',
      });
    } finally {
      timers.forEach((id) => window.clearTimeout(id));
      setIsAnalysing(false);
      setStageIndex(-1);
    }
  };

  const handleLoadSampleCsv = async () => {
    try {
      const added = await importCsvComplaints(SAMPLE_CSV_IMPORT_TEXT, 'sample_ncrp_batch.csv');
      setCsvFeedback(
        `Imported ${added} synthetic NCRP complaint(s) into MongoDB Atlas. Indicators extracted and duplicates flagged.`
      );
    } catch (err: any) {
      pushToast({
        tone: 'error',
        title: 'Sample CSV import failed',
        detail: err?.message || 'Could not import sample CSV batch.',
      });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const added = await importNcrpFile(file);
      setCsvFeedback(
        `Imported ${added} complaint(s) from ${file.name} directly into MongoDB Atlas with SHA-256 archival.`
      );
    } catch (err: any) {
      setCsvFeedback(
        err?.message ||
          'File could not be parsed. Upload an NCRP-style CSV or XLSX spreadsheet.'
      );
      pushToast({
        tone: 'error',
        title: 'NCRP import failed',
        detail: err?.message || 'Verify spreadsheet columns and retry.',
      });
    }
    e.target.value = '';
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
      className="space-y-6"
    >
      {/* Header & Single Prominent Analyse SignatureButton */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#DCE2DE]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#326A54]">
            Intake Triage &amp; Entity Extraction
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[#252E2A] mt-1 tracking-tight">
            Complaint Intelligence
          </h1>
          <p className="text-xs text-[#69756F] mt-1">
            {complaints.length} total records · {unanalysedCount} awaiting AI triage · Original
            statements always preserved verbatim
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls,text/csv"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#DCE2DE] text-xs font-medium text-[#252E2A] hover:border-[#174539] hover:text-[#174539] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={handleLoadSampleCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#DCE2DE] text-xs font-medium text-[#55625B] hover:border-[#174539] hover:text-[#174539] transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Load Sample Batch
          </button>

          <SignatureButton
            variant="primary"
            size="sm"
            loading={isAnalysing}
            icon={<Sparkles className="w-3.5 h-3.5" />}
            onClick={triggerAnalyseSequence}
          >
            {isAnalysing ? 'Analysing…' : 'Analyse Complaints'}
          </SignatureButton>
        </div>
      </div>

      {/* Animated 6-Stage Analysis Pipeline */}
      <AnimatePresence>
        {isAnalysing && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="bg-white border border-[#C5D8CC] rounded-2xl p-5"
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <p className="text-xs font-semibold text-[#174539]">
                Simulated Agentic Triage Sequence
              </p>
              <span className="text-[11px] font-data text-[#326A54]">
                Stage {Math.min(stageIndex + 1, ANALYSIS_STAGES.length)} / {ANALYSIS_STAGES.length}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {ANALYSIS_STAGES.map((label, idx) => {
                const done = idx < stageIndex;
                const current = idx === stageIndex;
                return (
                  <div
                    key={label}
                    className={`px-3 py-2.5 rounded-lg border text-xs transition-all duration-200 ${
                      current
                        ? 'border-[#174539] bg-[#EDF4EF] text-[#174539] font-semibold'
                        : done
                          ? 'border-[#C5D8CC] bg-[#FAFBFA] text-[#252E2A]'
                          : 'border-[#EDF1EE] bg-white text-[#69756F]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      {done && <Check className="w-3.5 h-3.5 text-[#174539] shrink-0" />}
                      <span className="leading-snug">{label}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {(analysisBanner || csvFeedback) && !isAnalysing && (
        <div className="bg-[#EDF4EF] border border-[#C5D8CC] rounded-xl px-4 py-3 flex items-center justify-between gap-4 text-xs text-[#252E2A]">
          <p>{analysisBanner || csvFeedback}</p>
          <button
            type="button"
            onClick={() => {
              setAnalysisBanner('');
              setCsvFeedback('');
            }}
            className="text-[#174539] font-semibold hover:underline whitespace-nowrap cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search, Filter & Sort Controls */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#69756F] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Reference ID, district, UPI handle, wallet, URL, or narrative…"
            className="w-full pl-10 pr-4 py-2.5 text-xs bg-white border border-[#DCE2DE] rounded-xl focus:border-[#174539]"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by fraud category"
          className="px-3 py-2.5 text-xs bg-white border border-[#DCE2DE] rounded-xl text-[#252E2A]"
        >
          <option value="All">All Categories</option>
          <option value="UPI Payment Fraud">UPI Payment Fraud</option>
          <option value="Cryptocurrency Investment Fraud">Cryptocurrency Investment Fraud</option>
          <option value="Phishing & Spoofed Website">Phishing &amp; Spoofed Website</option>
          <option value="Banking & KYC Impersonation">Banking &amp; KYC Impersonation</option>
          <option value="Task & Job Recruitment Scam">Task &amp; Job Recruitment Scam</option>
          <option value="Digital Arrest & Extortion">Digital Arrest &amp; Extortion</option>
        </select>
        <select
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value)}
          aria-label="Filter by intake source"
          className="px-3 py-2.5 text-xs bg-white border border-[#DCE2DE] rounded-xl text-[#252E2A]"
        >
          <option value="All">All Intake Channels</option>
          <option value="Citizen Portal">Citizen Portal</option>
          <option value="CSV Batch Import">CSV Batch Import</option>
          <option value="Cyber Helpline 1930 (Demo)">Cyber Helpline 1930 (Demo)</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'newest' | 'priority' | 'loss')}
          aria-label="Sort complaints"
          className="px-3 py-2.5 text-xs bg-white border border-[#DCE2DE] rounded-xl text-[#252E2A]"
        >
          <option value="priority">Sort: Priority Score</option>
          <option value="loss">Sort: Highest Loss</option>
          <option value="newest">Sort: Most Recent</option>
        </select>
      </div>

      {/* Master-Detail Investigation Triage Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Complaint List */}
        <div className="xl:col-span-5 bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#EDF1EE] flex items-center justify-between text-xs text-[#69756F]">
            <span>Showing {filtered.length} complaint(s)</span>
            <span className="font-data">Click to inspect</span>
          </div>
          <div className="divide-y divide-[#EDF1EE] max-h-[680px] overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#69756F]">
                No complaints match the current search and filter criteria.
              </div>
            ) : (
              filtered.map((c) => {
                const selected = activeComplaint?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                      selected ? 'bg-[#EDF4EF]' : 'hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-data font-semibold text-[#174539]">
                        {c.referenceId}
                      </span>
                      <span className="text-[#69756F]">
                        {c.district} ·{' '}
                        <span
                          className={
                            c.priority === 'Critical'
                              ? 'text-[#B42318] font-semibold'
                              : c.priority === 'High'
                                ? 'text-[#B45309] font-semibold'
                                : 'text-[#55625B]'
                          }
                        >
                          {c.priority} ({c.priorityScore})
                        </span>
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-[#252E2A] mt-1 leading-snug">
                      {c.title}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#69756F]">
                      <span>{c.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-data text-[#252E2A]">{formatInr(c.amountInr)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{c.analysed ? 'Analysed' : 'Pending Analysis'}</span>
                      {c.duplicateOf && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#B45309] font-medium">Possible Duplicate</span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Rich Contextual Inspection Panel */}
        <div className="xl:col-span-7 bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl p-6">
          {activeComplaint ? (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#EDF1EE]">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#69756F]">
                    <span className="font-data font-semibold text-[#174539]">
                      {activeComplaint.referenceId}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeComplaint.district}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeComplaint.channel}</span>
                    {activeComplaint.clusterId && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-data text-[#326A54]">
                          {activeComplaint.clusterId}
                        </span>
                      </>
                    )}
                  </div>
                  <h2 className="font-editorial text-2xl font-bold text-[#252E2A] mt-1">
                    {activeComplaint.title}
                  </h2>
                  <p className="text-xs text-[#69756F] mt-1">
                    {activeComplaint.category} · Loss:{' '}
                    <span className="font-data font-semibold text-[#252E2A]">
                      {formatInr(activeComplaint.amountInr)}
                    </span>{' '}
                    · Complainant: {activeComplaint.complainantAlias}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openComplaintInWorkspace(activeComplaint.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#174539] text-white text-xs font-medium hover:bg-[#11352C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Investigation
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Duplicate Grouping Notice */}
              {activeComplaint.duplicateOf && (
                <div className="bg-[#FEF7EC] border border-[#F3D9B1] rounded-xl px-4 py-3 flex items-start gap-3">
                  <GitMerge className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-semibold text-[#252E2A]">
                      Possible Duplicate / Sibling Incident ({activeComplaint.duplicateSimilarity}%
                      match with {activeComplaint.duplicateOf})
                    </p>
                    <p className="text-[#55625B] mt-0.5 leading-relaxed">
                      Grouped under cluster {activeComplaint.clusterId} for coordinated analysis.
                      The original complainant statement below is preserved independently and never
                      overwritten.
                    </p>
                  </div>
                </div>
              )}

              {/* AI Summary vs Preserved Original Statement */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-[#EDF4EF]/65 border border-[#C5D8CC] rounded-xl p-4">
                  <p className="text-[11px] font-semibold text-[#174539] mb-1.5">
                    Simulated AI Summary
                  </p>
                  <p className="text-xs text-[#252E2A] leading-relaxed">
                    {activeComplaint.analysed && activeComplaint.aiSummary
                      ? activeComplaint.aiSummary
                      : 'Pending triage. Click "Analyse Complaints" above to generate summary, extract entities, and assess duplicates.'}
                  </p>
                </div>

                <div className="bg-white border border-[#DCE2DE] rounded-xl p-4">
                  <p className="text-[11px] font-semibold text-[#69756F] mb-1.5">
                    Original Complaint Statement (Preserved Verbatim)
                  </p>
                  <p className="text-xs text-[#55625B] leading-relaxed">
                    {activeComplaint.originalDescription}
                  </p>
                </div>
              </div>

              {/* Extracted Identifiers */}
              <div>
                <h3 className="text-xs font-semibold text-[#252E2A] mb-2.5">
                  Extracted Digital Identifiers
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-white border border-[#DCE2DE] rounded-xl p-4 font-data">
                  <div>
                    <p className="font-sans text-[11px] text-[#69756F] mb-1">UPI &amp; Banking</p>
                    {activeComplaint.identifiers.upiIds.map((u) => (
                      <p key={u} className="text-[#174539] font-medium break-all">
                        UPI: {u}
                      </p>
                    ))}
                    {activeComplaint.identifiers.utrNumbers.map((u) => (
                      <p key={u} className="text-[#252E2A] break-all">
                        UTR: {u}
                      </p>
                    ))}
                    {activeComplaint.identifiers.bankAccounts.map((b) => (
                      <p key={b} className="text-[#252E2A] break-all">
                        AC: {b}
                      </p>
                    ))}
                    {activeComplaint.identifiers.upiIds.length === 0 &&
                      activeComplaint.identifiers.bankAccounts.length === 0 && (
                        <p className="font-sans text-[#69756F]">None reported</p>
                      )}
                  </div>

                  <div>
                    <p className="font-sans text-[11px] text-[#69756F] mb-1">
                      Web, Crypto &amp; Contacts
                    </p>
                    {activeComplaint.identifiers.walletAddresses.map((w) => (
                      <p key={w} className="text-[#2B6770] break-all">
                        Wallet: {w}
                      </p>
                    ))}
                    {activeComplaint.identifiers.urls.map((u) => (
                      <p key={u} className="text-[#252E2A] break-all">
                        URL: {u}
                      </p>
                    ))}
                    {activeComplaint.identifiers.emails.map((e) => (
                      <p key={e} className="text-[#252E2A] break-all">
                        Email: {e}
                      </p>
                    ))}
                    {activeComplaint.identifiers.socialHandles.map((s) => (
                      <p key={s} className="text-[#55625B] break-all">
                        {s}
                      </p>
                    ))}
                    {activeComplaint.identifiers.phones.map((p) => (
                      <p key={p} className="text-[#55625B] break-all">
                        Phone: {p}
                      </p>
                    ))}
                  </div>
                </div>
              </div>

              {/* Priority Rationale Breakdown */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs font-semibold text-[#252E2A]">
                    Priority Justification — Why {activeComplaint.priority} (
                    {activeComplaint.priorityScore}/100)?
                  </h3>
                  <span className="text-[11px] text-[#69756F]">Transparent scoring factors</span>
                </div>
                <div className="divide-y divide-[#EDF1EE] border border-[#DCE2DE] rounded-xl bg-white">
                  {activeComplaint.priorityRationale.map((r, idx) => (
                    <div
                      key={idx}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#252E2A]">{r.factor}</p>
                        <p className="text-xs text-[#69756F] mt-0.5">{r.evidenceRef}</p>
                      </div>
                      <span className="font-data text-[11px] font-semibold text-[#174539] whitespace-nowrap shrink-0">
                        {r.impact}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live Cross-Complaint Correlation Banner (from /api/complaints/:id/correlate) */}
              {correlationsByComplaint[activeComplaint.id] && (
                <div className="bg-[#EDF4EF] border border-[#C5D8CC] rounded-xl px-4 py-3 text-xs space-y-1">
                  <p className="font-semibold text-[#174539]">
                    Live Cross-Complaint Correlation:{' '}
                    {correlationsByComplaint[activeComplaint.id].sharedIndicatorMatchesCount || 0}{' '}
                    shared-indicator link(s)
                    {correlationsByComplaint[activeComplaint.id].recurringHistoricalMatch
                      ? ' · Historical Fraud Memory Match'
                      : ''}
                  </p>
                  <p className="text-[11px] text-[#55625B]">
                    {correlationsByComplaint[activeComplaint.id].caution}
                  </p>
                </div>
              )}

              {/* Related Complaint Group */}
              {relatedGroup.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-[#252E2A] mb-2">
                    Related Complaint Group ({activeComplaint.clusterId})
                  </h3>
                  <div className="divide-y divide-[#EDF1EE] border border-[#DCE2DE] rounded-xl bg-white">
                    {relatedGroup.map((rel) => (
                      <div
                        key={rel.id}
                        className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedId(rel.id)}
                          className="text-left hover:text-[#174539] transition-colors min-w-0 cursor-pointer"
                        >
                          <span className="font-data font-semibold text-[#174539] mr-2">
                            {rel.referenceId}
                          </span>
                          <span className="text-[#252E2A]">{rel.title}</span>
                        </button>
                        <span className="font-data text-[#69756F] whitespace-nowrap shrink-0">
                          {rel.district} · {formatInr(rel.amountInr)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-[#69756F]">
              Select a complaint from the list to inspect details.
            </p>
          )}
        </div>
      </div>
    </motion.div>
  );
};
