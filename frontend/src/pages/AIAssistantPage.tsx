import React, { useState } from 'react';
import { Bot, Send } from 'lucide-react';
import { apiRequest } from '../lib/api';

const QUICK_PROMPTS = [
  'What happened in CMP-2026-DEMO-001 and which complaints are connected?',
  'Where did the money move across UPI and EXPLOITX crypto records?',
  'Could the AI findings be wrong or contain shared-CDN false positives?',
  'What should officers verify next for apex.wealthpool@demobank?',
];

export const AIAssistantPage: React.FC = () => {
  const [caseId, setCaseId] = useState('CMP-2026-DEMO-001');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<any[]>([
    {
      role: 'assistant',
      text: 'Welcome to the VIGIL Grounded Investigation Assistant. Ask any of the six core investigative questions — every response is strictly grounded in local VIGIL records, Persistent Fraud Memory, and documented synthetic transactions with explicit citations.',
      citations: [],
    },
  ]);
  const [loading, setLoading] = useState(false);

  const ask = async (qText?: string) => {
    const q = (qText || input).trim();
    if (!q) return;
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setInput('');
    setLoading(true);
    try {
      const res = await apiRequest('/api/investigations/assistant', { method: 'POST', body: { question: q, caseId } });
      setMessages((prev) => [...prev, { role: 'assistant', text: res.answer, citations: res.citations || [] }]);
    } catch (err: any) {
      setMessages((prev) => [...prev, { role: 'assistant', text: `Error: ${err.message}`, citations: [] }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-navy-900 flex items-center gap-2">
            <Bot className="w-5 h-5 text-teal-700" /> AI Investigation Assistant (Grounded & Citation-Backed)
          </h1>
          <p className="text-xs text-slate-500">Answers investigative questions directly from live case evidence without fabricating external identities</p>
        </div>
        <input className="vigil-input w-48 font-mono text-xs" value={caseId} onChange={(e) => setCaseId(e.target.value)} />
      </div>

      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((p) => (
          <button key={p} onClick={() => ask(p)} className="text-xs px-3 py-1.5 rounded-full bg-white border border-slate-300 hover:border-teal-600 text-slate-700">
            {p}
          </button>
        ))}
      </div>

      <div className="vigil-card p-5 space-y-4 min-h-[420px] flex flex-col justify-between">
        <div className="space-y-3 overflow-y-auto max-h-[460px]">
          {messages.map((m, i) => (
            <div key={i} className={`p-3.5 rounded-xl text-xs leading-relaxed ${m.role === 'user' ? 'bg-navy-900 text-white ml-12' : 'bg-slate-50 border border-slate-200 text-slate-800 mr-8'}`}>
              <div className="whitespace-pre-wrap">{m.text}</div>
              {m.citations?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2.5 pt-2 border-t border-slate-200">
                  {m.citations.map((c: any, idx: number) => (
                    <span key={idx} className="px-2 py-0.5 rounded bg-teal-50 text-teal-900 border border-teal-200 font-mono text-[10px]">
                      [{c.type}: {c.ref}] {c.detail}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={(e) => { e.preventDefault(); ask(); }} className="flex gap-2 pt-3 border-t">
          <input
            className="vigil-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about complaint clusters, financial trails, counter-evidence, or next officer steps..."
          />
          <button type="submit" disabled={loading} className="vigil-btn-primary shrink-0">
            <Send className="w-4 h-4" /> {loading ? 'Checking...' : 'Ask'}
          </button>
        </form>
      </div>
    </div>
  );
};
