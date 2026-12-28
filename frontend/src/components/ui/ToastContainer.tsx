import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useVigil } from '../../context/VigilContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useVigil();

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-5 right-5 z-[70] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const Icon =
            t.tone === 'success'
              ? CheckCircle2
              : t.tone === 'error' || t.tone === 'warning'
                ? AlertCircle
                : Info;

          const toneIconColor =
            t.tone === 'error'
              ? 'text-[#B42318]'
              : t.tone === 'warning'
                ? 'text-[#B45309]'
                : 'text-[#174539]';

          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-auto bg-[#FAFBFA] border border-[#DCE2DE] rounded-xl px-4 py-3 shadow-[0_14px_34px_-12px_rgba(23,69,57,0.22)] flex items-start gap-3"
            >
              <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${toneIconColor}`} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#252E2A]">{t.title}</p>
                {t.detail && <p className="text-[11px] text-[#69756F] mt-0.5 leading-snug">{t.detail}</p>}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-[#69756F] hover:text-[#252E2A] p-0.5 rounded"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
