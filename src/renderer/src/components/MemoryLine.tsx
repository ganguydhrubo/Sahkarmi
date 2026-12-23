import { For, Show } from "solid-js";
import type { MemoryCrowd } from "../../../shared/memory-crowd";
import { t } from "../i18n";
import { FreeMemory } from "./FreeMemory";
import "./memory-line.css";

/**
 * Coworkers wait because the PC is full: how full, which other programs hold the memory, and
 * what closing one gives (A16 point 13). A calm line, never a pop-up; it goes away by itself.
 */
export function MemoryLine(props: {
  crowd: MemoryCrowd | null;
  /** Given where one waiting task is on screen: starts it whatever the memory. */
  onStartAnyway?: (() => void) | undefined;
}) {
  return (
    <Show when={props.crowd}>
      {(crowd) => (
        <div class="memory-line" role="status">
          <span>{t("memFull", { percent: String(crowd().usedPercent) })}</span>{" "}
          <For each={crowd().programs}>
            {(program, index) => (
              <span>
                {index() > 0 ? " · " : ""}
                <bdi>{program.name}</bdi> {(program.mb / 1024).toFixed(1)} GB
              </span>
            )}
          </For>
          {". "}
          <Show when={crowd().couldStart > 0}>
            <span>{t("memClose", { count: String(crowd().couldStart) })}</span>{" "}
          </Show>
          <FreeMemory />{" "}
          <Show when={props.onStartAnyway}>
            {(start) => (
              <button
                type="button"
                class="link-button"
                title={t("memSlow")}
                onClick={() => start()()}
              >
                {t("memStartAnyway")}
              </button>
            )}
          </Show>
        </div>
      )}
    </Show>
  );
}
