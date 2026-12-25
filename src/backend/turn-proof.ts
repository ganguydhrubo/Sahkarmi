import { stat } from "node:fs/promises";
import { basename, isAbsolute, join, relative, resolve } from "node:path";
import type { ToolCallSummary } from "../shared/ipc";
import { endingOf, type Proof, type ProofLine } from "../shared/proof";
import { parseTestSummary } from "./intelligence/error-signature";
import { factsIn } from "./intelligence/work-evidence";
import type { OutsideAction } from "./proof-store";
import { brokenFiles } from "./result-check";
import { spacedFile } from "./spaced-file-name";
import { claimedFiles } from "./verification-repair-engine";

/**
 * F1: what the app itself can see of a finished turn. Plain code on the tools' own results; the
 * coworker's words are only something to compare with.
 */

/** "Saved", "created", "attached"… in the app's languages: the line says a file was made. */
const SAYS_MADE =
  /\b(?:saved|created|made|wrote|written|exported|generated|prepared|updated|attached|stored|produced|downloaded|ready|here is|here's)\b|सहेज|सेव|बना(?:या|ई|यी|कर| दी| दिया)|तैयार|সংরক্ষ|সেভ|তৈরি|বানি?য়েছি|حفظ|أنشأ|تم إنشاء|جاهز|gespeichert|erstellt|erzeugt|guard(?:ado|é)|cread[oa]|generad[oa]|enregistr|créé|génér|נשמר|יצרתי|נוצר|salvat[oa]|creat[oa]|generat[oa]|保存し|作成し|作りました|저장|만들었|생성|opgeslagen|gemaakt|aangemaakt|zapisa|utworz|stworz|salv(?:o|ei|a)|cri(?:ado|ei)|gerado|сохран|создал|создан|подготов|kaydet|oluştur|hazır|已保存|已生成|已创建|创建了|保存到/iu;
const SAYS_NOT =
  /\b(?:not|no|cannot|can't|couldn't|could not|didn't|unable|failed|missing|without|would|will|should|if you)\b|नहीं|না\b|নেই|পারিনি|لم |لا |nicht|kein|\bno\b|\bne\b|\bpas\b|לא |\bnon\b|ません|なかった|않|못|\bniet\b|\bnie\b|\bnão\b|\bне\b|değil|madı|medi|没有|未能|无法/iu;

/** Files the answer says were made (not files it only speaks of, or could not find). */
export function promisedFiles(reply: string): string[] {
  const found = new Set<string>();
  const lines = reply.split(/\r?\n/);
  let heading = "";
  for (const line of lines) {
    const names = claimedFiles(line);
    if (names.length === 0) {
      if (line.trim()) heading = line;
      continue;
    }
    // "Saved these files:" above a list speaks for the list.
    const listed = /^\s*(?:[-*•]|\d+[.)])\s/.test(line) && /[:：]\s*\**\s*$/.test(heading);
    const says = SAYS_MADE.test(line) || (listed && SAYS_MADE.test(heading));
    if (says && !SAYS_NOT.test(line) && !(listed && SAYS_NOT.test(heading))) {
      for (const name of names) found.add(name);
    }
  }
  return [...found];
}

const inside = (path: string, root: string) => {
  const way = relative(resolve(root), resolve(path));
  return !way.startsWith("..") && !isAbsolute(way);
};

export interface TurnToProve {
  turnId: string;
  botId: string;
  request: string;
  reply: string;
  tools: readonly ToolCallSummary[];
  /** Files the app saw appear or change in this turn, full paths. */
  made: readonly string[];
  /** Where a relative name may lie: the coworker's folder and Shared. */
  roots: readonly string[];
  outside: readonly OutsideAction[];
}

/** Null: a plain answer without any work in it. There is nothing to call done. */
export async function proveTurn(turn: TurnToProve): Promise<Proof | null> {
  const promised = promisedFiles(turn.reply);
  if (
    turn.tools.length === 0 &&
    promised.length === 0 &&
    turn.made.length === 0 &&
    turn.outside.length === 0
  ) {
    return null;
  }
  const lines: ProofLine[] = [];
  const say = (kind: ProofLine["kind"], names: readonly string[]) => {
    const unique = [...new Set(names.filter(Boolean))];
    if (unique.length > 0) lines.push({ kind, detail: unique.slice(0, 12).join(", ") });
  };

  const files = new Set<string>();
  const missing: string[] = [];
  const empty: string[] = [];
  const look = async (path: string) => {
    const info = await stat(path).catch(() => null);
    return info?.isFile() ? info.size : null;
  };
  for (const name of promised) {
    const places = isAbsolute(name)
      ? [name]
      : [
          ...turn.made.filter((path) => basename(path) === basename(name)),
          ...turn.roots.map((root) => join(root, name.replace(/^shared[\\/]/i, ""))),
          ...turn.roots.map((root) => join(root, name)),
        ];
    let size: number | null = null;
    let at = "";
    for (const place of places) {
      size = await look(place);
      at = place;
      if (size !== null) break;
    }
    if (size === null) {
      at = (await spacedFile(name, turn.reply, turn.roots)) ?? at;
      size = at ? await look(at) : null;
    }
    // A full path outside the coworker's folders is the owner's own place: looked at, not judged.
    if (size === null) {
      if (!isAbsolute(name) || turn.roots.some((root) => inside(name, root))) missing.push(name);
    } else if (size === 0) empty.push(basename(name));
    else files.add(at);
  }
  for (const path of turn.made) {
    const size = await look(path);
    if (size === null) continue;
    if (size === 0) empty.push(basename(path));
    else files.add(path);
  }
  const broken = await brokenFiles([...files]);
  const good = [...files].filter((path) => !broken.includes(basename(path)));
  say(
    "files",
    good.map((path) => basename(path)),
  );
  say("files-missing", missing);
  say("files-empty", empty);
  say("files-broken", broken);

  const done = turn.tools.filter((tool) => tool.status === "completed");
  if (files.size === 0) {
    say(
      "changed-files",
      done
        .filter((tool) => tool.kind === "file" && tool.name.startsWith("Edit "))
        .flatMap((tool) => (tool.input ?? "").split("\n").map((path) => basename(path.trim()))),
    );
  }

  const words = (action: OutsideAction) =>
    action.target ? `${action.name} (${action.target})` : action.name;
  const by = (status: OutsideAction["status"]) =>
    turn.outside.filter((action) => action.status === status);
  // A page takes a click without saying what came of it, so a click alone proves nothing.
  say(
    "app",
    by("done")
      .filter((action) => action.kind !== "browser")
      .map(words),
  );
  say("app-unknown", [...by("unknown"), ...by("started")].map(words));
  say(
    "app-failed",
    by("failed")
      // Put right afterwards by the same tool: not a gap.
      .filter(
        (action) =>
          !turn.outside.some(
            (later) =>
              later.name === action.name &&
              // The same for another receiver puts nothing right (F8).
              (later.print === action.print ||
                (action.target !== null && later.target === action.target)) &&
              later.status === "done" &&
              later.at >= action.at,
          ),
      )
      .map(words),
  );

  // Only the last run of the tests counts: earlier ones are the way there.
  const tests = turn.tools
    .filter((tool) => tool.kind === "command")
    .map((tool) => parseTestSummary(tool.output))
    .findLast(Boolean);
  if (tests) {
    say(tests.failed === 0 ? "tests" : "tests-failed", [
      tests.failed === 0
        ? String(tests.passed)
        : `${tests.failed} / ${tests.passed + tests.failed}`,
    ]);
  }

  const figures = figuresRead(turn, done);
  if (figures) lines.push({ kind: "figures", detail: figures });

  return {
    key: turn.turnId,
    botId: turn.botId,
    ending: endingOf(lines),
    lines,
    files: [...files],
    at: new Date().toISOString(),
  };
}

/** Figures and quoted names of the answer that stand in what a tool read, as "7 / 8". */
function figuresRead(turn: TurnToProve, done: readonly ToolCallSummary[]): string | null {
  const asked = new Set(factsIn(turn.request));
  const facts = factsIn(turn.reply).filter((fact) => !asked.has(fact));
  const read = done.filter((tool) => tool.output && tool.kind !== "coworker");
  if (facts.length === 0 || read.length === 0) return null;
  const text = read.map((tool) => (tool.output ?? "").toLowerCase()).join("\n");
  const digits = text.replace(/(?<=\d)[.,:/\s-](?=\d)/g, "");
  const seen = facts.filter((fact) => (/^\d+$/.test(fact) ? digits : text).includes(fact)).length;
  // Figures the coworker worked out itself are in no page: that proves nothing either way.
  return seen / facts.length >= 2 / 3 ? `${seen} / ${facts.length}` : null;
}
