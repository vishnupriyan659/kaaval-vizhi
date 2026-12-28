import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, Download, Search, Radar, FileSpreadsheet, Copy, CheckCircle2 } from 'lucide-react';
import { apiRequest, downloadWithAuth, formatINR } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';

export const ComplaintIntelligence: React.FC = () => {
  const navigate = useNavigate();
  const [list, setList] = useState<any>({ items: [], total: 0, possibleDuplicatesInView: 0, independentInView: 0 });
  const [search, setSearch] = useState('');
  const [language, setLanguage] = useState('');
  const [duplicatesOnly, setDuplicatesOnly] = useState(false);
  const [selected, setSelected] = useState<any>(null);
  const [importHistory, setImportHistory] = useState<any[]>([]);
  const [uploading, setUploading] = useState(false);
  const [importResult, setImportResult] = useState<any>(null);

  const loadList = async () => {
    const params = new URLSearchParams({
      search,
      language,
      duplicatesOnly: duplicatesOnly ? 'true' : '',
      limit: '25',
    });
    const res = await apiRequest(`/api/complaints?${params}`);
    setList(res);
  };

  const loadHistory = async () => {
    const h = await apiRequest('/api/complaints/import/history');
    setImportHistory(h.history || []);
  };

  useEffect(() => {
    loadList();
    loadHistory();
  }, [language, duplicatesOnly]);

  const inspectComplaint = async (id: string) => {
    const detail = await apiRequest(`/api/complaints/${id}`);
    setSelected(detail);
  };

  const handleUploadNcrp = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setImportResult(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiRequest('/api/complaints/import-ncrp', { method: 'POST', body: fd, isFormData: true });
      setImportResult(res);
      await loadList();
      await loadHistory();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900">NCRP Complaint Ingestion & Multilingual AI Intelligence</h1>
          <p className="text-xs text-slate-500">Modules 1–4 · CSV/XLSX NCRP pipeline, Tamil/English/Tanglish NLP, hybrid indicator extraction & duplicate preservation</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => downloadWithAuth('/api/complaints/import/sample/csv', 'ncrp_sample_complaints.csv')} className="vigil-btn-outline text-xs">
            <Download className="w-3.5 h-3.5" /> Sample NCRP CSV
          </button>
          <button onClick={() => downloadWithAuth('/api/complaints/import/sample/xlsx', 'ncrp_sample_complaints.xlsx')} className="vigil-btn-outline text-xs">
            <FileSpreadsheet className="w-3.5 h-3.5" /> Sample NCRP XLSX
          </button>
          <label className="vigil-btn-primary cursor-pointer text-xs">
            <Upload className="w-3.5 h-3.5" /> {uploading ? 'Importing & Analysing...' : 'Upload NCRP CSV / XLSX'}
            <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleUploadNcrp} disabled={uploading} />
          </label>
        </div>
      </div>

      {importResult && (
        <div className="vigil-card p-4 border-emerald-200 bg-emerald-50/40 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Batch {importResult.batch.batchId} Imported ({importResult.batch.filename})
            </div>
            <button onClick={() => setImportResult(null)} className="text-xs text-slate-500">Close</button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-white p-2.5 rounded border">Total Rows: <strong>{importResult.batch.totalRows}</strong></div>
            <div className="bg-white p-2.5 rounded border">Imported: <strong className="text-emerald-700">{importResult.batch.importedCount}</strong></div>
            <div className="bg-white p-2.5 rounded border">Flagged Duplicates: <strong className="text-amber-700">{importResult.batch.duplicateFlaggedCount}</strong></div>
            <div className="bg-white p-2.5 rounded border">Failed Validation: <strong className="text-red-700">{importResult.batch.failedCount}</strong></div>
          </div>
          <div className="text-[11px] text-slate-600">
            Detected columns: <span className="font-mono">{(importResult.batch.detectedColumns || []).join(', ')}</span> · Original spreadsheet archived in SHA-256 Evidence Vault.
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="vigil-card p-4 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[240px] flex gap-2">
          <input
            className="vigil-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadList()}
            placeholder="Search by Case ID, UPI, Wallet, Domain, District, or Tamil/Tanglish text..."
          />
          <button onClick={loadList} className="vigil-btn-navy shrink-0"><Search className="w-4 h-4" /> Search</button>
        </div>
        <select className="vigil-input w-40" value={language} onChange={(e) => setLanguage(e.target.value)}>
          <option value="">All Languages</option>
          <option value="English">English</option>
          <option value="Tamil">Tamil (தமிழ்)</option>
          <option value="Tanglish">Tanglish</option>
        </select>
        <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input type="checkbox" checked={duplicatesOnly} onChange={(e) => setDuplicatesOnly(e.target.checked)} />
          Flagged Duplicates Only
        </label>
        <div className="text-xs text-slate-500 ml-auto">
          Total: <strong>{list.total}</strong> · Independent: <strong className="text-emerald-700">{list.independentInView}</strong> · Possible Duplicates: <strong className="text-amber-700">{list.possibleDuplicatesInView}</strong>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Table */}
        <div className="vigil-card lg:col-span-7 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3.5 py-2.5">Case ID & District</th>
                  <th className="px-3.5 py-2.5">Category & Lang</th>
                  <th className="px-3.5 py-2.5">Loss</th>
                  <th className="px-3.5 py-2.5">Priority</th>
                  <th className="px-3.5 py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.items.map((c: any) => (
                  <tr
                    key={c.complaintId}
                    onClick={() => inspectComplaint(c.complaintId)}
                    className={`cursor-pointer hover:bg-teal-50/40 ${selected?.complaint?.complaintId === c.complaintId ? 'bg-teal-50/70' : ''}`}
                  >
                    <td className="px-3.5 py-2.5">
                      <div className="font-mono font-semibold text-navy-900 flex items-center gap-1.5">
                        {c.complaintId}
                        {c.isDuplicateFlagged && <span title={`Possible duplicate of ${c.duplicateOf}`} className="text-amber-600"><Copy className="w-3.5 h-3.5" /></span>}
                      </div>
                      <div className="text-[11px] text-slate-500">{c.district} · {c.incidentDate}</div>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="font-medium text-slate-800 line-clamp-1">{c.category}</div>
                      <div className="text-[11px] text-slate-500">{c.language} · {(c.indicators || []).length} indicators</div>
                    </td>
                    <td className="px-3.5 py-2.5 font-mono font-semibold text-navy-900">{formatINR(c.reportedLoss)}</td>
                    <td className="px-3.5 py-2.5"><StatusBadge label={c.priority?.tier || 'Medium'} /></td>
                    <td className="px-3.5 py-2.5">
                      <button
                        onClick={(e) => { e.stopPropagation(); navigate(`/police/investigate?case=${c.complaintId}`); }}
                        className="text-teal-700 font-semibold hover:underline inline-flex items-center gap-1"
                      >
                        <Radar className="w-3.5 h-3.5" /> Trace
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected Complaint Inspector */}
        <div className="vigil-card p-5 lg:col-span-5 space-y-4">
          {!selected ? (
            <div className="text-center py-12 text-xs text-slate-500">
              Select any complaint on the left to inspect its grounded multilingual AI summary, extracted indicators, duplicate group, and Fraud Memory hits.
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <div className="font-mono text-sm font-bold text-navy-900">{selected.complaint.complaintId}</div>
                  <div className="text-xs text-slate-500">{selected.complaint.district} · {selected.complaint.language} · Ack: {selected.complaint.acknowledgementNo}</div>
                </div>
                <button
                  onClick={() => navigate(`/police/investigate?case=${selected.complaint.complaintId}`)}
                  className="vigil-btn-primary text-xs px-3 py-1.5"
                >
                  <Radar className="w-3.5 h-3.5" /> Trace All Evidence
                </button>
              </div>

              {selected.complaint.isDuplicateFlagged && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  <strong>Possible Duplicate Preserved:</strong> Flagged similar to <span className="font-mono">{selected.complaint.duplicateOf}</span>. Original record is retained intact for officer verification.
                </div>
              )}

              <div>
                <div className="text-[11px] font-semibold uppercase text-teal-800 mb-1">Grounded AI Summary</div>
                <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-200 leading-relaxed">
                  {selected.complaint.aiAnalysis?.short_summary || 'Run analysis to generate summary.'}
                </p>
              </div>

              <div>
                <div className="text-[11px] font-semibold uppercase text-slate-500 mb-1">Original Complaint Narrative (Untrusted Input)</div>
                <p className="text-xs text-slate-600 bg-white p-3 rounded-lg border border-slate-200 max-h-28 overflow-y-auto">
                  {selected.complaint.description}
                </p>
              </div>

              <div>
                <div className="text-[11px] font-semibold uppercase text-slate-500 mb-1.5">Extracted Digital Indicators ({(selected.complaint.indicators || []).length})</div>
                <div className="flex flex-wrap gap-1.5">
                  {(selected.complaint.indicators || []).map((ind: any, idx: number) => (
                    <span key={idx} className="inline-flex items-center gap-1 px-2 py-1 rounded bg-navy-900/5 border border-slate-200 text-[11px]">
                      <span className="font-semibold text-teal-800 uppercase">{ind.type}:</span>
                      <span className="font-mono text-slate-800 break-all">{ind.normalized_value}</span>
                    </span>
                  ))}
                </div>
              </div>

              {selected.memoryHits?.length > 0 && (
                <div className="p-3 rounded-lg bg-red-50/70 border border-red-200 text-xs space-y-1">
                  <div className="font-bold text-red-800">Persistent Fraud Memory Match ({selected.memoryHits.length})</div>
                  {selected.memoryHits.map((m: any) => (
                    <div key={m.memoryId} className="text-red-900">
                      <span className="font-mono font-semibold">{m.indicator}</span> — First seen {m.firstReported}; {m.currentAssessment}
                    </div>
                  ))}
                </div>
              )}

              <div>
                <div className="text-[11px] font-semibold uppercase text-slate-500 mb-1">Related Complaints ({selected.relatedComplaints.length})</div>
                <div className="space-y-1 max-h-28 overflow-y-auto text-xs">
                  {selected.relatedComplaints.slice(0, 6).map((r: any) => (
                    <div key={r.complaintId} className="flex justify-between px-2 py-1 rounded bg-slate-50 border border-slate-100">
                      <span className="font-mono text-navy-900">{r.complaintId} ({r.district})</span>
                      <span className="font-mono">{formatINR(r.reportedLoss)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Import History */}
      <div className="vigil-card p-4">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">NCRP Import Batch History</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-500 border-b">
              <tr>
                <th className="py-1.5">Batch ID</th>
                <th className="py-1.5">Filename</th>
                <th className="py-1.5">Uploaded By</th>
                <th className="py-1.5">Imported / Duplicates / Failed</th>
                <th className="py-1.5">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {importHistory.map((h) => (
                <tr key={h.batchId}>
                  <td className="py-1.5 font-mono font-semibold">{h.batchId}</td>
                  <td className="py-1.5">{h.filename}</td>
                  <td className="py-1.5">{h.uploadedBy}</td>
                  <td className="py-1.5">{h.importedCount} / {h.duplicateFlaggedCount} / {h.failedCount}</td>
                  <td className="py-1.5 text-slate-500">{h.uploadedAt?.slice(0, 19).replace('T', ' ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
