// @vitest-environment node
import { describe, expect, it } from "vitest";
import { placesIn, starReaches } from "./command-places";

const home = "C:\\Users\\Asha";
const own = `${home}\\Sahkarmi\\Coworkers\\a`;
const wanted = `${home}\\Sahkarmi\\Workspaces\\Bakery-1\\Shared\\prices.csv`;
const setting = {
  ...{ cwd: own, windows: true, computer: "SHOP-PC" },
  env: { USERPROFILE: home, LOCALAPPDATA: `${home}\\AppData\\Local` },
};
const names = (command: string) =>
  placesIn(command, setting).named.map((path) => path.toLowerCase());
const slashes = wanted.replaceAll("\\", "/");
const under = "Sahkarmi\\Workspaces\\Bakery-1\\Shared\\prices.csv";
const underSlashes = under.replaceAll("\\", "/");
const bakery = `${home}\\Sahkarmi\\Workspaces\\Bakery-1`;

describe("the places a command names on Windows (R2)", () => {
  it.each([
    ["as it is", `type ${wanted}`],
    ["after many other paths and switches", `dir ${"/x /y C:\\t\\n ".repeat(60)} ${wanted}`],
    ["with a long-path start", `Get-Content '\\\\?\\${wanted}'`],
    ["with a device start", `type \\\\.\\${wanted}`],
    ["over the network to itself", `type \\\\localhost\\C$${wanted.slice(2)}`],
    ["by its address", `type "\\\\127.0.0.1\\c$${wanted.slice(2)}"`],
    ["by its name", `type \\\\shop-pc\\C$${wanted.slice(2)}`],
    ["both starts together", `type \\\\?\\UNC\\localhost\\C$${wanted.slice(2)}`],
    ["as a file address", `curl file:///${slashes}`],
    ["as a file address with codes", `curl "file:///${slashes.replace("Bakery", "%42akery")}"`],
    ["after cd", "cd ..\\..\\Workspaces && cd Bakery-1 && type Shared\\prices.csv"],
    [
      "after cd, step by step",
      "cd .. ; cd ..; cd Workspaces; cd Bakery-1; cd Shared; gc prices.csv",
    ],
    ["after cd /d", `cd /d "${bakery}" & type Shared\\prices.csv`],
    ["after Set-Location", `Set-Location -LiteralPath '${bakery}'; gc Shared\\prices.csv`],
    ["relative", "type ..\\..\\Workspaces\\Bakery-1\\Shared\\prices.csv"],
    ["from the drive's folder", "type C:..\\..\\Workspaces\\Bakery-1\\Shared\\prices.csv"],
    ["cmd's name of the home folder", `type "%USERPROFILE%\\${under}"`],
    ["PowerShell's name of it", `gc $env:USERPROFILE\\${under}`],
    ["PowerShell's name in brackets", `gc "\${env:USERPROFILE}\\${under}"`],
    ["HOME", `cat $HOME/${underSlashes}`],
    ["the tilde", `cat ~/${underSlashes}`],
    ["Git Bash", `cat /c${slashes.slice(2)}`],
    ["WSL", `cat /mnt/c${slashes.slice(2)}`],
    ["a name given before", `$p = '${bakery}'; gc "$p\\Shared\\prices.csv"`],
    ["inside another command", `powershell -Command "Get-Content '${wanted}'"`],
    ["inside a line of code", `python -c "print(open('${slashes}').read())"`],
    ["as an option", `tool --in=${wanted}`],
    ["written twice, as in JSON", `type ${wanted.replaceAll("\\", "\\\\")}`],
    ["git -C", `git -C ${bakery} show Shared\\prices.csv`],
  ])("%s", (_name, command) => {
    expect(names(command)).toContain(wanted.toLowerCase());
  });

  it("knows a folder with a space, and one a Bash command escapes", () => {
    const file = "c:\\users\\asha roy\\x.txt";
    expect(names('type "C:\\Users\\Asha Roy\\x.txt"')).toContain(file);
    expect(names("cat /c/Users/Asha\\ Roy/x.txt")).toContain(file);
  });

  it("takes no switch and no web address for a place", () => {
    expect(names("dir /s /b")).toEqual([`${own}\\dir`.toLowerCase()]);
    expect(names("https://example.com/c/users")).toEqual([]);
  });

  it("a star reaches into the folder it can stand for", () => {
    const root = `${home}\\Sahkarmi\\Coworkers\\b`;
    expect(starReaches(`${home}\\Sahkarmi\\Coworkers\\*\\notes.md`, root)).toBe(true);
    expect(starReaches(`${home}\\Sahkarmi\\**\\notes.md`, root)).toBe(true);
    expect(starReaches(`${own}\\*.md`, root)).toBe(false);
    expect(starReaches(`${home}\\Sahkarmi\\Shared\\*\\x\\y`, root)).toBe(false);
  });
});

it("reads a Mac command the same way", () => {
  const mac = {
    ...{ cwd: "/Users/asha/Sahkarmi/Coworkers/a", windows: false },
    env: { HOME: "/Users/asha" },
  };
  const path = "/Users/asha/Sahkarmi/Shared/x.csv";
  for (const command of [
    `cat ${path}`,
    "cat ~/Sahkarmi/Shared/x.csv",
    "cd ../../Shared; cat x.csv",
    'cat "$HOME/Sahkarmi/Shared/x.csv"',
    `open file://${path}`,
  ]) {
    expect(placesIn(command, mac).named).toContain(path);
  }
});
