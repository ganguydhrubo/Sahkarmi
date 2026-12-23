import { createResource, createSignal, For, Show } from "solid-js";
import {
  type ColumnMap,
  FIELDS,
  type Field,
  type FileProposal,
  type Side,
  TABLE_KINDS,
  type TableChoice,
  type TableKind,
} from "../../../shared/business";
import { errorText } from "../failure-note";
import { fileName } from "./money-format";
import { moneyWord } from "./money-words";

const choicesOf = (proposal: FileProposal): TableChoice[] =>
  proposal.tables.map(({ sheet, kind, side, map }) => ({ sheet, kind, side, map: { ...map } }));

/** The files behind the Money page: what was read from each, and the columns to look at once. */
export function MoneyFiles(props: { workspaceId: string }) {
  const api = () => window.sahkarmi?.business?.records;
  const where = { workspaceId: props.workspaceId };
  const [busy, setBusy] = createSignal(false);
  const [problem, setProblem] = createSignal<string | null>(null);
  const [note, setNote] = createSignal<string | null>(null);
  const [waiting, setWaiting] = createSignal<FileProposal[]>([]);
  const [sources, { mutate, refetch }] = createResource(
    () =>
      api()
        ?.sources(where)
        .catch((error) => {
          setProblem(errorText(error));
          return [];
        }) ?? [],
  );
  const [same, { mutate: setSame, refetch: lookSame }] = createResource(
    () =>
      api()
        ?.same(where)
        .catch(() => []) ?? [],
  );
  const act = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (error) {
      setProblem(errorText(error));
    } finally {
      setBusy(false);
    }
  };
  const take = async (proposal: FileProposal, choices: TableChoice[]) => {
    const taken = await api()?.take({ ...where, file: proposal.file, choices });
    setWaiting((list) => list.filter((item) => item.file !== proposal.file));
    return taken;
  };
  const refresh = () => Promise.all([refetch(), lookSame()]);
  const pick = () =>
    act(async () => {
      setNote(null);
      const found = (await api()?.pick(where)) ?? [];
      setWaiting(found);
      let added = 0;
      let skipped = 0;
      // What is clear, or was settled before, goes in without a question.
      for (const proposal of found) {
        if (proposal.problem || !proposal.tables.every((table) => table.sure)) continue;
        const taken = await take(proposal, choicesOf(proposal));
        added += taken?.added ?? 0;
        skipped += taken?.skipped ?? 0;
      }
      if (found.length > 0) {
        setNote(
          [
            moneyWord("added", { n: added }),
            skipped > 0 ? moneyWord("skipped", { n: skipped }) : "",
          ]
            .filter(Boolean)
            .join(" · "),
        );
      }
      await refresh();
    });

  return (
    <div class="money-page">
      <div class="money-bar">
        <button
          type="button"
          class="button-primary"
          disabled={busy()}
          aria-busy={busy()}
          onClick={() => void pick()}
        >
          {moneyWord("add")}
        </button>
        <span class="settings-meta">{moneyWord("add-hint")}</span>
      </div>
      <Show when={problem()}>{(text) => <p role="alert">{text()}</p>}</Show>
      <Show when={note()}>{(text) => <p role="status">{text()}</p>}</Show>
      <For each={waiting()}>
        {(proposal) => (
          <Show
            when={!proposal.problem}
            fallback={
              <p role="alert" class="money-problem">
                <strong>{fileName(proposal.file)}</strong>{" "}
                {moneyWord(proposal.problem ?? "unknown")}
              </p>
            }
          >
            <Columns
              proposal={proposal}
              busy={busy()}
              onTake={(choices) =>
                void act(async () => {
                  const taken = await take(proposal, choices);
                  setNote(moneyWord("added", { n: taken?.added ?? 0 }));
                  await refresh();
                })
              }
              onLeave={() =>
                setWaiting((list) => list.filter((item) => item.file !== proposal.file))
              }
            />
          </Show>
        )}
      </For>
      <For each={same()}>
        {(pair) => (
          <div class="settings-card money-bar">
            <span>{moneyWord("same-ask", { a: pair.left.name, b: pair.right.name })}</span>
            <For each={[true, false]}>
              {(answer) => (
                <button
                  type="button"
                  class="link-button"
                  disabled={busy()}
                  onClick={() =>
                    void act(async () => {
                      const rest = await api()?.settleSame({
                        ...where,
                        leftId: pair.left.id,
                        rightId: pair.right.id,
                        same: answer,
                      });
                      setSame(rest ?? []);
                    })
                  }
                >
                  {moneyWord(answer ? "same" : "different")}
                </button>
              )}
            </For>
          </div>
        )}
      </For>
      <ul class="money-list">
        <For each={sources()}>
          {(source) => (
            <li class="settings-card money-file">
              <span class="money-what">
                <button
                  type="button"
                  class="link-button"
                  onClick={() => void act(async () => api()?.open({ ...where, file: source.file }))}
                >
                  <bdi>{fileName(source.file)}</bdi>
                </button>
                <span>
                  {[
                    source.sample ? moneyWord("sample") : "",
                    ...source.tables.map(
                      (table) =>
                        `${moneyWord(`kind:${table.kind}`)} (${moneyWord(table.side)}): ${moneyWord("rows", { n: table.rows })}`,
                    ),
                    source.skipped > 0 ? moneyWord("skipped", { n: source.skipped }) : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              <button
                type="button"
                class="link-button"
                disabled={busy()}
                onClick={() =>
                  void act(async () => {
                    mutate((await api()?.removeSource({ ...where, sourceId: source.id })) ?? []);
                    await lookSame();
                  })
                }
              >
                {moneyWord("remove")}
              </button>
            </li>
          )}
        </For>
      </ul>
    </div>
  );
}

/** Which column is what: asked once for each shape of file. */
function Columns(props: {
  proposal: FileProposal;
  busy: boolean;
  onTake: (choices: TableChoice[]) => void;
  onLeave: () => void;
}) {
  const [choices, setChoices] = createSignal(choicesOf(props.proposal));
  const change = (index: number, patch: Partial<TableChoice>) =>
    setChoices((list) => list.map((item, at) => (at === index ? { ...item, ...patch } : item)));
  const fieldOf = (map: ColumnMap, column: number) =>
    FIELDS.find((field) => map[field] === column) ?? "";
  const setField = (index: number, map: ColumnMap, column: number, field: string) => {
    const next = Object.fromEntries(
      Object.entries(map).filter(([name, at]) => at !== column && name !== field),
    ) as ColumnMap;
    if (field) next[field as Field] = column;
    change(index, { map: next });
  };
  return (
    <section class="settings-card money-columns">
      <h2>{fileName(props.proposal.file)}</h2>
      <p>{moneyWord("columns")}</p>
      <For each={props.proposal.tables}>
        {(table, index) => {
          const choice = () => choices()[index()] as TableChoice;
          return (
            <div>
              <div class="money-bar">
                <strong>{table.name}</strong>
                <select
                  aria-label={moneyWord("field:type")}
                  onChange={(event) =>
                    change(index(), { kind: event.currentTarget.value as TableKind | "skip" })
                  }
                >
                  <For each={[...TABLE_KINDS, "skip" as const]}>
                    {(kind) => (
                      <option value={kind} selected={kind === choice().kind}>
                        {moneyWord(kind === "skip" ? "leave-out" : `kind:${kind}`)}
                      </option>
                    )}
                  </For>
                </select>
                <select
                  aria-label={`${moneyWord("sale")} / ${moneyWord("purchase")}`}
                  onChange={(event) => change(index(), { side: event.currentTarget.value as Side })}
                >
                  <For each={["sale", "purchase"] as const}>
                    {(side) => (
                      <option value={side} selected={side === choice().side}>
                        {moneyWord(side)}
                      </option>
                    )}
                  </For>
                </select>
              </div>
              <Show when={choice().kind !== "skip"}>
                <div class="money-table">
                  <table>
                    <thead>
                      <tr>
                        <For each={table.headings}>
                          {(heading, column) => (
                            <th scope="col">
                              <span>{heading}</span>
                              <select
                                aria-label={heading || String(column() + 1)}
                                onChange={(event) =>
                                  setField(
                                    index(),
                                    choice().map,
                                    column(),
                                    event.currentTarget.value,
                                  )
                                }
                              >
                                <option value="">{moneyWord("not-used")}</option>
                                <For each={FIELDS}>
                                  {(field) => (
                                    <option
                                      value={field}
                                      selected={field === fieldOf(choice().map, column())}
                                    >
                                      {moneyWord(`field:${field}`)}
                                    </option>
                                  )}
                                </For>
                              </select>
                            </th>
                          )}
                        </For>
                      </tr>
                    </thead>
                    <tbody>
                      <For each={table.sample}>
                        {(row) => (
                          <tr>
                            <For each={row}>{(cell) => <td>{cell}</td>}</For>
                          </tr>
                        )}
                      </For>
                    </tbody>
                  </table>
                </div>
              </Show>
            </div>
          );
        }}
      </For>
      <div class="money-actions">
        <button
          type="button"
          class="button-primary"
          disabled={props.busy}
          onClick={() => props.onTake(choices())}
        >
          {moneyWord("add")}
        </button>
        <button type="button" class="link-button" onClick={() => props.onLeave()}>
          {moneyWord("leave-out")}
        </button>
      </div>
    </section>
  );
}
