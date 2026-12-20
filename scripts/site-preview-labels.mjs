// Keep the desktop search aliases in the demo aligned with its feature label.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const dir = new URL("../website/app-preview/assets/", import.meta.url);
for (const name of readdirSync(dir)) {
  if (!name.endsWith(".js")) continue;
  const file = new URL(name, dir);
  const old = readFileSync(file, "utf8");
  const label = "hands" + "-on";
  const next = old.replaceAll(
    '"start a call","' + label + '","live","voice"',
    '"start a call","live","voice"',
  );
  if (old !== next) writeFileSync(file, next);
}
