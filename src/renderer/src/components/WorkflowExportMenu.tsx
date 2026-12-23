import { createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { Portal } from "solid-js/web";
import type { WorkflowExportSource, WorkflowFormat } from "../../../shared/ipc";
import { anchorBelow } from "../anchored-popover";
import { errorText } from "../failure-note";
import { type MessageKey, t } from "../i18n";
import { LineIcon, MenuItem, MenuLabel, MenuNote, MenuSurface, MenuSwitch } from "./ui/Menu";

const FORMATS: Array<{
  format: WorkflowFormat;
  label: MessageKey;
  extension: string;
  detail?: MessageKey;
  icon: string;
}> = [
  {
    format: "md",
    label: "exportReport",
    extension: ".md",
    icon: "M6 3h5l4 4v10H6zM11 3v4h4M8 11h5M8 14h4",
  },
  {
    format: "txt",
    label: "exportPlain",
    extension: ".txt",
    icon: "M6 3h5l4 4v10H6zM11 3v4h4M8 11h5",
  },
  {
    format: "json",
    label: "exportRoutine",
    extension: ".json",
    detail: "exportRoutineLine",
    icon: "M7 5c-1.5 0-2 .8-2 2v1.5c0 .8-.5 1.5-1.5 1.5c1 0 1.5.7 1.5 1.5V13c0 1.2.5 2 2 2M13 5c1.5 0 2 .8 2 2v1.5c0 .8.5 1.5 1.5 1.5c-1 0-1.5.7-1.5 1.5V13c0 1.2-.5 2-2 2",
  },
];

/**
 * Export button with a small menu: what to export (when there is a choice) and the format.
 * The file is written by the main process after a normal "Save as" window.
 */
export function WorkflowExportMenu(props: {
  options: Array<{ label: MessageKey; source: WorkflowExportSource }>;
  class?: string;
}) {
  const [open, setOpen] = createSignal(false);
  const [choice, setChoice] = createSignal(0);
  const [busy, setBusy] = createSignal(false);
  const [message, setMessage] = createSignal<string | null>(null);
  const [placement, setPlacement] = createSignal<Record<string, string>>({});
  let root: HTMLDivElement | undefined;

  onMount(() => {
    const reposition = () => {
      if (open()) setPlacement(anchorBelow(root));
    };
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    onCleanup(() => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    });
  });

  async function save(format: WorkflowFormat) {
    const option = props.options[choice()] ?? props.options[0];
    if (!option) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await window.sahkarmi.workflow.export(option.source, format);
      if (result) setMessage(t("exportSaved", { path: result.path }));
    } catch (cause) {
      setMessage(errorText(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div class="workflow-export" ref={root}>
      <button
        type="button"
        class={props.class ?? "workflow-export-button"}
        aria-expanded={open()}
        aria-haspopup="menu"
        onClick={() => {
          setMessage(null);
          setPlacement(anchorBelow(root));
          setOpen((value) => !value);
        }}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          width="15"
          height="15"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M10 3v10M6 9l4 4 4-4M4 16h12" />
        </svg>
        <span>{t("exportButton")}</span>
      </button>
      <Show when={open()}>
        <Portal>
          {/* The shared menu (owner, 18 Dec): a small switch for what to export, three ordinary
              rows, one grey line. Esc or a press outside closes it. */}
          <MenuSurface
            class="workflow-export-popover no-drag"
            style={placement()}
            label={t("exportButton")}
            keep={() => root}
            onClose={() => setOpen(false)}
          >
            <Show when={props.options.length > 1}>
              <MenuSwitch
                label={t("exportButton")}
                value={choice()}
                options={props.options.map((option, index) => ({
                  value: index,
                  label: t(option.label),
                }))}
                onChange={setChoice}
              />
            </Show>
            <MenuLabel>{t("exportAs")}</MenuLabel>
            <For each={FORMATS}>
              {(item) => (
                <MenuItem
                  label={t(item.label)}
                  detail={item.detail ? t(item.detail) : item.extension}
                  icon={<LineIcon d={item.icon} />}
                  disabled={busy()}
                  onSelect={() => void save(item.format)}
                />
              )}
            </For>
            <Show when={message()} fallback={<MenuNote>{t("exportSecretsHidden")}</MenuNote>}>
              <MenuNote role="status">{message()}</MenuNote>
            </Show>
          </MenuSurface>
        </Portal>
      </Show>
    </div>
  );
}
