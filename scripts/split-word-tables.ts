import { readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import type { Plugin } from "vite";

/**
 * Word tables hold every language in one file, which is good to write and to test. In the first
 * screen's script that is sixteen languages nobody reads. The build keeps the English line and
 * moves the others to one file per language, loaded with that language (i18n.ts loadLanguage).
 *
 * Only tables read as TABLE[language()] may stand here: a table that shows another language than
 * the app's own (the language wheel's greetings) must keep them all.
 */
export const SPLIT_TABLES = [
  "ai-words.ts",
  "day-words.ts",
  "frame-words.ts",
  "lapsed-words.ts",
  "memory-words.ts",
  "model-words.ts",
  "morning-words.ts",
  "note-words.ts",
  "repair-words.ts",
  "review-words.ts",
  "rule-stop-words.ts",
  "service-sentences.ts",
  "skill-words.ts",
  "tool-words.ts",
  "trade-job-words.ts",
  "wall-words.ts",
  "components/app-note-words.ts",
  "components/detail-words.ts",
  "components/feature-words.ts",
  "components/protection-words.ts",
];

/**
 * English packs whose words belong to screens opened later, and the few keys of each the first
 * screen does show (a menu name). Those stay; the rest arrives right after the first paint.
 */
export const LATE_ENGLISH: Record<string, string[]> = {
  "i18n-intelligence.ts": ["setIntelligence", "setDescIntelligence"],
  "i18n-mcp.ts": [],
  "i18n-onboarding.ts": ["helpButton", "helpShowMeAround"],
  "i18n-skill-packs.ts": [],
  "i18n-workflow.ts": ["navWorkflows"],
};

const RUNTIME = "word-tables.ts";
const DICTIONARY = "i18n.ts";
const PACK = "virtual:sahkarmi-words/";
export const NO_LATE = /(const LATE_ENGLISH: .+ = )null;/;
export const NO_LOADERS = /(const LOADERS: .+ = )\{\};/;

export interface SplitFile {
  code: string;
  /** language -> table id -> its line */
  words: Record<string, Record<string, string>>;
}

/** Takes the other languages out of each `Record<LanguageCode, string>` of a file. */
export function splitTables(file: string, source: string, runtime: string): SplitFile {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const words: SplitFile["words"] = {};
  const cuts: Array<{ from: number; to: number; text: string }> = [];
  for (const statement of tree.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const item of statement.declarationList.declarations) {
      const table = item.initializer;
      if (!table || !ts.isObjectLiteralExpression(table)) continue;
      if (item.type?.getText(tree).replace(/\s|,(?=>)/g, "") !== "Record<LanguageCode,string>") {
        continue;
      }
      const id = `${file}:${item.name.getText(tree)}`;
      let english: string | undefined;
      for (const entry of table.properties) {
        if (!ts.isPropertyAssignment(entry) || !ts.isStringLiteralLike(entry.initializer)) {
          throw new Error(`${id}: every language must be one plain text`);
        }
        const language = (entry.name as ts.Identifier).text;
        if (language === "en") english = entry.initializer.text;
        else words[language] = { ...words[language], [id]: entry.initializer.text };
      }
      if (english === undefined) throw new Error(`${id}: no English line`);
      cuts.push({
        from: table.getStart(tree),
        to: table.getEnd(),
        text: `splitTable(${JSON.stringify(id)}, ${JSON.stringify(english)})`,
      });
    }
  }
  if (cuts.length === 0) throw new Error(`${file}: no word table found`);
  let code = source;
  for (const cut of cuts.reverse()) code = code.slice(0, cut.from) + cut.text + code.slice(cut.to);
  return { code: `import { splitTable } from ${JSON.stringify(runtime)};\n${code}`, words };
}

/** Takes the late English packs out of i18n.ts, but for the keys the first screen shows. */
export function dropLateEnglish(source: string, read: (file: string) => string): string {
  let code = source;
  for (const [file, first] of Object.entries(LATE_ENGLISH)) {
    const module = file.replace(/\.ts$/, "");
    const name = new RegExp(`^import \\{ (\\w+) \\} from "\\./${module}";\\n`, "m");
    const pack = name.exec(code)?.[1];
    if (!pack || !code.includes(`  ...${pack},\n`)) throw new Error(`${file}: not in i18n.ts`);
    const tree = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true);
    const kept: string[] = [];
    const visit = (node: ts.Node): void => {
      if (ts.isPropertyAssignment(node) && first.includes(node.name.getText(tree))) {
        kept.push(`  ${node.getText(tree)},\n`);
      }
      ts.forEachChild(node, visit);
    };
    visit(tree);
    if (kept.length !== first.length) throw new Error(`${file}: a first key is gone`);
    code = code.replace(name, "").replace(`  ...${pack},\n`, () => kept.join(""));
  }
  return code;
}

export function splitWordTables(folder: string): Plugin {
  const slashed = (path: string) => path.replace(/\\/g, "/");
  const root = slashed(folder);
  const runtime = `${root}/${RUNTIME}`;
  const files = new Map<string, SplitFile>();
  const packs: Record<string, Record<string, string>> = {};
  return {
    name: "sahkarmi-split-word-tables",
    enforce: "pre",
    apply: "build",
    buildStart() {
      for (const file of SPLIT_TABLES) {
        const split = splitTables(file, readFileSync(join(folder, file), "utf8"), runtime);
        files.set(`${root}/${file}`, split);
        for (const [language, words] of Object.entries(split.words)) {
          packs[language] = { ...packs[language], ...words };
        }
      }
    },
    resolveId: (id) => (id.startsWith(PACK) ? `\0${id}` : null),
    load(id) {
      if (!id.startsWith(`\0${PACK}`)) return null;
      const name = id.slice(PACK.length + 1);
      if (name !== "late-en") return `export default ${JSON.stringify(packs[name])};`;
      const late = Object.keys(LATE_ENGLISH).map((file) => `${root}/${file}`);
      return `${late.map((file, i) => `import * as p${i} from ${JSON.stringify(file)};`).join("\n")}
export default Object.assign({}, ${late.map((_file, i) => `...Object.values(p${i})`).join(", ")});`;
    },
    transform(code, id) {
      const path = slashed(id.split("?")[0] ?? "");
      const split = files.get(path);
      if (split) return { code: split.code, map: null };
      if (path === `${root}/${DICTIONARY}`) {
        const read = (file: string) => readFileSync(join(folder, file), "utf8");
        return { code: dropLateEnglish(code, read), map: null };
      }
      if (path !== runtime) return null;
      if (!NO_LOADERS.test(code) || !NO_LATE.test(code))
        throw new Error(`${RUNTIME}: the loaders' place is gone`);
      const loaders = Object.keys(packs)
        .map((language) => `${language}: () => import("${PACK}${language}")`)
        .join(", ");
      return {
        code: code
          .replace(NO_LOADERS, `$1{ ${loaders} };`)
          .replace(NO_LATE, `$1() => import("${PACK}late-en");`),
        map: null,
      };
    },
  };
}
