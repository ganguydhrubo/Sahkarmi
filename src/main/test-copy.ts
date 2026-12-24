import type { Shell } from "electron";

type Opens = Pick<Shell, "openExternal" | "openPath" | "showItemInFolder">;

/**
 * Release tests press every button of a hidden test copy. Its links and folders would open in the
 * person's own browser and Explorer, on their screen, so with SAHKARMI_TEST_NOTHING_OPENS=1 (and
 * only on a separate test profile) they are written in the log instead. Unset in normal use.
 */
export function holdOpens(
  shell: Opens,
  env: NodeJS.ProcessEnv,
  log: (what: string, target: string) => void,
): boolean {
  if (env.SAHKARMI_TEST_NOTHING_OPENS !== "1" || !env.SAHKARMI_TEST_USER_DATA?.trim()) return false;
  shell.openExternal = async (url) => log("link", url);
  shell.openPath = async (path) => {
    log("path", path);
    return "";
  };
  shell.showItemInFolder = (path) => log("folder", path);
  return true;
}
