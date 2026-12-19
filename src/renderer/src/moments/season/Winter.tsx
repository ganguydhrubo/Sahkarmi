import { createUniqueId, For, Show } from "solid-js";

const white = "var(--surface-1)";
const ink = "var(--brand-indigo)";
const orange = "var(--brand-saffron)";
const gold = "var(--brand-turmeric)";
const red = "var(--brand-sindoor)";
const peach = "var(--paper-active)";

export function Lights() {
  const id = createUniqueId();
  return (
    <svg class="sb-wire" aria-hidden="true" width="1800" height="34" fill="none">
      <defs>
        <g id={id}>
          <path d="M0 -2Q100 34 200 -2" stroke="currentColor" opacity=".55" stroke-width="1.25" />
          <For each={[orange, gold, "var(--brand-leaf)", red, gold, orange, "var(--brand-leaf)"]}>
            {(color, i) => {
              const x = 15 + i() * 28;
              return (
                <g
                  transform={`translate(${x} ${-2 + 0.0018 * x * (200 - x)}) rotate(${(x - 100) * 0.18})`}
                >
                  <path d="M0 0v5" stroke="currentColor" stroke-width="1.5" />
                  <rect x="-2.4" y="3" rx="1" width="4.8" height="4" fill="currentColor" />
                  <g class={`sb-bulb sb-b${i() % 3}`} fill={color}>
                    <circle cy="10" r="11" opacity=".12" />
                    <path d="M-2 6C-10 17 10 20 2 6Z" stroke={color} />
                    <ellipse cy="11" rx="1.5" ry="2.5" fill="var(--paper-hero)" />
                  </g>
                </g>
              );
            }}
          </For>
        </g>
      </defs>
      <For each={Array.from({ length: 9 }, (_, i) => i * 200)}>
        {(x) => <use href={`#${id}`} x={x} />}
      </For>
    </svg>
  );
}

export function Hills(props: { front?: boolean }) {
  const id = createUniqueId();
  return (
    <svg
      aria-hidden="true"
      class={props.front ? "sb-near" : "sb-far"}
      viewBox="0 0 1440 220"
      preserveAspectRatio="none"
      fill={white}
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stop-color={white} />
          <stop offset="1" stop-color="var(--paper-icon-bg)" />
        </linearGradient>
      </defs>
      <Show
        when={props.front}
        fallback={
          <>
            <path
              d="M0 162Q124 152 244 185T619 174T934 140Q1020 150 1094 123Q1278 58 1440 131V220H0Z"
              fill="currentColor"
              opacity=".46"
            />
            <path
              d="M0 182C212 157 262 263 620 193S980 189 1104 175S1311 85 1440 107V220H0Z"
              fill={`url(#${id})`}
              opacity=".81"
            />
            <path
              d="M0 195Q240 253 514 205C747 166 839 227 1030 169Q1283 93 1440 162V220H0Z"
              fill={`url(#${id})`}
            />
            <path
              d="M751 211Q1082 113 1233 155T1440 148V220H751Z"
              fill="var(--text-secondary)"
              opacity=".075"
            />
            <path
              d="M630 220C784 209 934 179 1054 178Q1320 174 1440 136V220Z"
              fill={`url(#${id})`}
            />
          </>
        }
      >
        <path
          d="M0 174C99 179 148 210 310 207S521 186 702 206S1100 228 1259 193Q1372 170 1440 177V220H0Z"
          fill={`url(#${id})`}
        />
        <path d="M0 206Q65 189 189 211T440 220H0ZM953 220Q1085 191 1197 202T1440 188V220Z" />
      </Show>
    </svg>
  );
}

export function Santa(props: { peek?: boolean }) {
  return (
    <svg
      viewBox="0 0 156 94"
      class={props.peek ? "sb-peek" : "sb-sleigh"}
      fill={white}
      aria-hidden="true"
    >
      <g transform="translate(8 -1)">
        <path
          d="M7 59Q-5 38 29 28L21 19L30 20L36 14L43 18L37 28Q59 30 61 59"
          fill="var(--brand-leaf)"
        />
        <path d="M30 28l9-1" stroke={gold} stroke-width="4" stroke-linecap="round" />
        <path d="M44 68Q44 36 71 37Q100 40 100 69Z" fill={red} />
        <g class="sb-wave">
          <path
            d="M84 55Q102 57 111 33"
            fill="none"
            stroke={red}
            stroke-width="13"
            stroke-linecap="round"
          />
          <path d="M104 36q-6-12-1-12l3 3q2-15 9-10q9 5 0 21Z" fill="var(--brand-leaf)" />
          <path d="M102 34l14 5" stroke={white} stroke-width="7" stroke-linecap="round" />
        </g>
        <path d="M51 30Q44 46 56 54Q68 68 87 54Q103 47 94 29Z" />
        <ellipse cx="74" cy="33" rx="20" ry="14" fill={peach} />
        <path d="M48 25Q31 12 26 22Q50-14 75 6Q87 10 93 25Z" fill={red} />
        <path
          d="M54 24Q75 16 94 25"
          stroke={white}
          stroke-width="10"
          stroke-linecap="round"
          fill="none"
        />
        <circle cx="26" cy="21" r="7" />
        <g fill={ink}>
          <circle cx="69" cy="32" r="2" />
          <circle cx="86" cy="32" r="2" />
          <ellipse cx="78" cy="44" rx="5" ry="6" />
        </g>
        <path d="M77 37q-7-4-18 8q12 3 18-3q7 6 19 1q-11-10-19-6Z" />
        <ellipse cx="78" cy="37" rx="5" ry="4" fill={orange} />
      </g>
      <Show when={!props.peek}>
        <path
          d="M44 74l-4 12m65-12 3 12M12 87h111q33 0 24-17q-6-7-12 1"
          stroke={gold}
          stroke-width="4"
          stroke-linecap="round"
          fill="none"
        />
        <path d="M6 48Q29 46 47 58Q94 72 123 52L132 52Q127 77 109 79H42Q22 78 17 58Z" fill={red} />
        <path
          d="M6 48Q29 46 47 58Q94 72 123 52H134"
          fill="none"
          stroke={gold}
          stroke-width="5"
          stroke-linecap="round"
        />
        <path d="M32 61q48 19 89 2q-8 14-48 13T32 61" fill={orange} />
        <path d="M77 59l2 7l7 2l-7 2l-2 7l-3-7l-7-2l7-2Z" />
      </Show>
    </svg>
  );
}

export function Snowman(props: { sign: string; party: boolean }) {
  const id = createUniqueId();
  return (
    <svg viewBox="0 0 194 186" class="sb-man" aria-hidden="true" fill={white}>
      <defs>
        <radialGradient id={id} cx=".36" cy=".28" r=".71">
          <stop stop-color={white} />
          <stop offset=".6" stop-color="var(--paper-home)" />
          <stop offset="1" stop-color="var(--paper-icon-bg)" />
        </radialGradient>
      </defs>
      <ellipse cx="103" cy="174" rx="62" ry="7" fill={ink} opacity=".1" />
      <g class="sb-body">
        <g fill="none" stroke={ink} stroke-width="4.5" stroke-linecap="round">
          <path d="M74 124Q48 120 31 105M43 115l-2-14M135 123q24-11 31-32m-8 15l16-4" />
        </g>
        <g fill={`url(#${id})`} stroke="var(--paper-icon-bg)" stroke-width="1.5">
          <path d="M103 88C53 88 35 165 85 173Q132 183 146 156C156 130 137 89 103 88Z" />
          <ellipse cx="101" cy="73" rx="39" ry="35" />
        </g>
        <g fill={ink}>
          <circle cx="98" cy="130" r="4.3" />
          <circle cx="99" cy="149" r="4.3" />
        </g>
        <g fill={orange}>
          <path d="M120 102Q133 105 138 116Q145 137 165 126L170 142Q134 160 123 111Z" fill={red} />
          <path d="M114 101Q128 109 126 122L122 151L104 148L109 109Z" />
          <path d="M111 135l12 2M108 142l14 2" stroke={peach} stroke-width="3" />
          <path d="M69 91Q97 105 133 91Q142 98 135 108Q105 120 69 106Q62 98 69 91Z" />
          <path
            d="M71 94Q103 108 131 95"
            fill="none"
            stroke={peach}
            stroke-width="2"
            opacity=".6"
          />
        </g>
        <g class="sb-blink" fill={ink}>
          <ellipse cx="82" cy="69" rx="3.4" ry="4.6" />
          <ellipse cx="109" cy="69" rx="3.4" ry="4.6" />
        </g>
        <g fill={orange} opacity=".32">
          <ellipse cx="76" cy="79" rx="7" ry="4" />
          <ellipse cx="118" cy="79" rx="7" ry="4" />
        </g>
        <path d="M90 72l-19 6l21 3q8-3-2-9" fill={orange} />
        <path
          d="M89 85q9 8 17-3"
          stroke={ink}
          stroke-width="2.6"
          fill="none"
          stroke-linecap="round"
        />
        <g class="sb-hat">
          <Show
            when={props.party}
            fallback={
              <g transform="rotate(9 106 47)">
                <rect x="79" y="9" width="58" height="40" fill={ink} rx="7" />
                <path d="M79 30h58v12H79Z" fill={orange} />
                <rect x="62" y="41" rx="6" width="91" height="11" fill={ink} />
                <path d="M79 15Q78 3 96 6Q105 1 116 6Q134 5 136 15Q120 10 111 15T79 15" />
                <path d="M86 18v10" stroke={white} stroke-width="4" opacity=".22" />
              </g>
            }
          >
            <path d="M72 44L120 4L136 49Q109 40 72 44Z" fill={orange} />
            <path d="M88 31l45 8l-3-9l-33-6M106 16l20 4l-3-8l-10-1" fill={gold} />
            <path
              d="M72 44Q101 39 135 50"
              stroke={ink}
              stroke-width="7"
              stroke-linecap="round"
              fill="none"
            />
            <circle cx="120" cy="6" r="6" fill={gold} />
          </Show>
        </g>
        <Show when={props.sign}>
          <g transform="rotate(-8 36 112)">
            <rect x="33" y="74" width="6" height="58" rx="3" fill={ink} />
            <rect
              x="5"
              y="57"
              width="60"
              height="33"
              rx="8"
              fill={ink}
              stroke={gold}
              stroke-width="2"
            />
            <text
              x="35"
              y="80"
              text-anchor="middle"
              font-size="19"
              font-weight="750"
              direction="ltr"
            >
              {props.sign}
            </text>
            <circle cx="36" cy="112" r="7" fill={orange} />
          </g>
        </Show>
      </g>
    </svg>
  );
}
