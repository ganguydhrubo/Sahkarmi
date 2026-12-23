import { createMemo, createSignal, For, type JSX, onMount, Show } from "solid-js";
import type { Pack, PackAdded, PackSource } from "../../../shared/pack";
import { errorText } from "../failure-note";
import { language } from "../preferences";
import { type PackWord, packWord } from "./pack-words";
import { Dialog } from "./ui/Dialog";
import "./pack.css";

type Part = "ways" | "routines" | "rules" | "skills";
const PARTS: Part[] = ["ways", "routines", "rules", "skills"];

/**
 * One sheet for a file that carries coworkers (C8). Sharing: exactly what goes into the file, the
 * person unticks what stays. Adding: exactly what is in it, and nothing happens before the click.
 */
export default function PackSheet(props: {
  source?: PackSource;
  pack?: Pack;
  workspace: { id: string; name: string };
  onAdded: (added: PackAdded) => void;
  onClose: () => void;
}) {
  const w = (key: PackWord, name?: string) => packWord(language(), key, name);
  const sharing = () => Boolean(props.source);
  const [pack, setPack] = createSignal<Pack | null>(props.pack ?? null);
  const [left, setLeft] = createSignal<ReadonlySet<string>>(new Set());
  const [maker, setMaker] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const [saved, setSaved] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  onMount(() => {
    if (!props.source) return;
    void window.sahkarmi.packs
      .draft(props.source)
      .then((draft) => {
        // What was learned and pasted belongs to the workspace: it goes only when ticked.
        setLeft(new Set([...keys(draft, "ways"), ...keys(draft, "skills")]));
        setPack(draft);
      })
      .catch((cause) => setError(errorText(cause)));
  });

  const entries = (from: Pack, part: Part): Array<{ key: string; name: string; text: string }> => {
    const make = (name: string, text: string, index: number) => ({
      key: `${part}:${index}`,
      name,
      text,
    });
    if (part === "ways") {
      return from.coworkers
        .flatMap((coworker) => coworker.ways)
        .map((way, index) => make(way.title, way.steps.join("\n"), index));
    }
    if (part === "routines") {
      return from.routines.map((routine, index) =>
        make(routine.name, routine.steps.map((step) => step.do).join("\n"), index),
      );
    }
    if (part === "rules") {
      return from.rules.map((rule, index) =>
        make(
          rule.name,
          rule.act.kind === "tell"
            ? rule.act.text
            : rule.act.kind === "check"
              ? rule.act.command
              : "",
          index,
        ),
      );
    }
    return from.skills.map((skill, index) => make(skill.name, skill.text, index));
  };
  const keys = (from: Pack, part: Part) => entries(from, part).map((entry) => entry.key);
  const chosen = createMemo((): Pack | null => {
    const from = pack();
    if (!from) return null;
    const stays = (part: Part, index: number) => !left().has(`${part}:${index}`);
    let way = 0;
    return {
      ...from,
      madeBy: sharing() ? maker().trim() || null : from.madeBy,
      coworkers: from.coworkers.map((coworker) => ({
        ...coworker,
        ways: coworker.ways.filter(() => stays("ways", way++)),
      })),
      routines: from.routines.filter((_item, index) => stays("routines", index)),
      rules: from.rules.filter((_item, index) => stays("rules", index)),
      skills: from.skills.filter((_item, index) => stays("skills", index)),
    };
  });

  async function go() {
    const wanted = chosen();
    if (!wanted) return;
    setBusy(true);
    setError(null);
    try {
      if (sharing()) {
        if (await window.sahkarmi.packs.save(wanted)) setSaved(true);
      } else {
        props.onAdded(await window.sahkarmi.packs.add(wanted, props.workspace.id));
        props.onClose();
      }
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  }
  const more = (summary: JSX.Element, text: string) => (
    <Show when={text} fallback={<p class="pack-plain">{summary}</p>}>
      <details>
        <summary title={w("look")}>{summary}</summary>
        <p class="pack-text">{text}</p>
      </details>
    </Show>
  );

  return (
    <Dialog
      title={
        sharing()
          ? w("share", pack()?.coworkers[0]?.name ?? pack()?.routines[0]?.name ?? "…")
          : w("add")
      }
      subtitle={
        sharing() ? undefined : pack()?.madeBy ? w("from", pack()?.madeBy ?? "") : w("noName")
      }
      size="lg"
      onClose={props.onClose}
      foot={
        <Show
          when={!saved()}
          fallback={
            <button type="button" class="dlg-main" onClick={props.onClose}>
              {w("close")}
            </button>
          }
        >
          <button type="button" class="dlg-btn" onClick={props.onClose}>
            {w("cancel")}
          </button>
          <button
            type="button"
            class="dlg-main"
            disabled={busy() || !pack()}
            onClick={() => void go()}
          >
            {sharing() ? w("save") : w("addTo", props.workspace.name)}
          </button>
        </Show>
      }
    >
      <Show when={error()}>
        {(line) => (
          <p class="center-view-error" role="alert">
            {line()}
          </p>
        )}
      </Show>
      <Show when={saved()}>
        <p role="status">{w("saved")}</p>
      </Show>
      <Show when={!saved() && pack()}>
        {(from) => (
          <div class="pack-parts">
            <h3>{w("inside")}</h3>
            <For each={from().coworkers}>
              {(coworker) =>
                more(
                  <>
                    <strong>{coworker.name}</strong> {coworker.role}
                  </>,
                  coworker.instructions,
                )
              }
            </For>
            <For each={PARTS.filter((part) => entries(from(), part).length > 0)}>
              {(part) => (
                <section aria-label={w(part)}>
                  <h4>{w(part)}</h4>
                  <For each={entries(from(), part)}>
                    {(entry) => (
                      <div class="pack-row">
                        <input
                          type="checkbox"
                          aria-label={entry.name}
                          checked={!left().has(entry.key)}
                          onChange={(event) => {
                            const next = new Set(left());
                            if (event.currentTarget.checked) next.delete(entry.key);
                            else next.add(entry.key);
                            setLeft(next);
                          }}
                        />
                        {more(entry.name, entry.text)}
                      </div>
                    )}
                  </For>
                </section>
              )}
            </For>
            <Show when={from().apps.length > 0}>
              <p>
                {w("apps")}: {from().apps.join(", ")}
              </p>
            </Show>
            <Show
              when={sharing()}
              fallback={
                <Show when={from().routines.length > 0 || from().rules.length > 0}>
                  <p class="settings-meta">{w("off")}</p>
                </Show>
              }
            >
              <label class="voice-field">
                <span>{w("yourName")}</span>
                <input
                  value={maker()}
                  maxLength={60}
                  onInput={(event) => setMaker(event.currentTarget.value)}
                />
              </label>
              <p class="settings-meta">{w("never")}</p>
            </Show>
          </div>
        )}
      </Show>
    </Dialog>
  );
}
