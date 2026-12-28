import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Download, Edit3, FileText, Scale, ShieldCheck, X } from 'lucide-react';
import { useVigil } from '../../context/VigilContext';
import { formatInr } from '../../services/apiAdapter';

export const EvidenceReports: React.FC = () => {
  const {
    complaints,
    reviews,
    evidenceVault,
    websites,
    updateReviewDecision,
    verifyEvidenceSha256,
    downloadCaseReport,
    createAndExportSection79Notice,
    openComplaintInWorkspace,
    pushToast,
  } = useVigil();

  const [activeSubTab, setActiveSubTab] = useState<'reviews' | 'repository' | 'notices'>('reviews');
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState<string>('');
  const [correctedInput, setCorrectedInput] = useState<string>('');
  const [selectedNoticeComplaintId, setSelectedNoticeComplaintId] = useState<string>(
    complaints[0]?.id || ''
  );
  const [downloadConfirm, setDownloadConfirm] = useState<string>('');
  const [busyExport, setBusyExport] = useState<string>('');
  const [verifyingEvId, setVerifyingEvId] = useState<string>('');

  const allDocuments = useMemo(() => {
    if (evidenceVault.length > 0) {
      return evidenceVault.map((ev) => {
        const cmp = complaints.find((c) => c.id === ev.caseId);
        return {
          id: ev.evidenceId,
          name: ev.title || ev.filename,
          type: ev.isOriginalEvidence ? 'Original Evidence' : 'AI Finding (Separated)',
          sizeKb: Math.max(1, Math.round((ev.sizeBytes || 2048) / 1024)),
          uploadedAt: ev.capturedAt || new Date().toISOString(),
          sha256Short: ev.sha256 ? `${ev.sha256.slice(0, 10)}...${ev.sha256.slice(-6)}` : 'Pending',
          sourceRef: ev.capturedBy || 'Evidence Vault',
          integrityStatus: ev.verifiedIntegrity === false ? 'Integrity Mismatch' : 'Hash Verified',
          referenceId: cmp?.referenceId || ev.caseId,
          complaintId: cmp ? cmp.id : '',
          district: cmp?.district || 'State Vault',
          isLiveVault: true,
        };
      });
    }
    const docItems = complaints.flatMap((c) =>
      c.documents.map((d) => ({
        ...d,
        referenceId: c.referenceId,
        complaintId: c.id,
        district: c.district,
        isLiveVault: false,
      }))
    );
    const patrolItems = websites.flatMap((w) =>
      w.screenshots.map((s) => ({
        id: s.id,
        name: `${w.domain} — ${s.label}`,
        type: 'Patrol Capture' as const,
        sizeKb: 192,
        uploadedAt: s.capturedAt,
        sha256Short: '9f3a...c812',
        sourceRef: 'Cyber Patrol Archive',
        integrityStatus: 'Hash Verified' as const,
        referenceId: w.relatedComplaintIds[0]
          ? complaints.find((c) => c.id === w.relatedComplaintIds[0])?.referenceId || 'PATROL'
          : 'PATROL',
        complaintId: w.relatedComplaintIds[0] || '',
        district: 'State Patrol',
        isLiveVault: false,
      }))
    );
    return [...docItems, ...patrolItems];
  }, [evidenceVault, complaints, websites]);

  const noticeComplaint =
    complaints.find((c) => c.id === selectedNoticeComplaintId) || complaints[0];

  const handleDecision = async (
    reviewId: string,
    decision: 'Approved' | 'Rejected' | 'Corrected',
    defaultNote: string
  ) => {
    try {
      const target = reviews.find((r) => r.id === reviewId);
      await updateReviewDecision(
        reviewId,
        decision,
        noteInput.trim() || defaultNote,
        decision === 'Corrected' ? correctedInput.trim() : undefined
      );
      if (decision === 'Approved' && target?.complaintId) {
        setSelectedNoticeComplaintId(target.complaintId);
      }
      setEditingReviewId(null);
      setNoteInput('');
      setCorrectedInput('');
    } catch (err: any) {
      pushToast({
        tone: 'error',
        title: 'Could not save verification decision',
        detail: err?.message || 'Try again.',
      });
    }
  };

  const handleBackendReportExport = async (format: 'pdf' | 'xlsx' | 'csv') => {
    if (!noticeComplaint) return;
    setBusyExport(format);
    try {
      const fname = await downloadCaseReport(noticeComplaint.id, format);
      setDownloadConfirm(`Downloaded ${fname}`);
      window.setTimeout(() => setDownloadConfirm(''), 4000);
    } catch (err: any) {
      pushToast({
        tone: 'error',
        title: `${format.toUpperCase()} export failed`,
        detail: err?.message,
      });
    } finally {
      setBusyExport('');
    }
  };

  const handleSection79Export = async (format: 'docx' | 'pdf') => {
    if (!noticeComplaint) return;
    setBusyExport(`sec79-${format}`);
    try {
      const fname = await createAndExportSection79Notice(noticeComplaint.id, format);
      setDownloadConfirm(`Generated & downloaded ${fname}`);
      window.setTimeout(() => setDownloadConfirm(''), 4500);
    } catch (err: any) {
      pushToast({
        tone: 'warning',
        title: 'Draft Notice Safeguard',
        detail: err?.message || 'Approve officer verification first before drafting Section 79(3)(b) notice.',
      });
    } finally {
      setBusyExport('');
    }
  };

  const handleVerifyHash = async (evidenceId: string) => {
    setVerifyingEvId(evidenceId);
    try {
      await verifyEvidenceSha256(evidenceId);
    } catch (err: any) {
      pushToast({ tone: 'error', title: 'SHA-256 check failed', detail: err?.message });
    } finally {
      setVerifyingEvId('');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#DCE2DE]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#326A54]">
            Human-Governed Verification &amp; Archival
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[#252E2A] mt-1 tracking-tight">
            Evidence &amp; Reports
          </h1>
          <p className="text-xs text-[#69756F] mt-1">
            Original complaint records, integrity hashes, officer review decisions, downloadable
            dossiers, and draft legal notices
          </p>
        </div>

        <div className="bg-[#EDF4EF] border border-[#C5D8CC] rounded-xl px-3.5 py-2.5 text-[11px] text-[#252E2A] max-w-md inline-flex items-start gap-2">
          <Scale className="w-4 h-4 text-[#174539] shrink-0 mt-0.5" />
          <span>
            <strong>Human Approval Required:</strong> Kaaval Vizhi prepares drafts and
            recommendations only. No automated blocking or unilateral enforcement occurs.
          </span>
        </div>
      </div>

      {/* Sub-Navigation */}
      <div className="flex items-center gap-6 border-b border-[#DCE2DE] overflow-x-auto">
        {[
          { id: 'reviews', label: `Officer Review Queue (${reviews.length})` },
          { id: 'repository', label: `Evidence Repository (${allDocuments.length})` },
          { id: 'notices', label: 'Investigation Reports & Draft Notices' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveSubTab(tab.id as 'reviews' | 'repository' | 'notices')}
            className={`relative pb-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeSubTab === tab.id ? 'text-[#174539]' : 'text-[#69756F] hover:text-[#252E2A]'
            }`}
          >
            {tab.label}
            {activeSubTab === tab.id && (
              <motion.span
                layoutId="evidence-subtab"
                className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#174539]"
              />
            )}
          </button>
        ))}
      </div>

      {/* TAB 1: Officer Review History & Approve/Reject/Correct AI Recommendations */}
      {activeSubTab === 'reviews' && (
        <div className="space-y-4">
          {reviews.map((rev) => {
            const isEditing = editingReviewId === rev.id;
            return (
              <div
                key={rev.id}
                className="bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl p-5 space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => openComplaintInWorkspace(rev.complaintId)}
                        className="font-data font-semibold text-[#174539] hover:underline cursor-pointer"
                      >
                        {rev.referenceId}
                      </button>
                      <span aria-hidden="true" className="text-[#C5D8CC]">
                        ·
                      </span>
                      <span
                        className={`font-semibold ${
                          rev.status === 'Approved'
                            ? 'text-[#174539]'
                            : rev.status === 'Rejected'
                              ? 'text-[#B42318]'
                              : rev.status === 'Corrected'
                                ? 'text-[#B45309]'
                                : 'text-[#326A54]'
                        }`}
                      >
                        {rev.status}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-[#252E2A] mt-1">
                      {rev.recommendationTitle}
                    </h3>
                    <p className="text-xs text-[#55625B] mt-1 leading-relaxed">{rev.aiRationale}</p>
                    <p className="text-xs text-[#252E2A] mt-2">
                      <span className="text-[#69756F]">Proposed Step:</span>{' '}
                      {rev.correctedText || rev.proposedAction}
                    </p>
                  </div>

                  {/* Officer Action Controls */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        handleDecision(
                          rev.id,
                          'Approved',
                          'Approved for formal draft preparation after evidence verification.'
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#174539] text-white text-xs font-medium hover:bg-[#11352C] transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingReviewId(isEditing ? null : rev.id);
                        setCorrectedInput(rev.correctedText || rev.proposedAction);
                        setNoteInput(rev.officerNote || '');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#DCE2DE] text-[#252E2A] text-xs font-medium hover:border-[#174539] hover:text-[#174539] transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Correct
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleDecision(
                          rev.id,
                          'Rejected',
                          'Rejected by investigating officer pending stronger corroboration.'
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#DCE2DE] text-[#69756F] text-xs font-medium hover:text-[#B42318] hover:border-[#B42318] transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>

                {/* Inline Correction Form */}
                {isEditing && (
                  <div className="bg-white border border-[#C5D8CC] rounded-xl p-4 space-y-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[#252E2A] mb-1">
                        Officer-Corrected Action Text
                      </label>
                      <textarea
                        rows={2}
                        value={correctedInput}
                        onChange={(e) => setCorrectedInput(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#252E2A] mb-1">
                        Review Rationale Note
                      </label>
                      <input
                        type="text"
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder="State reason for modifying AI recommendation…"
                        className="w-full px-3 py-2 text-xs bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingReviewId(null)}
                        className="px-3 py-1.5 text-xs text-[#69756F] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleDecision(rev.id, 'Corrected', 'Officer modified AI recommendation.')
                        }
                        className="px-4 py-1.5 rounded-lg bg-[#174539] text-white text-xs font-medium cursor-pointer"
                      >
                        Save Correction
                      </button>
                    </div>
                  </div>
                )}

                {rev.reviewedBy && (
                  <div className="pt-3 border-t border-[#EDF1EE] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#69756F]">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#326A54]" />
                      Reviewed by <strong className="text-[#252E2A]">{rev.reviewedBy}</strong>
                      {rev.officerNote ? ` — "${rev.officerNote}"` : ''}
                    </span>
                    <span className="font-data text-[#69756F]">{rev.reviewedAt}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: Organized Evidence Repository */}
      {activeSubTab === 'repository' && (
        <div className="bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EDF1EE] text-[11px] text-[#69756F] bg-[#F4F6F4]/70">
                  <th className="py-3 px-5">Evidence Record</th>
                  <th className="py-3 px-4">Case Reference</th>
                  <th className="py-3 px-4">Type &amp; Source</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">SHA-256 Digest</th>
                  <th className="py-3 px-5 text-right">Integrity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1EE] text-xs bg-white">
                {allDocuments.map((doc) => (
                  <tr key={doc.id} className="hover:bg-[#EDF4EF]/45 transition-colors">
                    <td className="py-3 px-5 font-medium text-[#252E2A]">
                      <div className="flex items-center gap-2">
                        <FileText className="w-3.5 h-3.5 text-[#174539] shrink-0" />
                        <span>{doc.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-data text-[#174539] font-semibold">
                      {doc.complaintId ? (
                        <button
                          type="button"
                          onClick={() => openComplaintInWorkspace(doc.complaintId)}
                          className="hover:underline cursor-pointer"
                        >
                          {doc.referenceId}
                        </button>
                      ) : (
                        doc.referenceId
                      )}
                    </td>
                    <td className="py-3 px-4 text-[#55625B]">
                      {doc.type} · <span className="text-[#69756F]">{doc.sourceRef}</span>
                    </td>
                    <td className="py-3 px-4 font-data text-[#69756F] whitespace-nowrap">
                      {doc.uploadedAt.slice(0, 16).replace('T', ' ')}
                    </td>
                    <td className="py-3 px-4 font-data text-[#55625B]">{doc.sha256Short}</td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <span className="font-semibold text-[#326A54]">{doc.integrityStatus}</span>
                        {doc.isLiveVault && (
                          <button
                            type="button"
                            disabled={verifyingEvId === doc.id}
                            onClick={() => handleVerifyHash(doc.id)}
                            className="px-2 py-0.5 rounded-md border border-[#C5D8CC] bg-[#EDF4EF] text-[10px] font-semibold text-[#174539] hover:bg-[#DDE9E1] disabled:opacity-60 cursor-pointer"
                          >
                            {verifyingEvId === doc.id ? 'Checking…' : 'Verify SHA-256'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Downloadable Investigation Report & Draft Legal Notice Preview */}
      {activeSubTab === 'notices' && noticeComplaint && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-4 bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl p-5 space-y-4">
            <div>
              <label
                htmlFor="notice-case"
                className="block text-xs font-semibold text-[#252E2A] mb-2"
              >
                Select Case for Dossier &amp; Draft Notice
              </label>
              <select
                id="notice-case"
                value={noticeComplaint.id}
                onChange={(e) => setSelectedNoticeComplaintId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-[#DCE2DE] rounded-lg"
              >
                {complaints.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.referenceId} — {c.district} ({formatInr(c.amountInr)})
                    {c.status === 'Draft Notice Ready' ? ' ✓ Verified' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="text-xs text-[#55625B] space-y-2 pt-2 border-t border-[#EDF1EE]">
              <p>
                <strong className="text-[#252E2A]">Subject:</strong> {noticeComplaint.title}
              </p>
              <p>
                <strong className="text-[#252E2A]">Status:</strong> {noticeComplaint.status}
              </p>
              <p>
                <strong className="text-[#252E2A]">Supporting Files:</strong>{' '}
                {noticeComplaint.documents.length}
              </p>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                disabled={Boolean(busyExport)}
                onClick={() => handleBackendReportExport('pdf')}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#174539] text-white text-xs font-medium hover:bg-[#11352C] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {busyExport === 'pdf' ? 'Generating PDF…' : 'Download Investigation Report (PDF)'}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={Boolean(busyExport)}
                  onClick={() => handleBackendReportExport('xlsx')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#DCE2DE] text-[#252E2A] text-xs font-medium hover:border-[#174539] hover:text-[#174539] disabled:opacity-60 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  Export XLSX
                </button>
                <button
                  type="button"
                  disabled={Boolean(busyExport)}
                  onClick={() => handleBackendReportExport('csv')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#DCE2DE] text-[#252E2A] text-xs font-medium hover:border-[#174539] hover:text-[#174539] disabled:opacity-60 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  Export CSV
                </button>
              </div>

              <div className="pt-2 border-t border-[#EDF1EE] space-y-1.5">
                <p className="text-[11px] font-semibold text-[#252E2A]">
                  Draft Section 79(3)(b) IT Act Notice
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={Boolean(busyExport)}
                    onClick={() => handleSection79Export('docx')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#EDF4EF] border border-[#C5D8CC] text-[#174539] text-xs font-semibold hover:bg-[#DDE9E1] disabled:opacity-60 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    Draft DOCX
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busyExport)}
                    onClick={() => handleSection79Export('pdf')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#EDF4EF] border border-[#C5D8CC] text-[#174539] text-xs font-semibold hover:bg-[#DDE9E1] disabled:opacity-60 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    Draft PDF
                  </button>
                </div>
                <p className="text-[10px] text-[#69756F]">
                  Policy safeguard: Requires Officer Verification (&quot;Approved&quot;) first.
                </p>
              </div>
            </div>

            {downloadConfirm && (
              <p className="text-xs text-[#326A54] font-medium">{downloadConfirm}</p>
            )}
          </div>

          {/* Editorial Draft Legal Notice Preview */}
          <div className="xl:col-span-8 bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#DCE2DE]">
              <div>
                <p className="font-data text-[11px] font-semibold text-[#174539]">
                  DRAFT NOTICE PREVIEW — NON-OFFICIAL HACKATHON TEMPLATE
                </p>
                <h2 className="font-editorial text-2xl font-bold text-[#252E2A] mt-0.5">
                  Draft Section 94 BNSS Data Preservation &amp; Disclosure Request
                </h2>
              </div>
              <span className="font-data text-xs text-[#326A54]">Awaiting Officer Sign-off</span>
            </div>

            <div className="bg-white border border-[#DCE2DE] rounded-xl p-5 text-sm text-[#252E2A] leading-relaxed space-y-3">
              <p className="font-data text-xs text-[#69756F]">
                Ref: {noticeComplaint.referenceId} · District Cyber Crime Cell (
                {noticeComplaint.district}, Demo)
              </p>
              <p>
                <strong>To:</strong> The Nodal Officer (Designated Bank / Payment Service Provider /
                VASP / Intermediary)
              </p>
              <p>
                <strong>Subject:</strong> Request for preservation and production of documented
                transaction ledger, KYC records, and associated login logs regarding synthetic
                complaint <span className="font-data text-xs">{noticeComplaint.referenceId}</span> (
                {noticeComplaint.category}).
              </p>
              <p>
                During preliminary examination of the citizen complaint reporting a financial loss
                of{' '}
                <strong className="font-data text-xs">
                  {formatInr(noticeComplaint.amountInr)}
                </strong>
                , the following digital identifiers were documented from complainant records and
                corroborated analysis:
              </p>
              <div className="bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg p-3 font-data text-xs text-[#252E2A] space-y-1">
                {noticeComplaint.identifiers.upiIds.length > 0 && (
                  <p>UPI Handles: {noticeComplaint.identifiers.upiIds.join(', ')}</p>
                )}
                {noticeComplaint.identifiers.utrNumbers.length > 0 && (
                  <p>UTR References: {noticeComplaint.identifiers.utrNumbers.join(', ')}</p>
                )}
                {noticeComplaint.identifiers.bankAccounts.length > 0 && (
                  <p>Bank Accounts: {noticeComplaint.identifiers.bankAccounts.join(', ')}</p>
                )}
                {noticeComplaint.identifiers.walletAddresses.length > 0 && (
                  <p>Crypto Wallets: {noticeComplaint.identifiers.walletAddresses.join(', ')}</p>
                )}
                {noticeComplaint.identifiers.urls.length > 0 && (
                  <p>Reported URLs: {noticeComplaint.identifiers.urls.join(', ')}</p>
                )}
              </div>
              <p className="text-xs text-[#69756F] pt-2 border-t border-[#EDF1EE]">
                Note: This is a draft template for officer inspection only. Legitimate third-party
                businesses cleared via Counter-Evidence review (e.g., Kanchi Weaves Heritage Pvt
                Ltd) are strictly excluded. Formal issuance requires signature and statutory
                authorization by the Investigating Officer.
              </p>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};
