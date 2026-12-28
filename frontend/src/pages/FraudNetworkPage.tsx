import React, { useEffect, useRef, useState } from 'react';
import cytoscape from 'cytoscape';
import { Network, Search, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import { apiRequest } from '../lib/api';

const NODE_COLORS: Record<string, string> = {
  campaign: '#0B1628',
  complaint: '#2563EB',
  website: '#0D9488',
  domain: '#0F766E',
  payment: '#D97706',
  wallet: '#7C3AED',
  transaction: '#9333EA',
  social: '#DB2777',
  contact: '#475569',
};

export const FraudNetworkPage: React.FC = () => {
  const [graph, setGraph] = useState<any>(null);
  const [campaignId, setCampaignId] = useState('CAMP-FINVEST-2026');
  const [search, setSearch] = useState('');
  const [edgeCategory, setEdgeCategory] = useState('');
  const [untilDate, setUntilDate] = useState('2026-12-27');
  const [selectedEl, setSelectedEl] = useState<any>(null);
  const cyContainer = useRef<HTMLDivElement>(null);
  const cyInst = useRef<cytoscape.Core | null>(null);

  const loadGraph = async () => {
    const params = new URLSearchParams({ campaignId, search, edgeCategory, untilDate });
    const res = await apiRequest(`/api/graph/unified?${params}`);
    setGraph(res);
  };

  useEffect(() => { loadGraph(); }, [campaignId, edgeCategory, untilDate]);

  useEffect(() => {
    if (!graph || !cyContainer.current) return;
    const cy = cytoscape({
      container: cyContainer.current,
      elements: graph.elements,
      style: [
        {
          selector: 'node',
          style: {
            label: 'data(label)',
            'font-size': 9,
            color: '#0f172a',
            'text-valign': 'bottom',
            'text-margin-y': 5,
            'text-max-width': '110px',
            'text-wrap': 'ellipsis',
            width: 26,
            height: 26,
            'background-color': (ele: any) => NODE_COLORS[ele.data('type')] || '#334155',
            'border-width': 2,
            'border-color': '#ffffff',
          },
        },
        {
          selector: 'node[type = "campaign"]',
          style: { width: 42, height: 42, shape: 'hexagon', 'font-weight': 'bold', 'font-size': 10.5 },
        },
        {
          selector: 'node[verifiedBenign]',
          style: { 'background-color': '#059669', 'border-color': '#a7f3d0', 'border-width': 3 },
        },
        {
          selector: 'edge',
          style: {
            width: 1.8,
            'curve-style': 'bezier',
            'target-arrow-shape': 'triangle',
            'arrow-scale': 0.8,
            'line-color': '#94a3b8',
            'target-arrow-color': '#94a3b8',
          },
        },
        {
          selector: 'edge[edgeKind = "documented_transfer"]',
          style: { width: 2.8, 'line-color': '#0F766E', 'target-arrow-color': '#0F766E' },
        },
        {
          selector: 'edge[edgeKind = "inferred_association"]',
          style: { 'line-style': 'dashed', 'line-color': '#D97706', 'target-arrow-color': '#D97706' },
        },
        {
          selector: 'edge[edgeKind = "rejected_link"]',
          style: { 'line-style': 'dotted', 'line-color': '#DC2626', 'target-arrow-color': '#DC2626', width: 2.5 },
        },
        {
          selector: 'edge[edgeKind = "verified_finding"]',
          style: { width: 3, 'line-color': '#059669', 'target-arrow-color': '#059669' },
        },
        {
          selector: ':selected',
          style: { 'border-color': '#0d9488', 'border-width': 4 },
        },
      ],
      layout: { name: 'cose', animate: false, padding: 24, nodeRepulsion: () => 5500 },
    });

    cy.on('tap', 'node, edge', (evt) => {
      setSelectedEl({ isEdge: evt.target.isEdge(), data: evt.target.data() });
    });

    cyInst.current = cy;
    return () => {
      cy.destroy();
      cyInst.current = null;
    };
  }, [graph]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900 flex items-center gap-2">
            <Network className="w-5 h-5 text-teal-700" /> Unified Fraud Knowledge Graph Explorer
          </h1>
          <p className="text-xs text-slate-500">Module 13 · Distinguishes observed references, documented financial transfers, inferred links, rejected CDN links & verified findings</p>
        </div>
        <span className="text-xs font-mono bg-slate-100 border px-2.5 py-1 rounded">
          Engine: {graph?.engine || 'local-property-graph'} · Nodes: {graph?.stats?.nodeCount ?? 0} · Edges: {graph?.stats?.edgeCount ?? 0}
        </span>
      </div>

      {/* Filters & Timeline Bar */}
      <div className="vigil-card p-3.5 flex flex-wrap items-center gap-3 text-xs">
        <select className="vigil-input w-56 text-xs" value={campaignId} onChange={(e) => setCampaignId(e.target.value)}>
          <option value="CAMP-FINVEST-2026">Apex FinVest VIP (Flagship + Reincarnation)</option>
          <option value="CAMP-TASKJOB-2026">SouthZone Telegram Prepaid Task Ring</option>
          <option value="CAMP-DIGIARREST-2026">FedEx / Customs Digital Arrest Syndicate</option>
          <option value="CAMP-EBILL-QR-2026">TANGEDCO Bill QR Phishing</option>
          <option value="">All Campaigns (Overview)</option>
        </select>

        <select className="vigil-input w-48 text-xs" value={edgeCategory} onChange={(e) => setEdgeCategory(e.target.value)}>
          <option value="">All Relationship Types</option>
          <option value="observed_reference">Observed Reference (Solid Slate)</option>
          <option value="documented_transfer">Documented Transfer (Solid Teal)</option>
          <option value="inferred_association">Inferred Association (Dashed Amber)</option>
          <option value="rejected_link">Rejected Link (Dotted Red)</option>
          <option value="verified_finding">Verified Finding (Solid Emerald)</option>
        </select>

        <div className="flex items-center gap-1.5">
          <span className="text-slate-500">Timeline ≤</span>
          <input type="date" className="vigil-input w-36 text-xs" value={untilDate} onChange={(e) => setUntilDate(e.target.value)} />
        </div>

        <div className="flex gap-1.5 flex-1 min-w-[200px]">
          <input
            className="vigil-input text-xs"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadGraph()}
            placeholder="Search node (UPI, wallet, complaint ID, domain)..."
          />
          <button onClick={loadGraph} className="vigil-btn-navy text-xs shrink-0"><Search className="w-3.5 h-3.5" /></button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600 px-1">
        <span className="font-semibold text-navy-900">Edges:</span>
        <span className="flex items-center gap-1.5"><span className="w-5 h-0.5 bg-teal-700 inline-block" /> Documented Transfer</span>
        <span className="flex items-center gap-1.5"><span className="w-5 h-0.5 bg-slate-400 inline-block" /> Observed Reference</span>
        <span className="flex items-center gap-1.5"><span className="w-5 h-0.5 border-t-2 border-dashed border-amber-600 inline-block" /> Inferred Association</span>
        <span className="flex items-center gap-1.5"><span className="w-5 h-0.5 border-t-2 border-dotted border-red-600 inline-block" /> Counter-Evidence Rejected Link</span>
        <span className="flex items-center gap-1.5"><span className="w-5 h-0.5 bg-emerald-600 inline-block" /> Verified Finding</span>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="vigil-card lg:col-span-8 relative overflow-hidden">
          <div className="absolute top-3 right-3 z-10 flex gap-1.5">
            <button onClick={() => cyInst.current?.zoom(cyInst.current.zoom() * 1.2)} className="p-1.5 bg-white border rounded shadow-sm hover:bg-slate-50"><ZoomIn className="w-4 h-4" /></button>
            <button onClick={() => cyInst.current?.zoom(cyInst.current.zoom() * 0.8)} className="p-1.5 bg-white border rounded shadow-sm hover:bg-slate-50"><ZoomOut className="w-4 h-4" /></button>
            <button onClick={() => cyInst.current?.fit(undefined, 24)} className="p-1.5 bg-white border rounded shadow-sm hover:bg-slate-50"><Maximize2 className="w-4 h-4" /></button>
          </div>
          <div ref={cyContainer} className="h-[520px] w-full bg-slate-50/40" />
        </div>

        {/* Evidence Side Panel */}
        <div className="vigil-card p-5 lg:col-span-4 space-y-3">
          <h2 className="text-sm font-bold text-navy-900">Node / Edge Evidence Inspector</h2>
          {!selectedEl ? (
            <p className="text-xs text-slate-500 leading-relaxed">
              Click any node (Campaign, Complaint, UPI, Wallet, Domain, Verified Benign Site) or relationship edge on the graph to inspect its source provenance, confidence score, and evidentiary status.
              <br /><br />
              Notice the <strong>dotted red edge</strong> connecting <span className="font-mono">kovai-textiles.test</span>: VIGIL visually preserves rejected shared-CDN links so officers see why false attributions were prevented.
            </p>
          ) : (
            <div className="space-y-2.5 text-xs">
              <div className="p-3 rounded-lg bg-navy-900 text-white">
                <div className="text-[10px] uppercase tracking-wider text-teal-400">
                  {selectedEl.isEdge ? `Relationship (${selectedEl.data.edgeKind})` : `Entity (${selectedEl.data.type})`}
                </div>
                <div className="font-mono font-bold text-sm mt-0.5 break-all">
                  {selectedEl.isEdge ? selectedEl.data.relation : selectedEl.data.label}
                </div>
              </div>
              <div className="space-y-1.5 bg-slate-50 p-3 rounded-lg border">
                {Object.entries(selectedEl.data)
                  .filter(([k]) => !['id', 'label'].includes(k))
                  .map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-2 border-b border-slate-100 pb-1 last:border-0">
                      <span className="text-slate-500 capitalize">{k}:</span>
                      <span className="font-mono text-right text-slate-800 break-all">{String(v)}</span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
