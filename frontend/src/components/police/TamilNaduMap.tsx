import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { geoArea, geoMercator, geoPath } from 'd3-geo';
import type { GeoPermissibleObjects } from 'd3-geo';
import {
  AlertTriangle,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Scan,
  X,
} from 'lucide-react';
import {
  SURROUNDING_CONTEXT_GEOJSON,
  TAMIL_NADU_GEOJSON,
} from '../../data/tamilNaduGeoJson';
import { formatInr, formatShortInr } from '../../services/apiAdapter';

interface DistrictStat {
  count: number;
  lossInr: number;
  urgentCount: number;
}

type MapMetric = 'volume' | 'loss' | 'urgent';

interface TamilNaduMapProps {
  statsByDistrict: Record<string, DistrictStat>;
  selectedDistrict: string | null;
  onSelectDistrict: (district: string | null) => void;
}

interface ProjectedDistrict {
  name: string;
  code: string;
  region: string;
  d: string;
  cx: number;
  cy: number;
  area: number;
  bounds: [[number, number], [number, number]];
}

interface ViewState {
  scale: number;
  tx: number;
  ty: number;
}

const SVG_W = 540;
const SVG_H = 600;
const DEFAULT_VIEW: ViewState = { scale: 1, tx: 0, ty: 0 };

// Exact high-contrast choropleth palette
const MAP_BG = '#E8EEF0';
const SURROUNDING_LAND = '#DCE4E7';
const SURROUNDING_STROKE = '#C4D0D5';
const UNAVAILABLE_FILL = '#D3DCE0';

const VOLUME_PALETTE = {
  zero: '#B9CBC2',
  low: '#9BBEAC',
  medium: '#619A7D',
  high: '#326A54',
  critical: '#123F32',
};

const URGENT_PALETTE = {
  zero: '#B9CBC2',
  low: '#E8C59E',
  medium: '#D98A3C',
  high: '#C25124',
  critical: '#991B1B',
};

const MAJOR_HUBS = new Set([
  'Chennai',
  'Coimbatore',
  'Madurai',
  'Tiruchirappalli',
  'Salem',
  'Tirunelveli',
  'Erode',
  'Vellore',
  'Thanjavur',
  'Thoothukudi',
  'Kanyakumari',
  'Tiruppur',
  'Dindigul',
  'Villupuram',
  'Cuddalore',
  'Krishnagiri',
]);

export const TamilNaduMap: React.FC<TamilNaduMapProps> = ({
  statsByDistrict,
  selectedDistrict,
  onSelectDistrict,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [activeMetric, setActiveMetric] = useState<MapMetric>('volume');
  const [hoveredDistrict, setHoveredDistrict] = useState<string | null>(null);
  const [view, setView] = useState<ViewState>(DEFAULT_VIEW);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef<{
    x: number;
    y: number;
    tx: number;
    ty: number;
    moved: boolean;
  } | null>(null);

  // Project and strictly validate authentic 38-district Tamil Nadu GeoJSON + surrounding South India states
  const { projectedDistricts, surroundingPaths, geoError } = useMemo(() => {
    try {
      const features = TAMIL_NADU_GEOJSON?.features || [];
      if (features.length < 30) {
        return {
          projectedDistricts: [] as ProjectedDistrict[],
          surroundingPaths: [] as { name: string; d: string }[],
          geoError: 'Incomplete Tamil Nadu district boundary dataset.',
        };
      }

      const invertedFeature = features.find(
        (f) => geoArea(f as unknown as GeoPermissibleObjects) > 2 * Math.PI
      );
      if (invertedFeature) {
        return {
          projectedDistricts: [] as ProjectedDistrict[],
          surroundingPaths: [] as { name: string; d: string }[],
          geoError: `Invalid polygon ring orientation detected for ${invertedFeature.properties.name}.`,
        };
      }

      const projection = geoMercator().fitExtent(
        [
          [34, 24],
          [SVG_W - 34, SVG_H - 24],
        ],
        TAMIL_NADU_GEOJSON as unknown as GeoPermissibleObjects
      );
      const pathGen = geoPath(projection);

      const districts: ProjectedDistrict[] = features.map((feat) => {
        const geoObj = feat as unknown as GeoPermissibleObjects;
        const d = pathGen(geoObj) || '';
        const centroid = pathGen.centroid(geoObj);
        const bounds = pathGen.bounds(geoObj);
        const area = pathGen.area(geoObj);
        return {
          name: feat.properties.name,
          code: feat.properties.code,
          region: feat.properties.region,
          d,
          cx: Number.isFinite(centroid[0]) ? centroid[0] : SVG_W / 2,
          cy: Number.isFinite(centroid[1]) ? centroid[1] : SVG_H / 2,
          area: Number.isFinite(area) ? area : 0,
          bounds,
        };
      });

      const invalidPath = districts.find(
        (d) => !d.d || d.d.includes('NaN') || !Number.isFinite(d.area) || d.area <= 0
      );
      const totalProjectedArea = districts.reduce((sum, d) => sum + d.area, 0);
      if (invalidPath || totalProjectedArea > SVG_W * SVG_H * 0.72) {
        return {
          projectedDistricts: [] as ProjectedDistrict[],
          surroundingPaths: [] as { name: string; d: string }[],
          geoError: 'Tamil Nadu geographic boundary projection failed geometry validation.',
        };
      }

      const contextPaths = (SURROUNDING_CONTEXT_GEOJSON?.features || [])
        .filter((feat) => geoArea(feat as unknown as GeoPermissibleObjects) < 2 * Math.PI)
        .map((feat) => ({
          name: feat.properties.name,
          d: pathGen(feat as unknown as GeoPermissibleObjects) || '',
        }))
        .filter((item) => Boolean(item.d) && !item.d.includes('NaN'));

      return { projectedDistricts: districts, surroundingPaths: contextPaths, geoError: null };
    } catch {
      return {
        projectedDistricts: [] as ProjectedDistrict[],
        surroundingPaths: [] as { name: string; d: string }[],
        geoError: 'Unable to load Tamil Nadu district boundaries.',
      };
    }
  }, []);

  const metricStats = useMemo(() => {
    const entries = Object.values(statsByDistrict);
    const maxVolume = Math.max(1, ...entries.map((s) => s.count));
    const maxLoss = Math.max(1, ...entries.map((s) => s.lossInr));
    const maxUrgent = Math.max(1, ...entries.map((s) => s.urgentCount));
    const totalCases = entries.reduce((sum, s) => sum + s.count, 0);
    const totalLoss = entries.reduce((sum, s) => sum + s.lossInr, 0);
    const activeDistrictCount = entries.filter((s) => s.count > 0).length;
    return { maxVolume, maxLoss, maxUrgent, totalCases, totalLoss, activeDistrictCount };
  }, [statsByDistrict]);

  const getMetricValue = (districtName: string): number => {
    const st = statsByDistrict[districtName];
    if (!st) return 0;
    if (activeMetric === 'loss') return st.lossInr;
    if (activeMetric === 'urgent') return st.urgentCount;
    return st.count;
  };

  const getMetricMax = (): number => {
    if (activeMetric === 'loss') return metricStats.maxLoss;
    if (activeMetric === 'urgent') return metricStats.maxUrgent;
    return metricStats.maxVolume;
  };

  const getColorTier = (
    name: string
  ): { fill: string; textColor: string; tier: 'zero' | 'low' | 'medium' | 'high' | 'critical' } => {
    const val = getMetricValue(name);
    const maxVal = getMetricMax();
    const palette = activeMetric === 'urgent' ? URGENT_PALETTE : VOLUME_PALETTE;

    if (val <= 0) {
      return { fill: palette.zero, textColor: '#162620', tier: 'zero' };
    }
    const ratio = val / maxVal;
    if (ratio >= 0.8) {
      return { fill: palette.critical, textColor: '#FFFFFF', tier: 'critical' };
    }
    if (ratio >= 0.55) {
      return { fill: palette.high, textColor: '#FFFFFF', tier: 'high' };
    }
    if (ratio >= 0.3) {
      return { fill: palette.medium, textColor: '#FFFFFF', tier: 'medium' };
    }
    return { fill: palette.low, textColor: '#162620', tier: 'low' };
  };

  // Dynamic legend stops with actual numerical ranges
  const legendStops = useMemo(() => {
    const palette = activeMetric === 'urgent' ? URGENT_PALETTE : VOLUME_PALETTE;
    if (activeMetric === 'loss') {
      const m = metricStats.maxLoss;
      const b1 = Math.round(m * 0.3);
      const b2 = Math.round(m * 0.55);
      const b3 = Math.round(m * 0.8);
      return [
        { color: palette.zero, label: '₹0' },
        { color: palette.low, label: `≤ ${formatShortInr(b1)}` },
        { color: palette.medium, label: `${formatShortInr(b1)}–${formatShortInr(b2)}` },
        { color: palette.high, label: `${formatShortInr(b2)}–${formatShortInr(b3)}` },
        { color: palette.critical, label: `${formatShortInr(b3)}+` },
      ];
    }
    const maxN = activeMetric === 'urgent' ? metricStats.maxUrgent : metricStats.maxVolume;
    if (maxN <= 3) {
      return [
        { color: palette.zero, label: '0' },
        { color: palette.low, label: '1' },
        { color: palette.medium, label: '2' },
        { color: palette.critical, label: `${Math.max(3, maxN)}+` },
      ];
    }
    const t1 = Math.max(1, Math.round(maxN * 0.3));
    const t2 = Math.max(t1 + 1, Math.round(maxN * 0.55));
    const t3 = Math.max(t2 + 1, Math.round(maxN * 0.8));
    return [
      { color: palette.zero, label: '0' },
      { color: palette.low, label: `1–${t1}` },
      { color: palette.medium, label: `${t1 + 1}–${t2}` },
      { color: palette.high, label: `${t2 + 1}–${t3}` },
      { color: palette.critical, label: `${t3 + 1}+` },
    ];
  }, [activeMetric, metricStats]);

  // Smooth zoom & center onto any district's true geographic bounding box
  const focusOnDistrict = (districtName: string | null) => {
    onSelectDistrict(districtName);
    if (!districtName) {
      setView(DEFAULT_VIEW);
      return;
    }
    const geo = projectedDistricts.find((d) => d.name === districtName);
    if (!geo) return;

    const [[x0, y0], [x1, y1]] = geo.bounds;
    const bw = Math.max(20, x1 - x0);
    const bh = Math.max(20, y1 - y0);
    const targetScale = Math.max(1.55, Math.min(3.2, 0.42 / Math.max(bw / SVG_W, bh / SVG_H)));
    const midX = (x0 + x1) / 2;
    const midY = (y0 + y1) / 2;

    setView({
      scale: +targetScale.toFixed(2),
      tx: SVG_W / 2 - midX * targetScale,
      ty: SVG_H / 2 - midY * targetScale,
    });
  };

  const handleZoom = (delta: number) => {
    setView((prev) => {
      const nextScale = Math.max(0.92, Math.min(3.8, +(prev.scale + delta).toFixed(2)));
      if (nextScale <= 1.02 && delta < 0) return DEFAULT_VIEW;
      const ratio = nextScale / prev.scale;
      return {
        scale: nextScale,
        tx: SVG_W / 2 - (SVG_W / 2 - prev.tx) * ratio,
        ty: SVG_H / 2 - (SVG_H / 2 - prev.ty) * ratio,
      };
    });
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    dragRef.current = {
      x: e.clientX,
      y: e.clientY,
      tx: view.tx,
      ty: view.ty,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    if (!dragRef.current.moved) {
      if (Math.abs(dx) <= 4 && Math.abs(dy) <= 4) return;
      dragRef.current.moved = true;
      setIsDragging(true);
    }
    setView((prev) => ({
      ...prev,
      tx: dragRef.current!.tx + dx * 1.12,
      ty: dragRef.current!.ty + dy * 1.12,
    }));
  };

  const handlePointerUp = () => {
    window.setTimeout(() => {
      dragRef.current = null;
    }, 0);
    setIsDragging(false);
  };

  // Progressive readable district labels (full names where space permits; more revealed on zoom)
  const visibleLabels = useMemo(() => {
    const zoomedIn = view.scale >= 1.38 || isFullscreen;
    const ordered = [...projectedDistricts].sort((a, b) => {
      const score = (d: ProjectedDistrict) =>
        (d.name === selectedDistrict ? 2000 : 0) +
        (d.name === hoveredDistrict ? 1500 : 0) +
        (getMetricValue(d.name) > 0 ? 700 : 0) +
        (MAJOR_HUBS.has(d.name) ? 300 : 0) +
        d.area * 0.04;
      return score(b) - score(a);
    });

    const occupied: { x1: number; y1: number; x2: number; y2: number }[] = [];
    const accepted = new Map<string, string>();

    for (const d of ordered) {
      const isSelected = d.name === selectedDistrict;
      const isHovered = d.name === hoveredDistrict;
      const hasData = (statsByDistrict[d.name]?.count || 0) > 0;

      if (!zoomedIn && !isSelected && !isHovered && !hasData && !MAJOR_HUBS.has(d.name)) {
        continue;
      }

      // Prefer full district names wherever polygon width or zoom supports it
      const polyWidth = (d.bounds[1][0] - d.bounds[0][0]) * view.scale;
      const useFull = zoomedIn || isSelected || isHovered || polyWidth >= 42 || d.name.length <= 9;
      const text = useFull ? d.name : d.code;
      const fontSize = (isSelected || isHovered ? 9 : 8.2) / Math.max(1, view.scale * 0.58);
      const estW = text.length * fontSize * 0.6 + 8;
      const estH = fontSize + 5;
      const box = {
        x1: d.cx - estW / 2,
        y1: d.cy - estH / 2,
        x2: d.cx + estW / 2,
        y2: d.cy + estH / 2,
      };

      const collides = occupied.some(
        (o) => !(box.x2 < o.x1 || box.x1 > o.x2 || box.y2 < o.y1 || box.y1 > o.y2)
      );
      if (collides && !isSelected && !isHovered) continue;

      occupied.push(box);
      accepted.set(d.name, text);
    }

    return accepted;
  }, [projectedDistricts, view.scale, isFullscreen, selectedDistrict, hoveredDistrict, statsByDistrict, activeMetric]);

  const selectedGeo = selectedDistrict
    ? projectedDistricts.find((d) => d.name === selectedDistrict) || null
    : null;
  const selectedStat = selectedDistrict
    ? statsByDistrict[selectedDistrict] || { count: 0, lossInr: 0, urgentCount: 0 }
    : null;

  const renderToolbar = (expanded: boolean) => (
    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EDF1EE]">
      {/* Metric Segmented Switch */}
      <div
        role="group"
        aria-label="Tamil Nadu map metric"
        className="inline-flex items-center p-0.5 rounded-lg bg-[#EDF4EF] border border-[#C5D8CC]"
      >
        {(
          [
            { id: 'volume', label: 'Complaint Volume' },
            { id: 'loss', label: 'Reported Loss' },
            { id: 'urgent', label: 'Urgent Cases' },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setActiveMetric(m.id)}
            aria-pressed={activeMetric === m.id}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeMetric === m.id
                ? 'bg-[#174539] text-white shadow-xs'
                : 'text-[#326A54] hover:text-[#174539]'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Compact External Map Controls (Never Covering Geographic Regions) */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => handleZoom(0.38)}
          title="Zoom in"
          aria-label="Zoom in map"
          className="w-7 h-7 rounded-lg border border-[#DCE2DE] bg-white flex items-center justify-center text-[#252E2A] hover:border-[#174539] hover:text-[#174539] transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => handleZoom(-0.38)}
          title="Zoom out"
          aria-label="Zoom out map"
          className="w-7 h-7 rounded-lg border border-[#DCE2DE] bg-white flex items-center justify-center text-[#252E2A] hover:border-[#174539] hover:text-[#174539] transition-colors cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setView(DEFAULT_VIEW)}
          title="Fit Tamil Nadu to viewport"
          aria-label="Fit Tamil Nadu to viewport"
          className="w-7 h-7 rounded-lg border border-[#DCE2DE] bg-white flex items-center justify-center text-[#252E2A] hover:border-[#174539] hover:text-[#174539] transition-colors cursor-pointer"
        >
          <Scan className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => focusOnDistrict(null)}
          title="Reset selection and zoom"
          aria-label="Reset map selection and zoom"
          className="w-7 h-7 rounded-lg border border-[#DCE2DE] bg-white flex items-center justify-center text-[#252E2A] hover:border-[#174539] hover:text-[#174539] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setIsFullscreen((f) => !f)}
          title={expanded ? 'Exit fullscreen' : 'Open fullscreen map'}
          aria-label={expanded ? 'Exit fullscreen' : 'Open fullscreen map'}
          className="w-7 h-7 rounded-lg border border-[#DCE2DE] bg-white flex items-center justify-center text-[#252E2A] hover:border-[#174539] hover:text-[#174539] transition-colors cursor-pointer"
        >
          {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );

  const renderMapViewport = (expanded: boolean) => {
    if (geoError || projectedDistricts.length === 0) {
      return (
        <div
          style={{ backgroundColor: MAP_BG }}
          className={`relative w-full overflow-hidden border border-[#F1C5C5] rounded-xl flex items-center justify-center p-6 text-center ${
            expanded ? 'h-[62vh] min-h-[460px]' : 'h-[470px] sm:h-[520px]'
          }`}
          role="alert"
        >
          <div className="max-w-sm bg-white border border-[#F1C5C5] rounded-xl p-5 space-y-2 shadow-xs">
            <AlertTriangle className="w-6 h-6 text-[#B42318] mx-auto" />
            <p className="text-sm font-semibold text-[#252E2A]">
              Tamil Nadu Map Boundaries Unavailable
            </p>
            <p className="text-xs text-[#69756F]">
              {geoError || 'District boundary data failed geometry validation.'}
            </p>
          </div>
        </div>
      );
    }

    return (
      <div
        style={{ backgroundColor: MAP_BG }}
        className={`relative w-full overflow-hidden border border-[#C9D5D9] rounded-xl select-none ${
          expanded ? 'h-[62vh] min-h-[460px]' : 'h-[470px] sm:h-[520px]'
        }`}
      >
        {/* Pure, Unobstructed Geographic SVG Canvas (No dots, no watermarks, no hover popups) */}
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className={`w-full h-full ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onClick={() => {
            if (dragRef.current?.moved) return;
            if (selectedDistrict) focusOnDistrict(null);
          }}
          role="img"
          aria-label="Geographic Tamil Nadu 38-district choropleth map"
        >
        <defs>
          <filter id="tn-focus-shadow" x="-16%" y="-16%" width="132%" height="136%">
            <feDropShadow dx="0" dy="3.4" stdDeviation="3.4" floodColor="#123F32" floodOpacity="0.34" />
            <feDropShadow dx="0" dy="1" stdDeviation="1" floodColor="#0D2C23" floodOpacity="0.24" />
          </filter>
          <filter id="tn-hover-shadow" x="-12%" y="-12%" width="124%" height="128%">
            <feDropShadow dx="0" dy="1.4" stdDeviation="1.6" floodColor="#123F32" floodOpacity="0.2" />
          </filter>
        </defs>

        <motion.g
          animate={{ x: view.tx, y: view.ty, scale: view.scale }}
          transition={
            isDragging || prefersReducedMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 210, damping: 28, mass: 0.9 }
          }
          style={{ transformOrigin: '0px 0px' }}
        >
          {/* Subtle Authentic Surrounding Neighboring States Context */}
          <g aria-hidden="true" className="pointer-events-none">
            {surroundingPaths.map((ctx) => (
              <path
                key={ctx.name}
                d={ctx.d}
                fill={SURROUNDING_LAND}
                stroke={SURROUNDING_STROKE}
                strokeWidth={0.85 / Math.sqrt(view.scale)}
                strokeLinejoin="round"
              />
            ))}
          </g>

          {/* 38 Authentic Tamil Nadu Districts (Hovered & Selected rendered last for clean top borders & raised-layer depth) */}
          {[...projectedDistricts]
            .sort((a, b) => {
              const rank = (name: string) =>
                name === selectedDistrict ? 2 : name === hoveredDistrict ? 1 : 0;
              return rank(a.name) - rank(b.name);
            })
            .map((d) => {
              const isSelected = selectedDistrict === d.name;
              const isHovered = hoveredDistrict === d.name;
              const isDimmed = Boolean(selectedDistrict && !isSelected && !isHovered);
              const { fill, textColor } = getColorTier(d.name);
              const labelText = visibleLabels.get(d.name);

              const activeFill = isSelected
                ? activeMetric === 'urgent' && getMetricValue(d.name) > 0
                  ? '#991B1B'
                  : '#123F32'
                : fill;
              const activeTextColor = isSelected ? '#FFFFFF' : textColor;
              const liftOffset = prefersReducedMotion
                ? 0
                : isSelected
                  ? -2.8 / Math.sqrt(view.scale)
                  : isHovered
                    ? -0.9 / Math.sqrt(view.scale)
                    : 0;

              return (
                <g
                  key={d.name}
                  onMouseEnter={() => setHoveredDistrict(d.name)}
                  onMouseLeave={() => setHoveredDistrict(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (dragRef.current?.moved) return;
                    focusOnDistrict(isSelected ? null : d.name);
                  }}
                  style={{
                    opacity: isDimmed ? 0.36 : 1,
                    transform: `translateY(${liftOffset.toFixed(2)}px)`,
                    transition: prefersReducedMotion
                      ? 'opacity 120ms ease'
                      : 'opacity 200ms ease, transform 240ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                  filter={
                    isSelected
                      ? 'url(#tn-focus-shadow)'
                      : isHovered
                        ? 'url(#tn-hover-shadow)'
                        : undefined
                  }
                  className="cursor-pointer"
                >
                  <path
                    d={d.d}
                    fill={activeFill}
                    stroke={isSelected ? '#FFFFFF' : isHovered ? '#123F32' : '#EEF3F1'}
                    strokeWidth={
                      isSelected
                        ? 2.4 / Math.sqrt(view.scale)
                        : isHovered
                          ? 1.9 / Math.sqrt(view.scale)
                          : 0.95 / Math.sqrt(view.scale)
                    }
                    strokeLinejoin="round"
                    className="transition-colors duration-150"
                  />

                  {labelText && (
                    <text
                      x={d.name === 'Chennai' ? d.cx + 22 : d.cx}
                      y={d.name === 'Chennai' ? d.cy - 2 : d.cy}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={d.name === 'Chennai' && !isSelected ? '#162620' : activeTextColor}
                      stroke={
                        d.name === 'Chennai' && !isSelected
                          ? '#E8EEF0'
                          : activeTextColor === '#FFFFFF'
                            ? '#123F32'
                            : '#EDF4EF'
                      }
                      strokeWidth={2.2 / Math.max(1, view.scale * 0.6)}
                      paintOrder="stroke"
                      fontSize={
                        (isSelected || isHovered ? 9 : 8.1) / Math.max(1, view.scale * 0.58)
                      }
                      fontWeight={isSelected || isHovered || getMetricValue(d.name) > 0 ? 700 : 500}
                      className="pointer-events-none select-none"
                    >
                      {labelText}
                    </text>
                  )}
                </g>
              );
            })}
        </motion.g>
      </svg>
    </div>
    );
  };

  // Dedicated Information Panel BELOW the map (Never covers Tamil Nadu geography)
  const renderDedicatedDetailPanel = () => (
    <div className="mt-3 rounded-xl border border-[#DCE2DE] bg-white px-4 py-3">
      {selectedDistrict && selectedStat ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] text-[#69756F]">
              <span className="font-semibold text-[#174539]">{selectedDistrict} District</span>
              <span aria-hidden="true">·</span>
              <span>{selectedGeo?.region || 'Tamil Nadu'}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#326A54] font-medium">Command Centre Filtered</span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-data tabular-nums">
              <span className="text-[#252E2A]">
                Complaints: <strong className="text-[#174539]">{selectedStat.count}</strong>
              </span>
              <span className="text-[#252E2A]">
                Financial Loss: <strong>{formatInr(selectedStat.lossInr)}</strong>
              </span>
              <span className="text-[#252E2A]">
                Urgent Alerts:{' '}
                <strong
                  className={selectedStat.urgentCount > 0 ? 'text-[#B42318]' : 'text-[#252E2A]'}
                >
                  {selectedStat.urgentCount}
                </strong>
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => focusOnDistrict(null)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCE2DE] bg-[#F4F6F4] text-xs font-medium text-[#174539] hover:border-[#174539] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
          >
            <X className="w-3.5 h-3.5" />
            Clear Selection
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[#252E2A] font-medium">
            {hoveredDistrict
              ? `Highlighted: ${hoveredDistrict} District`
              : 'All 38 Tamil Nadu Districts'}
          </span>
          <span className="font-data tabular-nums text-[11px] text-[#69756F]">
            {metricStats.activeDistrictCount} active districts · {metricStats.totalCases} cases ·{' '}
            {formatShortInr(metricStats.totalLoss)} reported · Click any district to inspect
          </span>
        </div>
      )}
    </div>
  );

  // Compact Numerical Range Legend (explicitly distinguishing zero vs unavailable)
  const renderLegend = () => (
    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#55625B]">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 font-data tabular-nums">
        {legendStops.map((stop) => (
          <span key={stop.label} className="inline-flex items-center gap-1.5">
            <span
              style={{ backgroundColor: stop.color }}
              className="w-3.5 h-2.5 rounded-xs border border-[#9EB0A8]"
            />
            <span>{stop.label}</span>
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5 pl-2 border-l border-[#DCE2DE] text-[#69756F]">
          <span
            style={{ backgroundColor: UNAVAILABLE_FILL }}
            className="w-3.5 h-2.5 rounded-xs border border-[#B7C4C9]"
          />
          <span>Unavailable</span>
        </span>
      </div>
      <span className="font-data text-[10.5px] text-[#69756F]">
        Zoom {Math.round(view.scale * 100)}%
      </span>
    </div>
  );

  return (
    <div className="relative flex flex-col h-full">
      <div className="mb-3">
        <h3 className="font-editorial text-lg font-bold text-[#252E2A]">
          Tamil Nadu Geographic Intelligence
        </h3>
        <p className="text-xs text-[#69756F] mt-0.5">
          Hover a district to highlight boundaries · Click to inspect statistics and filter the
          Command Centre
        </p>
      </div>

      {renderToolbar(false)}

      <div className="mt-3 flex-1 flex flex-col">
        {isFullscreen ? (
          <div className="h-[470px] sm:h-[520px] rounded-xl border border-dashed border-[#C5D8CC] bg-[#E8EEF0] flex items-center justify-center text-xs text-[#55625B]">
            Tamil Nadu map is open in fullscreen view
          </div>
        ) : (
          renderMapViewport(false)
        )}
        {renderDedicatedDetailPanel()}
        {renderLegend()}
      </div>

      {/* Fullscreen Map Expansion */}
      <AnimatePresence>
        {isFullscreen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#252E2A]/35 p-4 sm:p-6 flex items-center justify-center"
            onClick={() => setIsFullscreen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.98, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 10 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-5xl bg-white border border-[#DCE2DE] rounded-2xl p-5 sm:p-6 shadow-2xl flex flex-col max-h-[92vh]"
            >
              <div className="flex items-center justify-between gap-3 pb-3 mb-3 border-b border-[#EDF1EE]">
                <div>
                  <h3 className="font-editorial text-xl font-bold text-[#252E2A]">
                    Tamil Nadu District Intelligence Map
                    {selectedDistrict ? ` — ${selectedDistrict}` : ''}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFullscreen(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE2DE] bg-[#F4F6F4] text-xs font-medium text-[#252E2A] hover:border-[#174539] hover:text-[#174539] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Close
                </button>
              </div>
              {renderToolbar(true)}
              <div className="mt-3 flex-1 flex flex-col min-h-0">
                {renderMapViewport(true)}
                {renderDedicatedDetailPanel()}
                {renderLegend()}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
