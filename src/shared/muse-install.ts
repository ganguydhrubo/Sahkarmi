/**
 * Meta's own Muse Code install commands and page (dev.meta.ai/docs/muse-code). Sahkarmi shows
 * them to the person and never runs them.
 */
export const MUSE_INSTALL_WINDOWS = "irm https://dev.meta.ai/install.ps1 | iex";
export const MUSE_INSTALL_UNIX = "curl -fsSL https://dev.meta.ai/install.sh | bash";
export const MUSE_DOCS_URL = "https://dev.meta.ai/docs/muse-code";

/** Why Connect stopped: Muse Code is missing, or only a script launcher is there (Windows). */
export const MUSE_NOT_INSTALLED =
  "Muse Code is not installed on this computer. Install it yourself from Meta's page (dev.meta.ai/docs/muse-code), then click Connect again.";
export const MUSE_SHIM_ONLY =
  "Muse Code is installed here only as a script launcher, which Sahkarmi cannot start safely on Windows. Install it with Meta's own installer from dev.meta.ai/docs/muse-code (it puts muse.exe on your path), then click Connect again.";
