import React from 'react';
import { motion } from 'framer-motion';

interface VigilWordmarkProps {
  layoutId?: string;
  size?: 'sm' | 'md' | 'lg' | 'hero';
  onClick?: () => void;
  className?: string;
}

export const VigilWordmark: React.FC<VigilWordmarkProps> = ({
  layoutId,
  size = 'md',
  onClick,
  className = '',
}) => {
  const sizes = {
    sm: { icon: 24, text: 'text-[15px] tracking-[-0.02em]', gap: 'gap-2.5' },
    md: { icon: 28, text: 'text-[17px] tracking-[-0.02em]', gap: 'gap-2.5' },
    lg: { icon: 34, text: 'text-xl tracking-[-0.025em]', gap: 'gap-3' },
    hero: { icon: 44, text: 'text-3xl sm:text-4xl tracking-[-0.03em]', gap: 'gap-3.5' },
  }[size];

  const inner = (
    <span className={`inline-flex items-center ${sizes.gap} whitespace-nowrap shrink-0 select-none ${className}`}>
      {/* Original Kaaval Vizhi Intelligence Emblem: Watchful aperture + converging node */}
      <svg
        width={sizes.icon}
        height={sizes.icon}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Outer watchful aperture */}
        <path
          d="M4.5 20C9.2 12.2 14.3 9 20 9C25.7 9 30.8 12.2 35.5 20C30.8 27.8 25.7 31 20 31C14.3 31 9.2 27.8 4.5 20Z"
          stroke="#174539"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        {/* Inner precision diamond network */}
        <path
          d="M20 12.5L27.5 20L20 27.5L12.5 20L20 12.5Z"
          fill="#DDE9E1"
          stroke="#326A54"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        {/* Central intelligence iris */}
        <circle cx="20" cy="20" r="3.4" fill="#174539" />
        {/* Precision cardinal evidence vertices */}
        <circle cx="4.5" cy="20" r="2" fill="#174539" />
        <circle cx="35.5" cy="20" r="2" fill="#174539" />
        <circle cx="20" cy="9" r="1.8" fill="#326A54" />
        <circle cx="20" cy="31" r="1.8" fill="#326A54" />
      </svg>
      <span className={`font-editorial font-bold text-[#252E2A] leading-none ${sizes.text}`}>
        Kaaval <span className="text-[#174539]">Vizhi</span>
      </span>
    </span>
  );

  if (onClick) {
    return (
      <motion.button
        type="button"
        layoutId={layoutId}
        onClick={onClick}
        transition={{ type: 'spring', stiffness: 240, damping: 28 }}
        className="inline-flex items-center focus-visible:outline-2 focus-visible:outline-[#174539] rounded-sm"
        aria-label="Kaaval Vizhi Home"
      >
        {inner}
      </motion.button>
    );
  }

  return (
    <motion.div
      layoutId={layoutId}
      transition={{ type: 'spring', stiffness: 240, damping: 28 }}
      className="inline-flex items-center"
    >
      {inner}
    </motion.div>
  );
};
