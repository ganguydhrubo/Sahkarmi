import { createSignal } from "solid-js";
import type { Ending } from "../../shared/proof";

/** How finished work ended, by turn (F1). Asked for once; new ones arrive as events. */
const [endings, setEndings] = createSignal<ReadonlyMap<string, Ending>>(new Map());
let listening = false;

function listen(): void {
  const api = window.sahkarmi;
  if (listening || !api?.proof) return;
  listening = true;
  api.agent?.onEvent?.((event) => {
    if (event.type !== "proof-saved") return;
    setEndings((before) => new Map(before).set(event.proof.key, event.proof.ending));
  });
  void api.proof
    .list()
    .then((list) =>
      setEndings((now) => new Map([...list.map((one) => [one.key, one.ending] as const), ...now])),
    )
    .catch(() => undefined);
}

export function endingFor(turnId: string | undefined): Ending | undefined {
  listen();
  return turnId ? endings().get(turnId) : undefined;
}

/** For tests: what was heard before is forgotten. */
export function forgetEndings(): void {
  listening = false;
  setEndings(new Map());
}
