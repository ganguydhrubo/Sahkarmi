import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { BrowserWindow } from "electron";
import { DASHBOARD_EXTENSION } from "../shared/dashboard";
import { dashboardFilePage } from "./startup/app-schemes";

/** Prints a dashboard in a window that is never shown, with scripts off. One file per dashboard. */
export async function printDashboard(
  file: string,
  options: { folder: string; language?: string },
): Promise<string> {
  const page = await dashboardFilePage(file, { language: options.language, print: true });
  const name = `${basename(file).slice(0, -DASHBOARD_EXTENSION.length)}.pdf`;
  const target = join(options.folder, name);
  await mkdir(options.folder, { recursive: true });
  await writeFile(target, await pdfOf(page));
  return target;
}

/** A page of our own as a PDF, printed in a window that is never shown, with scripts off. */
export async function pdfOf(page: string): Promise<Buffer> {
  const temporary = await mkdtemp(join(tmpdir(), "sahkarmi-dashboard-"));
  const window = new BrowserWindow({
    show: false,
    webPreferences: { javascript: false, sandbox: true, contextIsolation: true },
  });
  try {
    const still = join(temporary, "page.html");
    await writeFile(still, page, "utf8");
    await window.loadFile(still);
    return await window.webContents.printToPDF({ printBackground: true, pageSize: "A4" });
  } finally {
    window.destroy();
    await rm(temporary, { recursive: true, force: true }).catch(() => undefined);
  }
}
