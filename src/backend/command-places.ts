import { hostname } from "node:os";
import { posix, win32 } from "node:path";

/**
 * R2: the places a command names, however they are written. A command is text for a shell, so the
 * same file has many names: `\\?\C:\x`, `\\localhost\C$\x`, `file:///C:/x`, `/c/x`, `~\x`,
 * `%USERPROFILE%\x`, `$env:USERPROFILE\x`, `C:x`, and `..\x` after a `cd`. What a program works
 * out while it runs (a name put together in a script) cannot be read here.
 */
export interface CommandSetting {
  /** The folder the command starts in. */
  cwd: string;
  env?: NodeJS.ProcessEnv;
  windows?: boolean;
  computer?: string;
}

export interface CommandPlaces {
  /** Every word, as a full path. */
  named: string[];
  /** Those written as a path: worth a look at the disk for another name. */
  written: string[];
}

const MOVES = /^(?:cd|chdir|pushd|sl|set-location|push-location)$/i;
const BACK = /^(?:popd|pop-location)$/i;
/** Options whose next word is a folder to work in: git -C, npm --prefix, Start-Process. */
const WORKS_IN = /^(?:-C|--prefix|--directory|--cwd|-WorkingDirectory)$/;
const BREAKS = new Set([" ", "\t", "\n", "\r", ";", "|", "&", "<", ">", "(", ")", ",", "{", "}"]);
const MAX_DEPTH = 3;

/** The words of a command; `posixEscapes` reads a backslash as Bash does. */
function wordsOf(command: string, posixEscapes: boolean): Array<{ text: string; quoted: boolean }> {
  const words: Array<{ text: string; quoted: boolean }> = [];
  let [text, quoted, open, quote] = ["", false, false, ""];
  const end = () => {
    if (open) words.push({ text, quoted });
    [text, quoted, open] = ["", false, false];
  };
  for (let at = 0; at < command.length; at += 1) {
    const char = command[at] ?? "";
    if (posixEscapes && char === "\\" && quote !== "'" && at + 1 < command.length) {
      at += 1;
      text += command[at];
      open = true;
    } else if (quote) {
      if (char === quote) quote = "";
      else text += char;
    } else if (char === '"' || char === "'") {
      [quote, quoted, open] = [char, true, true];
    } else if (BREAKS.has(char)) {
      // `${env:X}` and `${X}` are one word.
      if (char === "{" && text.endsWith("$")) text += char;
      else if (char === "}" && /\$\{[\w:]*$/.test(text)) text += char;
      else end();
    } else {
      text += char;
      open = true;
    }
  }
  end();
  return words;
}

/** Names a command gives to a text: `$p = 'C:\x'`, `p=/c/x`, `set p=C:\x`. */
function ownNames(command: string): Map<string, string> {
  const names = new Map<string, string>();
  const given = /(?:\$|\bset\s+"?)?\b([a-z_]\w*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s;&|"']+))/gi;
  for (const [, name = "", double, single, bare] of command.matchAll(given)) {
    names.set(name.toLowerCase(), double ?? single ?? bare ?? "");
  }
  return names;
}

export function placesIn(command: string, setting: CommandSetting): CommandPlaces {
  const windows = setting.windows ?? process.platform === "win32";
  const paths = windows ? win32 : posix;
  const env = new Map(
    Object.entries(setting.env ?? process.env).map(([name, value]) => [name.toLowerCase(), value]),
  );
  const home = env.get("userprofile") ?? env.get("home") ?? "";
  const own = ownNames(command);
  const meaning = (name: string) => {
    const low = name.toLowerCase();
    return own.get(low) ?? (low === "home" ? home : env.get(low));
  };
  const filled = (word: string): string => {
    let text = word;
    // A name may stand for a text with another name in it.
    for (let turn = 0; turn < 3 && /[$%]/.test(text); turn += 1) {
      text = text
        .replace(/%([\w()]+)%/g, (all, name) => meaning(name) ?? all)
        .replace(/\$\{(?:env:)?(\w+)\}|\$(?:env:)?(\w+)/gi, (all, a, b) => meaning(a ?? b) ?? all);
    }
    return text;
  };

  const [named, written] = [new Set<string>(), new Set<string>()];
  let cwd = setting.cwd;
  const before: string[] = [];
  const extra: string[] = [];

  // The same word in the same folder is the same place.
  const known = new Map<string, string | null>();
  const add = (word: string): string | null => {
    const key = `${cwd}\n${extra.length}\n${word}`;
    const before = known.get(key);
    if (before !== undefined) return before;
    const place = placed(word);
    known.set(key, place);
    return place;
  };
  const placed = (word: string): string | null => {
    const place = plainPlace(filled(word), { cwd, home, windows, computer: setting.computer });
    if (!place) return null;
    named.add(place.path);
    if (place.written) written.add(place.path);
    if (place.relative) {
      for (const base of extra) {
        const there = paths.resolve(base, place.relative);
        named.add(there);
        written.add(there);
      }
    }
    return place.path;
  };

  const read = (text: string, posixEscapes: boolean, depth: number) => {
    let awaits: "move" | "work" | null = null;
    for (const { text: word, quoted } of wordsOf(text, posixEscapes)) {
      if (!quoted && BACK.test(word)) {
        cwd = before.pop() ?? cwd;
        continue;
      }
      if (!quoted && (MOVES.test(word) || WORKS_IN.test(word))) {
        awaits = MOVES.test(word) ? "move" : "work";
        continue;
      }
      // `cd /d X` and `Set-Location -LiteralPath X`.
      if (awaits && (/^-[a-z]+$/i.test(word) || /^\/d$/i.test(word))) continue;
      const place = add(word);
      if (awaits && place) {
        if (awaits === "move") {
          before.push(cwd);
          cwd = place;
        } else extra.push(place);
      }
      awaits = null;
      // `--out=X`, `/out:C:\X`, and a path in the middle of a longer word.
      const value = /^[^=]{1,60}=(.+)$/s.exec(word)?.[1];
      if (value) add(value);
      const inner = /[^a-z\d](?=(?:[a-z]:[\\/]|file:\/\/|\\\\[?.\w]))(.+)$/is.exec(word)?.[1];
      if (inner) add(inner);
      // A command inside a command: powershell -Command "…", bash -c '…'.
      if (quoted && depth < MAX_DEPTH && /[\s'"(]/.test(word)) read(word, posixEscapes, depth + 1);
    }
  };
  for (const posixEscapes of [false, true]) {
    if (posixEscapes && !command.includes("\\")) break;
    cwd = setting.cwd;
    before.length = 0;
    read(command, posixEscapes, 0);
  }
  return { named: [...named], written: [...written] };
}

/** One word as the full path it stands for, or null when it is no place (a switch, an address). */
export function plainPlace(
  word: string,
  setting: { cwd: string; home?: string; windows?: boolean; computer?: string },
): { path: string; written: boolean; relative: string | null } | null {
  const windows = setting.windows ?? process.platform === "win32";
  const paths = windows ? win32 : posix;
  let text = word.trim();
  if (!text || text.length > 4_000 || text.includes("\0")) return null;
  const full = (path: string) => ({ path: paths.resolve(path), written: true, relative: null });
  if (/^file:/i.test(text)) {
    let rest = text.replace(/^file:(?:\/\/(?:localhost)?)?/i, "");
    try {
      rest = decodeURIComponent(rest);
    } catch {
      // A percent sign that is no code: as it stands.
    }
    text = windows ? rest.replace(/^[\\/]+(?=[a-z][:|])/i, "").replace(/^([a-z])\|/i, "$1:") : rest;
  }
  if (/^[a-z][\w+.-]+:\/\//i.test(text)) return null;
  if (/^~(?=[\\/]|$)/.test(text) && setting.home) return full(setting.home + text.slice(1));
  if (!windows) {
    if (text.startsWith("/")) return full(text);
  } else {
    // Written twice, as inside JSON; the start of a network name stays.
    text = text.replace(/(?<=[^\\/])[\\/]{2,}/g, "\\").replace(/^[\\/]{2,}/, "\\\\");
    text = text.replace(/^\\\\[?.]\\UNC\\/i, "\\\\").replace(/^\\\\[?.]\\/, "");
    const share = text.startsWith("\\\\")
      ? /^\\\\([^\\/]+)[\\/]([a-z])\$(?=[\\/]|$)(.*)$/is.exec(text)
      : null;
    const computer = () => (setting.computer ?? thisComputer()).toLowerCase();
    if (share?.[1] && isThisComputer(share[1], computer()))
      text = `${share[2]}:${share[3] || "\\"}`;
    const drive = /^\/(?:mnt\/|cygdrive\/)?([a-z])(?=\/|$)(.*)$/is.exec(text);
    if (drive && !(drive[2] === "" && text.length === 2 && word.trim().length === 2)) {
      return full(`${drive[1]}:${drive[2] || "\\"}`);
    }
    if (/^[a-z]:[\\/]/i.test(text) || /^\\\\[^\\/]/.test(text)) return full(text);
    // `C:name` is in the folder that drive stands in.
    const onDrive = /^([a-z]):(?![\\/])(.*)$/is.exec(text);
    if (onDrive) {
      const same = setting.cwd.slice(0, 2).toLowerCase() === `${onDrive[1]}:`.toLowerCase();
      return full(
        same ? paths.join(setting.cwd, onDrive[2] || ".") : `${onDrive[1]}:\\${onDrive[2]}`,
      );
    }
    // `/s`, `/all:x`: a switch. `/Users/x` is a place on this drive.
    if (/^\/[^\\/]*$/.test(text)) return null;
  }
  if (/^-/.test(text)) return null;
  const isPath = /[\\/]/.test(text) || text === "..";
  return { path: paths.resolve(setting.cwd, text), written: isPath, relative: text };
}

let computerName: string | null = null;
/** Asked once: Windows takes a while for it, and a command may have thousands of words. */
const thisComputer = (): string => {
  computerName ??= hostname();
  return computerName;
};

function isThisComputer(name: string, computer: string): boolean {
  const low = name.toLowerCase();
  return (
    low === "localhost" ||
    /^127(?:\.\d+){3}$/.test(low) ||
    /^(?:--1|0--1)\.ipv6-literal\.net$/.test(low) ||
    low === computer ||
    low.startsWith(`${computer}.`)
  );
}

/** `Coworkers\*\notes.md` reaches into every folder there. */
export function starReaches(pattern: string, root: string): boolean {
  if (!/[*?[]/.test(pattern)) return false;
  const parts = (path: string) => path.split(/[\\/]+/).filter(Boolean);
  const [stars, folders] = [parts(pattern), parts(root)];
  if (stars.includes("**")) stars.splice(stars.indexOf("**"));
  else if (stars.length < folders.length) return false;
  return stars.slice(0, folders.length).every((star, at) => {
    const plain = star
      .replace(/\[[^\]]*\]/g, "?")
      .replace(/[.+^${}()|\\]/g, "\\$&")
      .replaceAll("*", ".*")
      .replaceAll("?", ".");
    return new RegExp(`^${plain}$`, "is").test(folders[at] ?? "");
  });
}
