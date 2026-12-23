import { createResource, For, Show } from "solid-js";
import { addDays, localDay } from "../../../shared/agent-memory";
import { type AgentProviderId, PROVIDER_LABELS } from "../../../shared/ipc";
import type { PerformanceLine } from "../../../shared/performance";
import { aiWord } from "../ai-words";
import { PERFORMANCE_KEYS, type PerformanceKey, performanceWord } from "../performance-words";
import { language } from "../preferences";

type Row = Pick<
  PerformanceLine,
  "kind" | "provider" | "given" | "checked" | "covered" | "lostTokens" | "cachedTokens"
> & { tokens: number };

/** One row for each kind of work and AI, from the tasks whose AI reported its tokens. */
export function costRows(lines: readonly PerformanceLine[]): Row[] {
  const rows = new Map<string, Row>();
  for (const line of lines) {
    if (line.tokens === null) continue;
    const key = `${line.kind}|${line.provider}`;
    const row = rows.get(key) ?? {
      ...{ kind: line.kind, provider: line.provider, tokens: 0, given: 0, checked: 0 },
      ...{ covered: 0, lostTokens: 0, cachedTokens: 0 },
    };
    row.tokens += line.tokens;
    for (const part of ["given", "checked", "covered", "lostTokens", "cachedTokens"] as const) {
      row[part] += line[part];
    }
    rows.set(key, row);
  }
  return [...rows.values()].sort((a, b) => b.tokens - a.tokens);
}

/** Insights, AI usage: what each kind of task used, and what of it brought a checked result. */
export function AiCostByTask(props: { workspaceId: string }) {
  const [rows] = createResource(
    () => props.workspaceId || null,
    async (workspaceId) => {
      const to = localDay(new Date());
      const ask = window.sahkarmi.orchestrator?.performanceReport;
      const report = await ask?.({ workspaceId, from: addDays(to, -29), to }).catch(() => null);
      return costRows(report?.lines ?? []);
    },
  );
  const number = (value: number) => value.toLocaleString(language());
  const kind = (key: string) =>
    performanceWord(
      PERFORMANCE_KEYS.includes(key as PerformanceKey) ? (key as PerformanceKey) : "general",
    );
  const why = (row: Row) =>
    [row.covered < row.given && aiWord("yours"), row.covered > 0 && aiWord("cover")]
      .filter(Boolean)
      .join(" · ");
  return (
    <Show when={(rows()?.length ?? 0) > 0}>
      <section class="usage-section usage-panel" aria-labelledby="usage-by-task">
        <h2 id="usage-by-task" class="center-view-subheading">
          {aiWord("by-task")}
        </h2>
        <p class="settings-meta">{aiWord("no-price")}</p>
        <div class="usage-table-wrap">
          <table class="usage-table">
            <thead>
              <tr>
                <th scope="col">{performanceWord("kind")}</th>
                <th scope="col">{performanceWord("given")}</th>
                <th scope="col">{performanceWord("tokens")}</th>
                <th scope="col">{aiWord("per-checked")}</th>
                <th scope="col">{aiWord("failed-cost")}</th>
                <th scope="col">{aiWord("again")}</th>
              </tr>
            </thead>
            <tbody>
              <For each={rows()}>
                {(row) => (
                  <tr>
                    <th scope="row">
                      {kind(row.kind)}
                      <small class="settings-meta">
                        {" "}
                        {PROVIDER_LABELS[row.provider as AgentProviderId] ?? row.provider} ·{" "}
                        {why(row)}
                      </small>
                    </th>
                    <td>{number(row.given)}</td>
                    <td>{number(row.tokens)}</td>
                    <td>{row.checked ? number(Math.round(row.tokens / row.checked)) : ""}</td>
                    <td>{number(row.lostTokens)}</td>
                    <td>{row.cachedTokens ? number(row.cachedTokens) : ""}</td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
      </section>
    </Show>
  );
}
