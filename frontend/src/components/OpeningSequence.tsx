import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { VigilWordmark } from './VigilWordmark';

interface OpeningSequenceProps {
  onComplete: () => void;
}

const POINTS = [
  { x: 96, y: 120, delay: 0.04 },
  { x: 180, y: 66, delay: 0.1 },
  { x: 264, y: 120, delay: 0.16 },
  { x: 180, y: 174, delay: 0.22 },
  { x: 180, y: 120, delay: 0.28 },
];

const CONNECTIONS = [
  { a: 0, b: 1, delay: 0.24 },
  { a: 1, b: 2, delay: 0.3 },
  { a: 2, b: 3, delay: 0.36 },
  { a: 3, b: 0, delay: 0.42 },
  { a: 0, b: 4, delay: 0.48 },
  { a: 2, b: 4, delay: 0.52 },
  { a: 1, b: 4, delay: 0.56 },
  { a: 3, b: 4, delay: 0.6 },
];

export const OpeningSequence: React.FC<OpeningSequenceProps> = ({ onComplete }) => {
  const [phase, setPhase] = useState<'symbol' | 'wordmark'>('symbol');

  useEffect(() => {
    const t1 = window.setTimeout(() => setPhase('wordmark'), 920);
    const t2 = window.setTimeout(() => onComplete(), 1850);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#F4F6F4] px-6"
    >
      <div className="relative flex items-center justify-center w-full max-w-md min-h-[240px]">
        {/* Phase 1: Precise Forest Green evidence points connecting into the Kaaval Vizhi aperture */}
        <motion.svg
          viewBox="0 0 360 240"
          className="w-full max-w-[320px] h-auto"
          initial={{ opacity: 1, scale: 1 }}
          animate={{
            opacity: phase === 'wordmark' ? 0 : 1,
            scale: phase === 'wordmark' ? 0.8 : 1,
          }}
          transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
          aria-hidden="true"
        >
          {CONNECTIONS.map((edge, idx) => {
            const p1 = POINTS[edge.a];
            const p2 = POINTS[edge.b];
            return (
              <motion.line
                key={idx}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={idx < 4 ? '#174539' : '#326A54'}
                strokeWidth={idx < 4 ? 1.8 : 1.2}
                strokeOpacity={idx < 4 ? 0.9 : 0.65}
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.34, delay: edge.delay, ease: [0.16, 1, 0.3, 1] }}
              />
            );
          })}

          {POINTS.map((p, idx) => (
            <motion.circle
              key={idx}
              cx={p.x}
              cy={p.y}
              r={idx === 4 ? 5.5 : 3.6}
              fill={idx === 4 ? '#174539' : '#326A54'}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 22, delay: p.delay }}
            />
          ))}
        </motion.svg>

        {/* Phase 2: Smooth mask reveal of the single Kaaval Vizhi wordmark handing off via layoutId */}
        {phase === 'wordmark' && (
          <motion.div
            initial={{ opacity: 0, clipPath: 'inset(0 100% 0 0)' }}
            animate={{ opacity: 1, clipPath: 'inset(0 0% 0 0)' }}
            transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0 flex items-center justify-center"
          >
            <VigilWordmark layoutId="kaaval-vizhi-wordmark" size="hero" />
          </motion.div>
        )}
      </div>

      <button
        type="button"
        onClick={onComplete}
        className="fixed bottom-7 right-7 text-xs text-[#69756F] hover:text-[#174539] transition-colors px-3 py-1.5"
      >
        Skip
      </button>
    </motion.div>
  );
};
