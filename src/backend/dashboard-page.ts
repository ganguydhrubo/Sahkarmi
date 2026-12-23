import type { Dashboard, DashboardPart } from "../shared/dashboard";

/**
 * Draws a dashboard file as one still page: no script, no address, nothing loaded. The same page
 * is shown in the preview pane and printed to PDF.
 */

/** Checked for colour blindness on white; every chart also has a legend and its numbers below. */
const COLORS = ["#3b5bb5", "#d9661f", "#1f9a8a", "#a5528f"];
const CHART = 640;

/** Updated {time} | From | Numbers | No value */
const WORDS: Record<string, [updated: string, from: string, numbers: string]> = {
  en: ["Last updated", "From", "Show the numbers"],
  hi: ["आखिरी बार अपडेट", "स्रोत", "संख्याएँ दिखाएँ"],
  bn: ["শেষ আপডেট", "যেখান থেকে", "সংখ্যাগুলো দেখুন"],
  ar: ["آخر تحديث", "المصدر", "عرض الأرقام"],
  de: ["Zuletzt aktualisiert", "Quelle", "Zahlen anzeigen"],
  es: ["Última actualización", "Fuente", "Ver los números"],
  fr: ["Dernière mise à jour", "Source", "Voir les chiffres"],
  he: ["עודכן לאחרונה", "מקור", "הצגת המספרים"],
  it: ["Ultimo aggiornamento", "Fonte", "Mostra i numeri"],
  ja: ["最終更新", "出典", "数値を表示"],
  ko: ["마지막 업데이트", "출처", "숫자 보기"],
  nl: ["Laatst bijgewerkt", "Bron", "Toon de cijfers"],
  pl: ["Ostatnia aktualizacja", "Źródło", "Pokaż liczby"],
  pt: ["Última atualização", "Fonte", "Mostrar os números"],
  ru: ["Обновлено", "Источник", "Показать числа"],
  tr: ["Son güncelleme", "Kaynak", "Sayıları göster"],
  zh: ["最后更新", "来源", "显示数字"],
};
export const DASHBOARD_LANGUAGES = Object.keys(WORDS);

const safe = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? "",
  );

export function dashboardPage(
  dashboard: Dashboard,
  options: { language?: string; updatedAt: Date; print?: boolean },
): string {
  const language = options.language && WORDS[options.language] ? options.language : "en";
  const [updated, from, numbers] = WORDS[language];
  const format = new Intl.NumberFormat(language, { maximumFractionDigits: 2 });
  const compact = new Intl.NumberFormat(language, {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  const time = new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(options.updatedAt);
  const part = (item: DashboardPart) => {
    const heading = item.title ? `<h2>${safe(item.title)}</h2>` : "";
    if (item.kind === "text") {
      return `<section>${heading}<p class="text">${safe(item.text)}</p></section>`;
    }
    if (item.kind === "table") {
      return `<section>${heading}${table(item.columns, item.rows)}</section>`;
    }
    const show = (value: number | null) =>
      value === null
        ? "–"
        : `${format.format(value)}${/^[\p{L}]/u.test(item.unit) ? " " : ""}${item.unit}`;
    const chart = item.kind === "bars" ? bars(item, show) : line(item, show, compact);
    const legend =
      item.series.length > 1
        ? `<p class="legend">${item.series
            .map(
              (series, index) =>
                `<span><i style="background:${COLORS[index]}"></i>${safe(series.name)}</span>`,
            )
            .join("")}</p>`
        : "";
    // One set of bars already carries each number; a line or more sets keep a table beside it.
    const data =
      item.kind === "bars" && item.series.length === 1
        ? ""
        : `<details${options.print ? " open" : ""}><summary>${numbers}</summary>${table(
            ["", ...item.series.map((series) => series.name)],
            item.labels.map((label, row) => [
              label,
              ...item.series.map((series) => show(series.values[row])),
            ]),
          )}</details>`;
    return `<section>${heading}${legend}${chart}${data}</section>`;
  };
  const tiles = dashboard.numbers
    .map(
      (number) =>
        `<div class="tile"><small>${safe(number.label)}</small><strong><bdi>${safe(number.value)}</bdi></strong>${
          number.note ? `<span><bdi>${safe(number.note)}</bdi></span>` : ""
        }</div>`,
    )
    .join("");
  const rtl = language === "ar" || language === "he";
  return `<!doctype html><html lang="${language}" dir="${rtl ? "rtl" : "ltr"}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${safe(dashboard.title)}</title><style>${STYLE}</style></head><body><header><h1>${safe(dashboard.title)}</h1><p>${updated}: ${safe(time)}${
    dashboard.sources.length ? ` · ${from}: ${safe(dashboard.sources.join(", "))}` : ""
  }</p></header>${tiles ? `<div class="tiles">${tiles}</div>` : ""}${dashboard.parts.map(part).join("")}</body></html>`;
}

const STYLE = `*{box-sizing:border-box}body{margin:0;padding:20px;background:#fff;color:#1e2a5a;font:14px/1.5 "Inter Variable","Segoe UI","Nirmala UI",system-ui,sans-serif}h1{font-size:22px;line-height:1.25;margin:0}h2{font-size:16px;margin:0 0 8px}header p,small,.tile span,summary,.legend{color:#5e6a8f}header p{margin:4px 0 0}.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px;margin-top:20px}.tile{border:1px solid #e3e6ef;border-radius:12px;padding:12px;overflow-wrap:anywhere}.tile small,.tile span,.tile strong{display:block}.tile strong{font-size:24px;line-height:1.3}section{margin-top:28px;break-inside:avoid}.text{white-space:pre-wrap;margin:0}.wrap{overflow-x:auto}table{border-collapse:collapse;width:100%}th,td{text-align:start;padding:6px 8px;border-bottom:1px solid #e3e6ef;font-variant-numeric:tabular-nums}th{color:#5e6a8f;font-weight:600}svg{display:block;width:100%;min-width:480px;height:auto;max-width:760px}svg text{fill:#5e6a8f;font-size:12px}svg .value{fill:#1e2a5a}.bar{display:grid;grid-template-columns:minmax(70px,30%) minmax(0,1fr);gap:4px 12px;align-items:center;max-width:760px}.bar>b{font-weight:400;overflow-wrap:anywhere}.bar p{margin:2px 0;display:flex;align-items:center;gap:8px}.bar i{display:block;height:16px;flex:none;border-start-end-radius:4px;border-end-end-radius:4px;print-color-adjust:exact}.bar .minus{opacity:.55}.legend{display:flex;flex-wrap:wrap;gap:4px 16px;margin:0 0 8px}.legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-inline-end:6px;print-color-adjust:exact}details{margin-top:8px}summary{cursor:pointer}`;

function table(columns: string[], rows: string[][]): string {
  const cells = (tag: string, row: string[]) =>
    row.map((cell) => `<${tag}><bdi>${safe(cell)}</bdi></${tag}>`).join("");
  return `<div class="wrap"><table><thead><tr>${cells("th", columns)}</tr></thead><tbody>${rows
    .map((row) => `<tr>${cells("td", row)}</tr>`)
    .join("")}</tbody></table></div>`;
}

type Chart = Extract<DashboardPart, { kind: "bars" | "line" }>;

/** Bars from one start; the number stands at each end. A value below zero is paler. */
function bars(item: Chart, show: (value: number | null) => string): string {
  const most = Math.max(
    ...item.series.flatMap((series) => series.values.map((value) => Math.abs(value ?? 0))),
    Number.MIN_VALUE,
  );
  const rows = item.labels.map((label, row) => {
    const drawn = item.series.map((series, index) => {
      const value = series.values[row];
      const width = value === null ? 0 : (Math.abs(value) / most) * 72;
      return `<p title="${safe(`${label} · ${series.name}: ${show(value)}`)}"><i${
        (value ?? 0) < 0 ? ' class="minus"' : ""
      } style="width:${width.toFixed(2)}%;background:${COLORS[index]}"></i><bdi>${safe(show(value))}</bdi></p>`;
    });
    return `<b>${safe(label)}</b><div>${drawn.join("")}</div>`;
  });
  return `<div class="bar">${rows.join("")}</div>`;
}

/** Clean steps for the scale: 1, 2 or 5 times a power of ten. */
export function scaleSteps(low: number, high: number): number[] {
  const from = Math.min(0, low);
  const to = Math.max(0, high) === from ? from + 1 : Math.max(0, high);
  const rough = (to - from) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((times) => times * power).find((size) => size >= rough) ?? rough;
  const steps: number[] = [];
  for (let at = Math.floor(from / step); at <= Math.ceil(to / step); at += 1) {
    steps.push(Number((at * step).toPrecision(12)));
  }
  return steps;
}

function line(
  item: Chart,
  show: (value: number | null) => string,
  compact: Intl.NumberFormat,
): string {
  const all = item.series.flatMap((series) => series.values.filter((value) => value !== null));
  const steps = scaleSteps(Math.min(...all, 0), Math.max(...all, 0));
  const [low, high] = [steps[0], steps[steps.length - 1]];
  const height = 240;
  const box = { left: 52, right: CHART - 16, top: 12, bottom: height - 28 };
  const x = (index: number) =>
    item.labels.length === 1
      ? (box.left + box.right) / 2
      : box.left + (index / (item.labels.length - 1)) * (box.right - box.left);
  const y = (value: number) => box.bottom - ((value - low) / (high - low)) * (box.bottom - box.top);
  const grid = steps
    .map(
      (step) =>
        `<line x1="${box.left}" x2="${box.right}" y1="${y(step).toFixed(1)}" y2="${y(step).toFixed(1)}" stroke="#e3e6ef"/><text x="${box.left - 8}" y="${(y(step) + 4).toFixed(1)}" text-anchor="end">${safe(compact.format(step))}</text>`,
    )
    .join("");
  // At most six words under the line, the first and the last always among them.
  const every = Math.max(1, Math.ceil((item.labels.length - 1) / 5));
  const last = item.labels.length - 1;
  const names = item.labels
    .map((label, index) => {
      const shown = index === last || (index % every === 0 && last - index >= every);
      if (!shown) return "";
      const anchor =
        last > 0 && index === last ? "end" : index === 0 && last > 0 ? "start" : "middle";
      const short = label.length > 14 ? `${label.slice(0, 13)}…` : label;
      return `<text x="${x(index).toFixed(1)}" y="${height - 8}" text-anchor="${anchor}">${safe(short)}</text>`;
    })
    .join("");
  const lines = item.series
    .map((series, number) => {
      let pen = false;
      const path = series.values
        .map((value, index) => {
          // A missing value leaves a gap: the line never invents the way across.
          if (value === null) {
            pen = false;
            return "";
          }
          const move = pen ? "L" : "M";
          pen = true;
          return `${move}${x(index).toFixed(1)} ${y(value).toFixed(1)}`;
        })
        .join("");
      const dots = series.values
        .map((value, index) =>
          value === null
            ? ""
            : `<g><title>${safe(`${item.labels[index]} · ${series.name}: ${show(value)}`)}</title><circle cx="${x(index).toFixed(1)}" cy="${y(value).toFixed(1)}" r="10" fill="transparent"/><circle cx="${x(index).toFixed(1)}" cy="${y(value).toFixed(1)}" r="${item.labels.length > 40 ? 0 : 4}" fill="${COLORS[number]}" stroke="#fff" stroke-width="2"/></g>`,
        )
        .join("");
      return `<path d="${path}" fill="none" stroke="${COLORS[number]}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${dots}`;
    })
    .join("");
  return `<div class="wrap"><svg viewBox="0 0 ${CHART} ${height}" role="img" aria-label="${safe(item.title || item.series[0].name)}" direction="ltr">${grid}${names}${lines}</svg></div>`;
}
