import React from 'react';
import { CheckCircle2, Clock, AlertCircle, UploadCloud } from 'lucide-react';

const STATUS_MAP = {
  completed: {
    label: 'Completed',
    icon: CheckCircle2,
    classes: 'text-emerald-700',
  },
  processing: {
    label: 'Processing',
    icon: Clock,
    classes: 'text-[#2563EB]',
  },
  uploaded: {
    label: 'Uploaded',
    icon: UploadCloud,
    classes: 'text-slate-600',
  },
  failed: {
    label: 'Failed',
    icon: AlertCircle,
    classes: 'text-rose-600',
  },
};

export default function StatusBadge({ status }) {
  const key = (status || 'uploaded').toLowerCase();
  const cfg = STATUS_MAP[key] || STATUS_MAP.uploaded;
  const Icon = cfg.icon;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${cfg.classes}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{cfg.label}</span>
    </span>
  );
}
