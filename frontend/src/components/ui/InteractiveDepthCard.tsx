import React, { useRef, useState } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion';

interface InteractiveDepthCardProps {
  children: React.ReactNode;
  className?: string;
  maxTiltDeg?: number;
  liftPx?: number;
  onClick?: () => void;
}

export const InteractiveDepthCard: React.FC<InteractiveDepthCardProps> = ({
  children,
  className = '',
  maxTiltDeg = 3.2,
  liftPx = 2.5,
  onClick,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState(false);

  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const sx = useMotionValue(0);
  const sy = useMotionValue(10);

  const springConfig = { stiffness: 220, damping: 24, mass: 0.7 };
  const smoothRx = useSpring(rx, springConfig);
  const smoothRy = useSpring(ry, springConfig);
  const smoothSx = useSpring(sx, springConfig);
  const smoothSy = useSpring(sy, springConfig);

  const dynamicShadow = useMotionTemplate`${smoothSx}px ${smoothSy}px 28px -14px rgba(23, 69, 57, ${hovered ? 0.18 : 0.08})`;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    rx.set(-py * maxTiltDeg * 2);
    ry.set(px * maxTiltDeg * 2);
    sx.set(-px * 14);
    sy.set(14 - py * 10);
  };

  const handleMouseEnter = () => {
    setHovered(true);
  };

  const handleMouseLeave = () => {
    setHovered(false);
    rx.set(0);
    ry.set(0);
    sx.set(0);
    sy.set(10);
  };

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      animate={
        prefersReducedMotion
          ? undefined
          : {
              y: hovered ? -liftPx : 0,
            }
      }
      transition={{ type: 'spring', stiffness: 280, damping: 24 }}
      style={
        prefersReducedMotion
          ? undefined
          : {
              rotateX: smoothRx,
              rotateY: smoothRy,
              boxShadow: dynamicShadow,
              transformPerspective: 950,
            }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
};
