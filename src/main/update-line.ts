/** The one line shown while a waiting update installs at the start (A15 point 3). */
export const UPDATE_LINE: Record<string, string> = {
  en: "Updating Sahkarmi… about a minute",
  hi: "Sahkarmi अपडेट हो रहा है… लगभग एक मिनट",
  bn: "Sahkarmi আপডেট হচ্ছে… প্রায় এক মিনিট",
  ar: "يجري تحديث Sahkarmi… نحو دقيقة",
  de: "Sahkarmi wird aktualisiert… etwa eine Minute",
  es: "Actualizando Sahkarmi… un minuto aproximadamente",
  fr: "Mise à jour de Sahkarmi… environ une minute",
  he: "מעדכנים את Sahkarmi… כדקה",
  it: "Aggiornamento di Sahkarmi… circa un minuto",
  ja: "Sahkarmiを更新しています… 約1分",
  ko: "Sahkarmi 업데이트 중… 약 1분",
  nl: "Sahkarmi wordt bijgewerkt… ongeveer een minuut",
  pl: "Aktualizowanie Sahkarmi… około minuty",
  pt: "Atualizando o Sahkarmi… cerca de um minuto",
  ru: "Обновление Sahkarmi… около минуты",
  tr: "Sahkarmi güncelleniyor… yaklaşık bir dakika",
  zh: "正在更新 Sahkarmi… 大约一分钟",
};

/** A page with no script, bundle or network request. `language` may be a full locale. */
export function updateLineUrl(language: string): string {
  const short = language.slice(0, 2).toLowerCase();
  const code = short in UPDATE_LINE ? short : "en";
  const side = code === "ar" || code === "he" ? "rtl" : "ltr";
  const html = `<!doctype html><html lang="${code}" dir="${side}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<style>body{margin:0;height:100vh;display:grid;place-items:center;background:#fbf7f0;color:#1e2a5a;font:600 14px "Segoe UI","Nirmala UI",system-ui,sans-serif}</style>
</head><body>${UPDATE_LINE[code]}</body></html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}
