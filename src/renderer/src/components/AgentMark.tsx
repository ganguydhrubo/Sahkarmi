import type { BotAvatarColor, BotAvatarShape } from "../../../shared/ipc";

/** The seven colour roles of one scheme. `shadow` is kept for future depth effects. */
interface MarkPalette {
  light: string;
  mid: string;
  dark: string;
  shadow: string;
  eye: string;
  gem: string;
  visor: string;
}

const NAVY_VISOR = "#0f172a";

const PALETTES: Record<BotAvatarColor, MarkPalette> = {
  orange: {
    light: "#fed7aa",
    mid: "#f97316",
    dark: "#c2410c",
    shadow: "#431407",
    eye: "#38bdf8",
    gem: "#f59e0b",
    visor: NAVY_VISOR,
  },
  blue: {
    light: "#bfdbfe",
    mid: "#2563eb",
    dark: "#1d4ed8",
    shadow: "#172554",
    eye: "#67e8f9",
    gem: "#3b82f6",
    visor: NAVY_VISOR,
  },
  green: {
    light: "#bbf7d0",
    mid: "#16a34a",
    dark: "#15803d",
    shadow: "#052e16",
    eye: "#2dd4bf",
    gem: "#22c55e",
    visor: NAVY_VISOR,
  },
  yellow: {
    light: "#fef08a",
    mid: "#eab308",
    dark: "#a16207",
    shadow: "#422006",
    eye: "#38bdf8",
    gem: "#facc15",
    visor: NAVY_VISOR,
  },
  cyan: {
    light: "#a5f3fc",
    mid: "#06b6d4",
    dark: "#0e7490",
    shadow: "#083344",
    eye: "#67e8f9",
    gem: "#0891b2",
    visor: NAVY_VISOR,
  },
  violet: {
    light: "#ddd6fe",
    mid: "#9333ea",
    dark: "#6b21a8",
    shadow: "#3b0764",
    eye: "#e879f9",
    gem: "#a855f7",
    visor: NAVY_VISOR,
  },
  magenta: {
    light: "#fbcfe8",
    mid: "#db2777",
    dark: "#9d174d",
    shadow: "#500724",
    eye: "#fb7185",
    gem: "#ec4899",
    visor: NAVY_VISOR,
  },
  red: {
    light: "#fecaca",
    mid: "#dc2626",
    dark: "#991b1b",
    shadow: "#450a0a",
    eye: "#fde047",
    gem: "#ef4444",
    visor: NAVY_VISOR,
  },
  brown: {
    light: "#fef3c7",
    mid: "#b45309",
    dark: "#78350f",
    shadow: "#451a03",
    eye: "#38bdf8",
    gem: "#fb923c",
    visor: NAVY_VISOR,
  },
  black: {
    light: "#94a3b8",
    mid: "#334155",
    dark: "#0f172a",
    shadow: "#020617",
    eye: "#38bdf8",
    gem: "#f97316",
    visor: "#020617",
  },
  gray: {
    light: "#f1f5f9",
    mid: "#94a3b8",
    dark: "#64748b",
    shadow: "#1e293b",
    eye: "#38bdf8",
    gem: "#cbd5e1",
    visor: NAVY_VISOR,
  },
};

/** Head silhouettes, each drawn in a 100 by 100 box. */
const OUTLINES: Record<BotAvatarShape, string> = {
  blob: "M50 4 C75 3 96 21 96 47 C97 73 78 96 52 96 C25 97 4 79 5 52 C5 25 24 5 50 4 Z",
  pebble: "M4 50 A46 45 0 0 1 96 50 A46 45 0 0 1 4 50 Z",
  squircle: "M28 4 H72 Q96 4 96 28 V72 Q96 96 72 96 H28 Q4 96 4 72 V28 Q4 4 28 4 Z",
  tablet: "M37 3 H63 Q93 3 93 33 V67 Q93 97 63 97 H37 Q7 97 7 67 V33 Q7 3 37 3 Z",
  wedge: "M45 9 Q50 1 55 9 L94 78 Q98 91 84 93 Q50 98 16 93 Q2 91 6 78 Z",
  hex: "M27 3 H73 L97 27 V73 L73 97 H27 L3 73 V27 Z",
  cloud:
    "M23.6 87.4 A17.6 17.6 0 0 1 8.2 61 A18.7 18.7 0 0 1 17 32.4 A16.5 16.5 0 0 1 36.8 12.6 A15.4 15.4 0 0 1 63.2 12.6 A16.5 16.5 0 0 1 83 32.4 A18.7 18.7 0 0 1 91.8 61 A17.6 17.6 0 0 1 76.4 87.4 A28.6 15.4 0 0 1 23.6 87.4 Z",
  teardrop: "M50 4 C60 20 96 40 96 62 A46 34 0 0 1 4 62 C4 40 40 20 50 4 Z",
};

/** Ear placement: tucked behind the head, except on the wedge whose sides slope inward. */
interface EarLayout {
  x: number;
  width: number;
  dot: number;
}
const TUCKED_EARS: EarLayout = { x: 6, width: 8, dot: 10 };
const WEDGE_EARS: EarLayout = { x: 3, width: 18, dot: 7.5 };

const ANTENNA_GREY = "#94a3b8";
const EAR_SLATE = "#334155";
const WHITE = "#ffffff";
const CHEEK_ROSE = "#fb7185";

interface AgentMarkProps {
  shape?: BotAvatarShape;
  color?: BotAvatarColor;
}

/** A small glossy robot head: the drawn face of a coworker. */
export function AgentMark(props: AgentMarkProps) {
  const shapeName = (): BotAvatarShape => {
    const wanted = props.shape ?? "blob";
    return wanted in OUTLINES ? wanted : "blob";
  };
  const colorName = (): BotAvatarColor => {
    const wanted = props.color ?? "orange";
    return wanted in PALETTES ? wanted : "orange";
  };
  const palette = () => PALETTES[colorName()];
  const ears = () => (shapeName() === "wedge" ? WEDGE_EARS : TUCKED_EARS);
  const gradientId = () => `agent-mark-glow-${shapeName()}-${colorName()}`;

  return (
    <svg class="agent-mark agent-mark-3d" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <radialGradient id={gradientId()} cx="34%" cy="32%" r="70%">
          <stop offset="0" stop-color={WHITE} stop-opacity="0.85" />
          <stop offset="0.28" stop-color={palette().light} />
          <stop offset="0.66" stop-color={palette().mid} />
          <stop offset="1" stop-color={palette().dark} />
        </radialGradient>
      </defs>

      <line
        class="agent-mark__antenna"
        x1="50"
        y1="22"
        x2="50"
        y2="3"
        stroke={ANTENNA_GREY}
        stroke-width="3"
        stroke-linecap="round"
      />

      <g class="agent-mark__ears">
        <rect x={ears().x} y="44" width={ears().width} height="20" rx="4" fill={EAR_SLATE} />
        <rect
          x={100 - ears().x - ears().width}
          y="44"
          width={ears().width}
          height="20"
          rx="4"
          fill={EAR_SLATE}
        />
        <circle cx={ears().dot} cy="54" r="1.6" fill={palette().light} />
        <circle cx={100 - ears().dot} cy="54" r="1.6" fill={palette().light} />
      </g>

      <path
        class="agent-mark__head-3d"
        d={OUTLINES[shapeName()]}
        fill={`url(#${gradientId()})`}
        stroke={palette().dark}
        stroke-width="1.5"
      />

      {/* The gem sits in front of the head so no silhouette can hide it. */}
      <circle class="agent-mark__gem" cx="50" cy="2.5" r="3.6" fill={palette().gem} />
      <circle cx="48.9" cy="1.4" r="1.1" fill={WHITE} />

      <ellipse
        cx="35"
        cy="27"
        rx="13"
        ry="7"
        transform="rotate(-24 35 27)"
        fill={WHITE}
        fill-opacity="0.45"
      />

      <rect
        class="agent-mark__visor"
        x="27.5"
        y="38"
        width="45"
        height="25"
        rx="12.5"
        fill={palette().visor}
        stroke={palette().eye}
        stroke-width="1"
      />

      <g class="agent-mark__eyes">
        <ellipse cx="40.5" cy="49" rx="4.3" ry="6.2" fill={palette().eye} />
        <ellipse cx="59.5" cy="49" rx="4.3" ry="6.2" fill={palette().eye} />
        <circle cx="39" cy="46.4" r="1.5" fill={WHITE} />
        <circle cx="58" cy="46.4" r="1.5" fill={WHITE} />
        <circle cx="42" cy="51.8" r="0.8" fill={WHITE} fill-opacity="0.6" />
        <circle cx="61" cy="51.8" r="0.8" fill={WHITE} fill-opacity="0.6" />
      </g>

      <ellipse cx="33.5" cy="57" rx="3.4" ry="1.9" fill={CHEEK_ROSE} fill-opacity="0.42" />
      <ellipse cx="66.5" cy="57" rx="3.4" ry="1.9" fill={CHEEK_ROSE} fill-opacity="0.42" />

      <path
        d="M45.5 56.5 Q50 60.5 54.5 56.5"
        fill="none"
        stroke={WHITE}
        stroke-width="1.8"
        stroke-linecap="round"
      />
    </svg>
  );
}
