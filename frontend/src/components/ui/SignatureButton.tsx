import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Loader2 } from 'lucide-react';

interface SignatureButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'sage';
  size?: 'sm' | 'md';
  icon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  type?: 'button' | 'submit';
  className?: string;
}

/**
 * Kaaval Vizhi Signature Button:
 * Refined rectangular geometry with a separate inset arrow/icon container,
 * contrasting forest-green & soft sage surfaces, smooth arrow motion on hover,
 * and gentle press compression. Reserved strictly for prominent primary actions.
 */
export const SignatureButton: React.FC<SignatureButtonProps> = ({
  children,
  onClick,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
}) => {
  const isDisabled = disabled || loading;

  const containerStyles = {
    primary:
      'bg-[#174539] text-[#FAFBFA] border-[#174539] hover:bg-[#1E5446] shadow-[0_10px_24px_-12px_rgba(23,69,57,0.55)]',
    secondary:
      'bg-[#FAFBFA] text-[#252E2A] border-[#DCE2DE] hover:border-[#174539] hover:bg-[#FFFFFF] shadow-[0_6px_18px_-10px_rgba(37,46,42,0.16)]',
    sage:
      'bg-[#DDE9E1] text-[#174539] border-[#C5D8CB] hover:bg-[#CFE1D5] shadow-[0_6px_16px_-10px_rgba(23,69,57,0.25)]',
  }[variant];

  const insetStyles = {
    primary:
      'bg-[#DDE9E1] text-[#174539] group-hover:bg-[#FAFBFA]',
    secondary:
      'bg-[#174539] text-[#FAFBFA] group-hover:bg-[#326A54]',
    sage:
      'bg-[#174539] text-[#FAFBFA] group-hover:bg-[#11352C]',
  }[variant];

  const sizeStyles =
    size === 'sm'
      ? { wrap: 'pl-4 pr-1.5 py-1.5 gap-3 text-xs', box: 'w-7 h-7 rounded-[6px]' }
      : { wrap: 'pl-5 pr-2 py-2 gap-4 text-[13.5px]', box: 'w-8 h-8 rounded-[7px]' };

  return (
    <motion.button
      type={type}
      disabled={isDisabled}
      onClick={onClick}
      whileTap={isDisabled ? undefined : { scale: 0.98 }}
      transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
      className={`group cursor-pointer inline-flex items-center justify-between border rounded-[10px] font-editorial font-semibold tracking-[-0.01em] transition-colors duration-200 whitespace-nowrap shrink-0 disabled:opacity-60 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-[#174539] focus-visible:outline-offset-2 ${containerStyles} ${sizeStyles.wrap} ${className}`}
    >
      <span className="transition-transform duration-200 group-hover:translate-x-0.5">
        {children}
      </span>
      <span
        className={`inline-flex items-center justify-center shrink-0 transition-colors duration-200 ${insetStyles} ${sizeStyles.box}`}
        aria-hidden="true"
      >
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <span className="inline-flex items-center justify-center transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-0.5">
            {icon || <ArrowRight className="w-3.5 h-3.5" />}
          </span>
        )}
      </span>
    </motion.button>
  );
};
