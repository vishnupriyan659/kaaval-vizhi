import React, { useRef, useState } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { Compass, RotateCw, ShieldCheck, UserCheck } from 'lucide-react';
import { VigilWordmark } from './VigilWordmark';
import { useVigil } from '../context/VigilContext';
import { SignatureButton } from './ui/SignatureButton';
import { LivingNetwork3D } from './network/LivingNetwork3D';
import { NetworkNodeData } from '../types/vigil';

interface TiltFlipCardProps {
  index: string;
  title: string;
  summary: string;
  metricLabel: string;
  backHeading: string;
  backDetail: string;
  backSafeguard: string;
}

const TiltFlipCard: React.FC<TiltFlipCardProps> = ({
  index,
  title,
  summary,
  metricLabel,
  backHeading,
  backDetail,
  backSafeguard,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [flipped, setFlipped] = useState(false);
  const [hovered, setHovered] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const sx = useMotionValue(0);
  const sy = useMotionValue(12);

  const springCfg = { stiffness: 220, damping: 24, mass: 0.7 };
  const springRx = useSpring(rx, springCfg);
  const springRy = useSpring(ry, springCfg);
  const springSx = useSpring(sx, springCfg);
  const springSy = useSpring(sy, springCfg);
  const dynamicShadow = useMotionTemplate`${springSx}px ${springSy}px 32px -16px rgba(23, 69, 57, ${hovered ? 0.2 : 0.08})`;

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (flipped || prefersReducedMotion) return;
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    rx.set(-py * 5.2);
    ry.set(px * 5.2);
    sx.set(-px * 14);
    sy.set(14 - py * 10);
  };

  const handleLeave = () => {
    setHovered(false);
    rx.set(0);
    ry.set(0);
    sx.set(0);
    sy.set(12);
  };

  return (
    <motion.div
      ref={cardRef}
      onMouseEnter={() => setHovered(true)}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      onClick={() => setFlipped((f) => !f)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setFlipped((f) => !f);
        }
      }}
      animate={prefersReducedMotion ? undefined : { y: hovered && !flipped ? -3 : 0 }}
      style={
        prefersReducedMotion
          ? undefined
          : {
              rotateX: flipped ? 0 : springRx,
              rotateY: flipped ? 0 : springRy,
              boxShadow: dynamicShadow,
              transformPerspective: 950,
            }
      }
      initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="group relative bg-[#FAFBFA] border border-[#DCE2DE] hover:border-[#174539]/60 rounded-xl p-6 transition-colors duration-200 cursor-pointer min-h-[238px] flex flex-col justify-between select-none"
    >
      {!flipped ? (
        <>
          <div>
            <div className="flex items-center justify-between text-xs text-[#69756F]">
              <span className="font-data text-[#174539] font-semibold">{index}</span>
              <span className="inline-flex items-center gap-1 text-[11px] group-hover:text-[#174539] transition-colors">
                <RotateCw className="w-3 h-3" />
                Method
              </span>
            </div>
            <h3 className="font-editorial text-xl font-bold text-[#252E2A] mt-3">{title}</h3>
            <p className="text-sm text-[#69756F] mt-2.5 leading-relaxed">{summary}</p>
          </div>
          <div className="pt-4 mt-5 border-t border-[#DCE2DE] flex items-center justify-between text-xs">
            <span className="font-data text-[#326A54] font-medium">{metricLabel}</span>
            <span className="text-[#69756F] group-hover:text-[#174539]">Click to inspect</span>
          </div>
        </>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="flex flex-col justify-between h-full"
        >
          <div>
            <div className="flex items-center justify-between text-xs text-[#174539] font-semibold">
              <span>{backHeading}</span>
              <span className="font-data text-[11px] text-[#69756F]">Return</span>
            </div>
            <p className="text-xs text-[#252E2A] mt-3 leading-relaxed">{backDetail}</p>
          </div>
          <p className="mt-4 pt-3 border-t border-[#DCE2DE] text-[11px] text-[#326A54] leading-relaxed">
            {backSafeguard}
          </p>
        </motion.div>
      )}
    </motion.div>
  );
};

export const LandingPage: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const {
    setView,
    exploreNetworkFromLanding,
    networkNodes,
    networkEdges,
    complaints,
    campaigns,
    backendHealth,
  } = useVigil();
  const [selectedNode, setSelectedNode] = useState<NetworkNodeData | null>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const archSectionRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 28 });
  const heroCopyScrollY = useTransform(scrollYProgress, [0, 0.4], [0, prefersReducedMotion ? 0 : -8]);
  const networkScrollY = useTransform(scrollYProgress, [0, 0.4], [0, prefersReducedMotion ? 0 : -18]);

  const { scrollYProgress: archScroll } = useScroll({
    target: archSectionRef,
    offset: ['start end', 'center center'],
  });
  const archDepthY = useTransform(archScroll, [0, 1], [prefersReducedMotion ? 0 : 20, 0]);

  // Subtle cursor-responsive parallax between hero editorial column and 3D network container
  const ptrX = useMotionValue(0);
  const ptrY = useMotionValue(0);
  const parallaxCfg = { stiffness: 110, damping: 24, mass: 0.8 };
  const smoothPtrX = useSpring(ptrX, parallaxCfg);
  const smoothPtrY = useSpring(ptrY, parallaxCfg);

  const copyParallaxX = useTransform(smoothPtrX, [-0.5, 0.5], [prefersReducedMotion ? 0 : -4, prefersReducedMotion ? 0 : 4]);
  const copyParallaxY = useTransform(smoothPtrY, [-0.5, 0.5], [prefersReducedMotion ? 0 : -3, prefersReducedMotion ? 0 : 3]);
  const networkParallaxX = useTransform(smoothPtrX, [-0.5, 0.5], [prefersReducedMotion ? 0 : 6, prefersReducedMotion ? 0 : -6]);
  const networkParallaxY = useTransform(smoothPtrY, [-0.5, 0.5], [prefersReducedMotion ? 0 : 4, prefersReducedMotion ? 0 : -4]);

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const rect = heroRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    ptrX.set((e.clientX - rect.left) / rect.width - 0.5);
    ptrY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleHeroMouseLeave = () => {
    ptrX.set(0);
    ptrY.set(0);
  };

  // Public-safe anonymized demonstration graph including campaign cluster hubs
  const publicNodes = networkNodes;
  const publicEdges = networkEdges;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="min-h-screen bg-[#F4F6F4] text-[#252E2A] flex flex-col"
    >
      {/* Thin Scroll Progress Bar */}
      <motion.div
        style={{ scaleX }}
        className="fixed top-0 left-0 right-0 h-[2px] bg-[#174539] origin-left z-50"
      />

      {/* Clean Sticky Editorial Top Header */}
      <header className="sticky top-0 z-40 bg-[#F4F6F4]/90 backdrop-blur-md border-b border-[#DCE2DE]/80">
        <div className="w-full max-w-[1380px] mx-auto px-6 sm:px-10 h-16 flex items-center justify-between gap-8">
          <VigilWordmark layoutId="kaaval-vizhi-wordmark" size="md" />

          <div className="hidden md:flex items-center gap-4 text-xs text-[#69756F] whitespace-nowrap shrink-0">
            <span>Tamil Nadu Police Hackathon 2027</span>
            <span aria-hidden="true" className="text-[#C5D4CA]">·</span>
            <span>Problem Statement 2</span>
            <span aria-hidden="true" className="text-[#C5D4CA]">·</span>
            <span className="font-tamil text-[#174539] font-medium">காவல் விழி</span>
          </div>

          <a
            href="#architecture"
            className="text-xs font-medium text-[#174539] hover:text-[#326A54] transition-colors whitespace-nowrap shrink-0"
          >
            How It Works
          </a>
        </div>
      </header>

      {/* Main Editorial Hero + 3D Living Intelligence Network */}
      <main className="w-full max-w-[1380px] mx-auto px-6 sm:px-10 pt-10 pb-16 lg:pt-14 lg:pb-24 flex-1">
        <div
          ref={heroRef}
          onMouseMove={handleHeroMouseMove}
          onMouseLeave={handleHeroMouseLeave}
          className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center"
        >
          {/* Left Editorial Column (Subtle Foreground Parallax Layer) */}
          <motion.div
            style={
              prefersReducedMotion
                ? undefined
                : { x: copyParallaxX, y: heroCopyScrollY }
            }
            className="lg:col-span-5 flex flex-col items-start"
          >
            <motion.div
              style={prefersReducedMotion ? undefined : { y: copyParallaxY }}
              className="flex flex-col items-start w-full"
            >
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.05 }}
              className="text-xs font-semibold text-[#174539] tracking-[0.06em] mb-4"
            >
              Cyber Patrolling &amp; Digital Intelligence Platform
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.52, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              className="font-editorial font-extrabold text-[#252E2A] text-balance leading-[1.06]"
              style={{ fontSize: 'clamp(2.4rem, 4.1vw, 3.75rem)' }}
            >
              One complaint.
              <br />
              A connected investigation.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.52, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="mt-5 text-[15px] sm:text-base leading-[1.68] text-[#69756F] max-w-md"
            >
              Kaaval Vizhi unifies citizen cybercrime reporting with three-dimensional entity
              intelligence, UPI and multi-chain EXPLOITX fund tracing, and counter-evidence
              safeguards — built for disciplined officer verification.
            </motion.p>

            {/* Two Primary Signature Entry Points (Not repeated elsewhere) */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.52, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 w-full sm:w-auto"
            >
              <SignatureButton
                variant="primary"
                onClick={() => setView('police')}
                icon={<ShieldCheck className="w-4 h-4" />}
              >
                Enter Police Intelligence Centre
              </SignatureButton>

              <SignatureButton
                variant="secondary"
                onClick={() => setView('citizen')}
                icon={<UserCheck className="w-4 h-4" />}
              >
                Enter Citizen Portal
              </SignatureButton>
            </motion.div>

            {/* Quiet Quantitative Context tied directly to dataset */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.36 }}
              className="mt-10 pt-6 border-t border-[#DCE2DE] w-full max-w-md grid grid-cols-3 gap-5"
            >
              <div>
                <p className="font-data text-xl font-bold text-[#174539]">
                  {backendHealth?.complaintsCount ?? complaints.length}
                </p>
                <p className="text-xs text-[#69756F] mt-0.5">Demo Cases Synced</p>
              </div>
              <div>
                <p className="font-data text-xl font-bold text-[#174539]">{campaigns.length}</p>
                <p className="text-xs text-[#69756F] mt-0.5">Active Campaigns</p>
              </div>
              <div>
                <p className="font-data text-xl font-bold text-[#326A54]">3D + 2D</p>
                <p className="text-xs text-[#69756F] mt-0.5">WebGL Graph Engine</p>
              </div>
            </motion.div>
            </motion.div>
          </motion.div>

          {/* Right Signature Visual: 3D Living Intelligence Network (Complementary Depth Layer) */}
          <motion.div
            style={
              prefersReducedMotion
                ? undefined
                : { x: networkParallaxX, y: networkScrollY }
            }
            initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7"
          >
            <motion.div
              style={prefersReducedMotion ? undefined : { y: networkParallaxY }}
              className="bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl p-4 sm:p-5 shadow-[0_24px_60px_-32px_rgba(23,69,57,0.18)]"
            >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 mb-3.5 border-b border-[#DCE2DE]">
              <div>
                <p className="text-xs font-semibold text-[#174539]">
                  3D Living Intelligence Network
                </p>
                <p className="text-[11px] text-[#69756F] mt-0.5">
                  Orbit in 360°, zoom, or click any campaign cluster to inspect anonymized links
                </p>
              </div>
              <SignatureButton
                variant="sage"
                size="sm"
                onClick={() => exploreNetworkFromLanding(selectedNode?.id || null)}
                icon={<Compass className="w-3.5 h-3.5" />}
              >
                Explore Network
              </SignatureButton>
            </div>

            <LivingNetwork3D
              nodes={publicNodes}
              edges={publicEdges}
              heightClass="h-[410px] sm:h-[450px]"
              compact
              anonymize
              showClusterPresets
              enableCampaignExpansion
              allow2DInspectionToggle={false}
              onSelectNode={setSelectedNode}
            />

            {/* Dedicated Contextual Selection Readout (Single Explore Network CTA stays in header) */}
            <div className="mt-3.5 pt-3.5 border-t border-[#DCE2DE]">
              {selectedNode ? (
                <div>
                  <p className="text-xs font-semibold text-[#252E2A]">
                    Selected Entity:{' '}
                    <span className="text-[#174539]">{selectedNode.label}</span>
                  </p>
                  <p className="text-[11px] text-[#69756F] mt-0.5 line-clamp-2">
                    {selectedNode.summary}
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-xs font-semibold text-[#252E2A]">
                    Anonymized Campaign Topology
                  </p>
                  <p className="text-[11px] text-[#69756F] mt-0.5">
                    Hover any node to highlight linked entities; click a campaign or node to inspect
                    details here.
                  </p>
                </div>
              )}
            </div>
            </motion.div>
          </motion.div>
        </div>

        {/* Scroll-Triggered Editorial Intelligence Architecture Section */}
        <section
          ref={archSectionRef}
          id="architecture"
          className="mt-20 lg:mt-28 pt-14 border-t border-[#DCE2DE]"
        >
          <motion.div
            style={prefersReducedMotion ? undefined : { y: archDepthY }}
            initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: 0.45 }}
            className="max-w-2xl mb-10"
          >
            <p className="text-xs font-semibold text-[#174539]">Operational Safeguards</p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#252E2A] mt-2 text-balance">
              Engineered for investigative clarity, not black-box automation.
            </h2>
            <p className="text-sm text-[#69756F] mt-2.5 leading-relaxed">
              Every visual connection separates confirmed evidence from investigative hypotheses.
              Click any pillar below to examine its verification method.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <TiltFlipCard
              index="01"
              title="Spatial 3D Evidence Clustering"
              summary="Groups complaints, spoofed domains, mule accounts, and multi-chain wallets into separated campaign regions without visual clutter."
              metricLabel="3D Collision + 2D Inspection"
              backHeading="How Clustering Works"
              backDetail="Deterministic 3D anchors keep historical nodes stable while newly submitted citizen complaints glide smoothly into place without scrambling the graph."
              backSafeguard="Officers can toggle between 3D spatial exploration and exact 2D Cytoscape inspection at any moment."
            />
            <TiltFlipCard
              index="02"
              title="Counter-Evidence Verification"
              summary="Actively searches for contradictory records before endorsing a suspect link — preventing wrongful account freezes on shared gateways."
              metricLabel="False-Positive Protection"
              backHeading="Shared Aggregator Safeguard"
              backDetail="When a legitimate silk merchant shares a pooled payment VPA with a fraud case, the Counter-Evidence Agent compares commercial cardinality and withdraws the link."
              backSafeguard="Supporting and contradictory evidence are always displayed side by side for officer review."
            />
            <TiltFlipCard
              index="03"
              title="EXPLOITX & Time Machine"
              summary="Traces Tron, Ethereum, and Polygon hops with transparent Golden Window uncertainty and replays campaign evolution over time."
              metricLabel="Human-Governed Notices"
              backHeading="Authorization Boundaries"
              backDetail="Neither UPI handles nor crypto wallet addresses expose private identities automatically. Kaaval Vizhi prepares Section 94 BNSS notice drafts strictly for officer sign-off."
              backSafeguard="Zero automated blocking. Every enforcement decision remains under human command."
            />
          </div>
        </section>
      </main>

      {/* Quiet Prototype Attribution Footer */}
      <footer className="w-full max-w-[1380px] mx-auto px-6 sm:px-10 py-6 border-t border-[#DCE2DE] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#69756F]">
        <p>
          Prototype Notice: Kaaval Vizhi is a hackathon demonstration created for Tamil Nadu Police Hackathon 2027 (PS2) using synthetic data. It is not an official government service.
        </p>
        <p className="font-data text-[#69756F] whitespace-nowrap shrink-0">
          {backendHealth?.mongodbConnected
            ? `Human-in-the-loop · Atlas (${backendHealth.mongodbDatabase || 'kaaval_vizhi'})`
            : 'Human-in-the-loop · Live Backend Prototype'}
        </p>
      </footer>
    </motion.div>
  );
};
