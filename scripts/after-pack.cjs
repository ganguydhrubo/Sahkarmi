// electron-builder afterPack hook (A7b). Electron's folder carries LICENSES.chromium.html beside
// the program, and the package also ships it under resources/licenses, where the package checks
// look for it. The licence must ship, once: the copy beside the program (about 20 MB) is removed
// only when the one under resources/licenses is there.
const { existsSync, rmSync } = require("node:fs");
const { join } = require("node:path");

function dropSecondChromiumLicence(appOutDir) {
  const kept = join(appOutDir, "resources", "licenses", "LICENSES.chromium.html");
  const second = join(appOutDir, "LICENSES.chromium.html");
  if (!existsSync(kept) || !existsSync(second)) return false;
  rmSync(second);
  return true;
}

module.exports = async function afterPack(context) {
  dropSecondChromiumLicence(context.appOutDir);
};
module.exports.dropSecondChromiumLicence = dropSecondChromiumLicence;
