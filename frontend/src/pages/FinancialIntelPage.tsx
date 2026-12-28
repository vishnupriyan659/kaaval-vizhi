import React, { useEffect, useRef, useState } from 'react';
import cytoscape from 'cytoscape';
import { Landmark, Plus, AlertCircle } from 'lucide-react';
import { apiRequest, formatINR } from '../lib/api';

export const FinancialIntelPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ fromAccount: '', toUpiOrAccount: '', amount: '', mode: 'IMPS', utr: '' });
  const [saving, setSaving] = useState(false);
  const cyRef = useRef<HTMLDivElement>(null);

  const load = async () => {
    const res = await apiRequest(`/api/financial/upi?search=${encodeURIComponent(search)}`);
    setData(res);
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!data?.fundFlowGraph || !cyRef.current) return;
    const cy = cytoscape({
      container: cyRef.current,
      elements: [
        ...data.fundFlowGraph.nodes.map((n: any) => ({ data: n })),
        ...data.fundFlowGraph.edges.map((e: any) => ({
          data: { ...e, label: `${e.mode} ${formatINR(e.amount)}` },
        })),
      ],
      style: [
        {
          selector: 'node',
          style: {
            label: 'data(label)',
            'background-color': '#112240',
            color: '#0f172a',
            'font-size': 10,
            'text-valign': 'bottom',
            'text-margin-y': 6,
            width: 34,
            height: 34,
            'border-width': 2,
            'border-color': '#0d9488',
          },
        },
        { selector: 'node[layer = "victim"]', style: { 'background-color': '#2563eb' } },
        { selector: 'node[layer = "layer1_upi"]', style: { 'background-color': '#d97706' } },
        { selector: 'node[layer = "layer2_bank"]', style: { 'background-color': '#dc2626' } },
        { selector: 'node[layer = "offramp"]', style: { 'background-color': '#0f766e' } },
        {
          selector: 'edge',
          style: {
            width: 2.5,
            'line-color': '#0d9488',
            'target-arrow-color': '#0d9488',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            label: 'data(label)',
            'font-size': 9,
            'text-background-color': '#ffffff',
            'text-background-opacity': 0.9,
            'text-background-padding': '2px',
          },
        },
      ],
      layout: { name: 'breadthfirst', directed: true, padding: 28, spacingFactor: 1.3 },
    });
    return () => cy.destroy();
  }, [data]);

  const handleImportTx = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/financial/upi/transactions', { method: 'POST', body: form });
      setForm({ fromAccount: '', toUpiOrAccount: '', amount: '', mode: 'IMPS', utr: '' });
      await load();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (!data) return <div className="p-8 text-xs text-slate-500">Loading UPI & Banking Intelligence...</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900 flex items-center gap-2">
            <Landmark className="w-5 h-5 text-teal-700" /> UPI & Banking Fraud Intelligence
          </h1>
          <p className="text-xs text-slate-500">Module 11 · Repeated payment reference correlation, documented fund-trail reconstruction & authorized record import</p>
        </div>
        <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200 text-xs font-medium">
          {data.dataLabel}
        </span>
      </div>

      <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-700 flex items-start gap-2">
        <AlertCircle className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
        <span><strong>Evidentiary Safeguard:</strong> {data.disclaimer}</span>
      </div>

      {/* Interactive Fund-Flow Graph */}
      <div className="vigil-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-navy-900">Documented Multi-Layer Fund-Flow Graph (Victim → Layer-1 UPI → Consolidation → P2P On-Ramp)</h2>
            <p className="text-xs text-slate-500">Displays only documented synthetic transaction records with UTR references and timestamps</p>
          </div>
          <div className="flex gap-2 text-[11px]">
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-blue-600" /> Victim</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-600" /> Layer-1 UPI</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-600" /> Consolidation Mule</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-teal-700" /> P2P On-Ramp</span>
          </div>
        </div>
        <div ref={cyRef} className="h-80 w-full rounded-lg border border-slate-200 bg-slate-50/50" />
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Repeated UPI Correlation Table */}
        <div className="vigil-card p-5 lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-navy-900">Repeated UPI Identifiers Across Complaints</h2>
            <div className="flex gap-1.5">
              <input className="vigil-input text-xs py-1.5 w-48" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter UPI ID..." />
              <button onClick={load} className="vigil-btn-navy text-xs py-1.5">Filter</button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b text-slate-600">
                <tr>
                  <th className="px-3 py-2">UPI Identifier</th>
                  <th className="px-3 py-2">Indep / Dup</th>
                  <th className="px-3 py-2">Aggregated Loss</th>
                  <th className="px-3 py-2">Historical Finding</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.correlatedUpis.slice(0, 12).map((u: any) => (
                  <tr key={u.upiId}>
                    <td className="px-3 py-2">
                      <div className="font-mono font-bold text-navy-900">{u.upiId}</div>
                      <div className="text-[10px] text-slate-500">{u.associatedWebsites.slice(0, 2).join(', ')}</div>
                    </td>
                    <td className="px-3 py-2 font-mono">{u.independentComplaints} / <span className="text-amber-700">{u.duplicateComplaints}</span></td>
                    <td className="px-3 py-2 font-mono font-bold text-navy-900">{formatINR(u.totalReportedLoss)}</td>
                    <td className="px-3 py-2 text-slate-600">{u.historicalFinding}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Authorized Record Import Form */}
        <div className="vigil-card p-5 lg:col-span-4 space-y-3">
          <h2 className="text-sm font-bold text-navy-900 flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-teal-700" /> Import Authorized Bank / UPI Record
          </h2>
          <p className="text-xs text-slate-500">Add a documented nodal bank transfer to expand the fund-flow trail without inventing undocumented hops.</p>
          <form onSubmit={handleImportTx} className="space-y-2.5 text-xs">
            <input className="vigil-input" required placeholder="Originating Account / UPI" value={form.fromAccount} onChange={(e) => setForm({ ...form, fromAccount: e.target.value })} />
            <input className="vigil-input" required placeholder="Recipient UPI / Account" value={form.toUpiOrAccount} onChange={(e) => setForm({ ...form, toUpiOrAccount: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" required className="vigil-input" placeholder="Amount (INR)" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              <select className="vigil-input" value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}>
                <option value="UPI">UPI</option>
                <option value="IMPS">IMPS</option>
                <option value="NEFT">NEFT</option>
                <option value="RTGS">RTGS</option>
              </select>
            </div>
            <input className="vigil-input font-mono" required placeholder="UTR / RRN Reference" value={form.utr} onChange={(e) => setForm({ ...form, utr: e.target.value })} />
            <button type="submit" disabled={saving} className="vigil-btn-primary w-full">
              {saving ? 'Adding...' : 'Append Documented Transfer'}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 space-y-1">
            <div className="text-[11px] font-bold text-red-800">Missing Financial Evidence</div>
            {data.missingFinancialEvidence.map((m: string, i: number) => (
              <div key={i} className="text-[11px] text-slate-600">• {m}</div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
