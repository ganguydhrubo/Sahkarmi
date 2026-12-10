import { createMemo, createSignal, For, type JSX, Match, Show, Switch } from "solid-js";
import { Dynamic } from "solid-js/web";
import { copyText } from "../clipboard";
import { t } from "../i18n";
import { type MarkdownBlock, type MarkdownList, parseMarkdown, tableToTsv } from "../markdown";
import { MathBlock, MermaidDiagram } from "./RichExtras";

interface RichMarkdownProps {
  body: string;
  /** Renders inline text: links, @coworker tags, bold and inline code. */
  inline: (text: string) => JSX.Element;
}

function isBlockEqual(a: MarkdownBlock, b: MarkdownBlock): boolean {
  if (a.type !== b.type) return false;
  switch (a.type) {
    case "paragraph":
      return a.text === (b as typeof a).text;
    case "code":
      return (
        a.language === (b as typeof a).language &&
        a.code === (b as typeof a).code &&
        a.closed === (b as typeof a).closed
      );
    case "heading":
      return a.level === (b as typeof a).level && a.text === (b as typeof a).text;
    case "rule":
      return true;
    default:
      return JSON.stringify(a) === JSON.stringify(b);
  }
}

function sameBlocks(a: MarkdownBlock[], b: MarkdownBlock[]): boolean {
  return a.length === b.length && a.every((block, i) => isBlockEqual(block, b[i] as MarkdownBlock));
}

/** A block that text arriving later (after a blank line) can never change. */
function isSettled(block: MarkdownBlock): boolean {
  switch (block.type) {
    case "code":
    case "math":
      return block.closed;
    case "list":
    case "quote":
    case "table":
      // Lists and quotes continue across blank lines; a table is only safe once it has ended.
      return false;
    default:
      return true;
  }
}

/**
 * Parses a streamed reply without re-reading its settled start on every frame. The head is the
 * text up to a blank line whose blocks later text cannot change; only the tail after it is
 * parsed again. The head grows only when head + tail parse exactly like the whole, so the result
 * never differs from a full parse. A body that does not continue the previous one starts over.
 */
export function createIncrementalParser(): (body: string) => MarkdownBlock[] {
  let headText = "";
  let headBlocks: MarkdownBlock[] = [];
  let tailBlocks: MarkdownBlock[] = [];
  let triedCut = -1;
  return (body) => {
    if (!body.startsWith(headText)) {
      headText = "";
      headBlocks = [];
      tailBlocks = [];
      triedCut = -1;
    }
    const tail = body.slice(headText.length);
    const parsed = parseMarkdown(tail);
    // Unchanged tail blocks keep their identity, so Solid leaves their DOM alone.
    tailBlocks = parsed.map((block, i) => {
      const old = tailBlocks[i];
      return old && isBlockEqual(old, block) ? old : block;
    });
    // A new blank line in the tail: try once to move the settled part into the head.
    const blank = tail.lastIndexOf("\n\n");
    if (blank > 0 && blank !== triedCut) {
      triedCut = blank;
      const cut = blank + 2;
      const head = parseMarkdown(tail.slice(0, cut));
      const last = head.at(-1);
      if (
        last &&
        isSettled(last) &&
        sameBlocks([...head, ...parseMarkdown(tail.slice(cut))], tailBlocks)
      ) {
        headText += tail.slice(0, cut);
        headBlocks = [...headBlocks, ...tailBlocks.slice(0, head.length)];
        tailBlocks = tailBlocks.slice(head.length);
        triedCut = -1;
      }
    }
    return headBlocks.length ? [...headBlocks, ...tailBlocks] : tailBlocks;
  };
}

/** Block-level rendering of a reply. While streaming, only the unfinished tail is parsed again. */
export function RichMarkdown(props: RichMarkdownProps) {
  const parse = createIncrementalParser();
  const blocks = createMemo<MarkdownBlock[]>(() => parse(props.body));
  return (
    <div class="rich-markdown">
      <Blocks blocks={blocks()} inline={props.inline} />
    </div>
  );
}

function Blocks(props: { blocks: MarkdownBlock[]; inline: RichMarkdownProps["inline"] }) {
  return (
    <For each={props.blocks}>
      {(block) => (
        <Switch>
          <Match when={block.type === "heading" && block}>
            {(heading) => (
              <Dynamic
                component={`h${Math.min(heading().level + 2, 6)}`}
                class={`md-heading md-heading-${Math.min(heading().level, 4)}`}
              >
                {props.inline(heading().text)}
              </Dynamic>
            )}
          </Match>
          <Match when={block.type === "paragraph" && block}>
            {(paragraph) => <p class="md-paragraph">{props.inline(paragraph().text)}</p>}
          </Match>
          <Match when={block.type === "code" && block}>
            {(code) => {
              const plain = () => <CodeBlock language={code().language} code={code().code} />;
              const kind = () => code().language.toLowerCase();
              return (
                <Switch fallback={plain()}>
                  <Match when={code().closed && kind() === "mermaid"}>
                    <MermaidDiagram code={code().code} fallback={plain()} />
                  </Match>
                  <Match when={code().closed && (kind() === "math" || kind() === "latex")}>
                    <MathBlock tex={code().code} fallback={plain()} />
                  </Match>
                </Switch>
              );
            }}
          </Match>
          <Match when={block.type === "math" && block}>
            {(math) => (
              <Show when={math().closed} fallback={<CodeBlock language="math" code={math().tex} />}>
                <MathBlock
                  tex={math().tex}
                  fallback={<CodeBlock language="math" code={math().tex} />}
                />
              </Show>
            )}
          </Match>
          <Match when={block.type === "list" && block}>
            {(list) => <ListView list={list().list} inline={props.inline} />}
          </Match>
          <Match when={block.type === "table" && block}>
            {(table) => (
              <TableView
                header={table().header}
                align={table().align}
                rows={table().rows}
                inline={props.inline}
              />
            )}
          </Match>
          <Match when={block.type === "quote" && block}>
            {(quote) => (
              <blockquote class="md-quote">
                <Blocks blocks={quote().blocks} inline={props.inline} />
              </blockquote>
            )}
          </Match>
          <Match when={block.type === "rule"}>
            <hr class="md-rule" />
          </Match>
        </Switch>
      )}
    </For>
  );
}

function ListView(props: { list: MarkdownList; inline: RichMarkdownProps["inline"] }) {
  const items = () => (
    <For each={props.list.items}>
      {(item) => (
        <li classList={{ "md-task": item.checked !== null, "md-task-done": item.checked === true }}>
          <Show when={item.checked !== null}>
            <span
              class="md-checkbox"
              role="img"
              aria-label={item.checked ? t("mdDone") : t("mdNotDone")}
            >
              {item.checked ? "✓" : ""}
            </span>
          </Show>
          <span class="md-item-text">{props.inline(item.text)}</span>
          <For each={item.children}>
            {(child) => <ListView list={child} inline={props.inline} />}
          </For>
        </li>
      )}
    </For>
  );
  return (
    <Show when={props.list.ordered} fallback={<ul class="md-list">{items()}</ul>}>
      <ol class="md-list" start={props.list.start}>
        {items()}
      </ol>
    </Show>
  );
}

function TableView(props: {
  header: string[];
  align: Array<"left" | "center" | "right" | null>;
  rows: string[][];
  inline: RichMarkdownProps["inline"];
}) {
  return (
    <figure class="md-table">
      <div class="md-block-bar">
        <span>
          {t("mdTableSize", {
            rows: String(props.rows.length),
            columns: String(props.header.length),
          })}
        </span>
        <CopyButton label={t("mdCopyTable")} text={() => tableToTsv(props.header, props.rows)} />
      </div>
      <div class="md-table-scroll">
        <table>
          <thead>
            <tr>
              <For each={props.header}>
                {(cell, column) => (
                  <th style={{ "text-align": props.align[column()] ?? "left" }}>
                    {props.inline(cell)}
                  </th>
                )}
              </For>
            </tr>
          </thead>
          <tbody>
            <For each={props.rows}>
              {(row) => (
                <tr>
                  <For each={row}>
                    {(cell, column) => (
                      <td style={{ "text-align": props.align[column()] ?? "left" }}>
                        {props.inline(cell)}
                      </td>
                    )}
                  </For>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
    </figure>
  );
}

function CodeBlock(props: { language: string; code: string }) {
  return (
    <figure class="md-code">
      <div class="md-block-bar">
        <span>{props.language || t("mdCode")}</span>
        <CopyButton label={t("mdCopyCode")} text={() => props.code} />
      </div>
      <pre>
        <code>{props.code}</code>
      </pre>
    </figure>
  );
}

function CopyButton(props: { label: string; text: () => string }) {
  const [state, setState] = createSignal<"idle" | "copied" | "failed">("idle");
  async function copy() {
    try {
      await copyText(props.text());
      setState("copied");
    } catch {
      setState("failed");
    }
    window.setTimeout(() => setState("idle"), 1_400);
  }
  return (
    <button type="button" class="md-copy" onClick={() => void copy()} aria-live="polite">
      {state() === "copied" ? t("copied") : state() === "failed" ? t("copyFailed") : props.label}
    </button>
  );
}
