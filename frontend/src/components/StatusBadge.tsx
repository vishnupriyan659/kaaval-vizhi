import React from 'react';

const STYLES: Record<string, string> = {
  Critical: 'bg-red-50 text-red-700 border-red-200',
  'Critical Surge': 'bg-red-50 text-red-700 border-red-200',
  High: 'bg-amber-50 text-amber-800 border-amber-200',
  Elevated: 'bg-amber-50 text-amber-800 border-amber-200',
  Medium: 'bg-blue-50 text-blue-700 border-blue-200',
  Low: 'bg-slate-100 text-slate-700 border-slate-200',
  Verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Whitelisted or Benign': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Marked Benign / False Positive': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Confirmed Blacklisted': 'bg-red-50 text-red-700 border-red-200',
  Suspected: 'bg-amber-50 text-amber-800 border-amber-200',
  'Previously Reported': 'bg-orange-50 text-orange-800 border-orange-200',
  online: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  skipped: 'bg-slate-100 text-slate-600 border-slate-200',
  awaiting_human_review: 'bg-teal-50 text-teal-800 border-teal-200',
};

export const StatusBadge: React.FC<{ label: string; className?: string }> = ({ label, className = '' }) => {
  const matched =
    STYLES[label] ||
    (label?.toLowerCase().includes('critical') || label?.toLowerCase().includes('withdraw')
      ? STYLES.Critical
      : label?.toLowerCase().includes('verified') || label?.toLowerCase().includes('benign')
      ? STYLES.Verified
      : label?.toLowerCase().includes('pending') || label?.toLowerCase().includes('downgrad')
      ? STYLES.High
      : 'bg-slate-100 text-slate-700 border-slate-200');
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${matched} ${className}`}>
      {label}
    </span>
  );
};
