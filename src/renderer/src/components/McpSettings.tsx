import { createSignal, For, onMount, Show } from "solid-js";
import type {
  BotSummary,
  McpFixAction,
  McpInstallPlan,
  McpServerInput,
  McpServerSummary,
} from "../../../shared/ipc";
import { PROVIDER_LABELS } from "../../../shared/ipc";
import { errorText } from "../failure-note";
import { featureOn } from "../features";
import { t } from "../i18n";
import { Loading } from "../load";
import { toolWord } from "../tool-words";
import { McpConnectorGallery } from "./McpConnectorGallery";
import { McpGithubConnect } from "./McpGithubConnect";
import { McpInstallCard } from "./McpInstallCard";
import { McpServerRow } from "./McpServerRow";
import { Dialog } from "./ui/Dialog";

/** Fix buttons the window can carry out itself. */
const BASIC_FIXES: McpFixAction[] = ["edit", "recheck", "retry-long"];
const SHARED_FIXES: McpFixAction[] = ["shared-mode"];
const INSTALL_FIXES: McpFixAction[] = ["install-uv", "install-node", "install-python"];
const TOOL_OF: Partial<Record<McpFixAction, "uv" | "node" | "python">> = {
  "install-uv": "uv",
  "install-node": "node",
  "install-python": "python",
};

interface Draft {
  id?: string;
  name: string;
  transport: "stdio" | "http";
  command: string;
  args: string;
  env: string;
  url: string;
  headers: string;
  cwd: string;
}

const EMPTY: Draft = {
  name: "",
  transport: "stdio",
  command: "",
  args: "",
  env: "",
  url: "",
  headers: "",
  cwd: "",
};

/** A full folder path as this system writes it (App.tsx puts the platform on the page). */
const folderExample = () =>
  document.documentElement.dataset.platform === "darwin"
    ? "/Users/you/my-server"
    : "C:\\Users\\you\\my-server";

/** "KEY=value" (env) or "Name: value" (headers) lines → a map. */
export function parsePairs(text: string, separator: "=" | ":"): Record<string, string> {
  const result: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const index = line.indexOf(separator);
    const key = (index < 0 ? line : line.slice(0, index)).trim();
    if (key) result[key] = index < 0 ? "" : line.slice(index + 1).trim();
  }
  return result;
}

function draftOf(server: McpServerSummary): Draft {
  return {
    id: server.id,
    name: server.name,
    transport: server.transport,
    command: server.command,
    args: server.args.join("\n"),
    // Saved values never reach the window: keys only, blank keeps the saved value.
    env: server.envKeys.map((key) => `${key}=`).join("\n"),
    url: server.url,
    headers: server.headerKeys.map((key) => `${key}: `).join("\n"),
    cwd: server.cwd ?? "",
  };
}

/** `brief` (the All tab of Connections) leaves out the paste box, the link and the form. */
export function McpSettings(props: { query?: string; brief?: boolean } = {}) {
  const [servers, setServerList] = createSignal<McpServerSummary[]>([]);
  /** Every answer that should be a list is treated as one, even when the main process sent none. */
  const setServers = (list: McpServerSummary[] | null | undefined) =>
    setServerList(Array.isArray(list) ? list : []);
  const [json, setJson] = createSignal("");
  const [draft, setDraft] = createSignal<Draft | null>(null);
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [notice, setNotice] = createSignal<string | null>(null);
  const [bots, setBots] = createSignal<BotSummary[]>([]);
  const [testing, setTesting] = createSignal<string | null>(null);
  /** Pasted JSON whose servers clash with saved ones, waiting for the owner's answer (MCP-14). */
  const [conflict, setConflict] = createSignal<{ text: string; names: string[] } | null>(null);
  const [limits, setLimits] = createSignal<string[]>([]);
  let importButton: HTMLButtonElement | undefined;
  let pasteBox: HTMLTextAreaElement | undefined;

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
    } catch (cause) {
      // A program fault (a missing value, a wrong type) is never shown as raw text (S-16).
      if (cause instanceof TypeError || cause instanceof ReferenceError) {
        console.error(cause);
        return;
      }
      // Electron wraps main-process errors; the owner only needs the message itself.
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  }

  // Opening Settings re-reads the PATH, so a just-installed program is found (MCP-3).
  /** The servers were really read: before that the list is not "none added". */
  const [looked, setLooked] = createSignal(false);
  onMount(() => {
    void run(async () => {
      setServers(await window.sahkarmi.mcp.recheck());
      setLooked(true);
    });
    void window.sahkarmi.agent
      .listBots()
      .then(setBots)
      .catch(() => setBots([]));
    void Promise.resolve(window.sahkarmi.agent.getStatus?.())
      .then((status) =>
        setLimits(
          (status?.providers ?? []).flatMap((one) => {
            const ai = PROVIDER_LABELS[one.id];
            if (one.state !== "available") return [];
            if (one.id === "muse") return [toolWord("none-line", { ai })];
            return one.sahkarmiTools === false ? [toolWord("web-line", { ai })] : [];
          }),
        ),
      )
      .catch(() => undefined);
  });

  function importText(text: string, replace: string[] = []) {
    void run(async () => {
      const result = await window.sahkarmi.mcp.importJson(text, replace);
      setServers(result?.servers ?? []);
      setJson("");
      const clashes = result?.conflicts ?? [];
      setConflict(clashes.length > 0 ? { text, names: clashes } : null);
      setNotice(
        [
          result?.added?.length ? t("mcpAdded", { names: result.added.join(", ") }) : "",
          result?.skipped?.length ? t("mcpSkipped", { names: result.skipped.join("; ") }) : "",
        ]
          .filter(Boolean)
          .join(" · ") || null,
      );
    });
  }

  function test(server: McpServerSummary) {
    setTesting(server.id);
    void run(async () => {
      try {
        setServers(await window.sahkarmi.mcp.test(server.id));
      } finally {
        setTesting(null);
      }
    });
  }

  const guided = () => featureOn("mcp-guided-install");
  const fixes = (): ReadonlySet<McpFixAction> =>
    new Set([
      ...BASIC_FIXES,
      ...(guided() ? INSTALL_FIXES : []),
      ...(featureOn("mcp-shared-mode") ? SHARED_FIXES : []),
    ]);
  const [plan, setPlan] = createSignal<McpInstallPlan | null>(null);
  const showPlan = (make: () => Promise<McpInstallPlan>) =>
    void run(async () => setPlan(await make()));

  function fix(server: McpServerSummary, action: McpFixAction) {
    const tool = TOOL_OF[action];
    if (tool) showPlan(() => window.sahkarmi.mcp.planTool(tool));
    else if (action === "edit") setDraft(draftOf(server));
    else if (action === "shared-mode")
      void run(async () => setServers(await window.sahkarmi.mcp.setShared(server.id, true)));
    else if (action === "recheck")
      void run(async () => setServers(await window.sahkarmi.mcp.recheck()));
    else if (action === "retry-long") test(server);
  }

  const edit = (patch: Partial<Draft>) =>
    setDraft((current) => (current ? { ...current, ...patch } : current));

  function saveDraft(current: Draft) {
    const input: McpServerInput = {
      id: current.id,
      name: current.name.trim(),
      transport: current.transport,
      command: current.command,
      args: current.args
        .split(/\r?\n/)
        .map((arg) => arg.trim())
        .filter(Boolean),
      env: parsePairs(current.env, "="),
      url: current.url,
      headers: parsePairs(current.headers, ":"),
      cwd: current.cwd.trim(),
    };
    void run(async () => {
      setServers(await window.sahkarmi.mcp.save(input));
      setDraft(null);
    });
  }

  return (
    <div class="extension-settings">
      <p class="settings-meta">{t("mcpIntro")}</p>
      {/* Said before a tool is attached: which AIs cannot take it (A19 point 2). */}
      <For each={limits()}>{(line) => <p class="settings-meta">{line}</p>}</For>

      <Show when={!props.brief}>
        <label class="extension-field">
          <span>{t("mcpPasteLabel")}</span>
          <textarea
            ref={pasteBox}
            dir="ltr"
            rows={6}
            spellcheck={false}
            placeholder={
              '{\n  "mcpServers": {\n    "github": {\n      "command": "npx",\n      "args": ["-y", "@modelcontextprotocol/server-github"]\n    }\n  }\n}'
            }
            value={json()}
            onInput={(event) => setJson(event.currentTarget.value)}
          />
        </label>
        <div class="settings-buttons">
          <button
            ref={importButton}
            type="button"
            disabled={busy() || !json().trim()}
            onClick={() => importText(json())}
          >
            {t("mcpImport")}
          </button>
        </div>
      </Show>
      <Show when={conflict()}>
        {(current) => (
          <Dialog
            role="alertdialog"
            size="sm"
            class="mcp-card"
            title={t("mcpxConflict", { names: current().names.join(", ") })}
            stay
            locked={busy()}
            // The paste box is emptied after an import, so Import is disabled: focus the box.
            returnFocus={() => (importButton?.disabled ? pasteBox : importButton)}
            onClose={() => setConflict(null)}
            foot={
              <>
                <button
                  type="button"
                  class="dlg-btn"
                  disabled={busy()}
                  onClick={() => setConflict(null)}
                >
                  {t("mcpxKeep")}
                </button>
                <button
                  type="button"
                  class="dlg-danger"
                  disabled={busy()}
                  onClick={() => importText(current().text, current().names)}
                >
                  {t("mcpxReplace")}
                </button>
              </>
            }
          >
            {null}
          </Dialog>
        )}
      </Show>

      <Show when={featureOn("mcp-connector-gallery")}>
        <McpConnectorGallery
          query={props.query}
          busy={busy()}
          run={(action) => void run(action)}
          onServers={(list, name) => {
            setServers(list);
            // Saved switched off; the owner presses Test server (nothing starts by itself).
            setNotice(t("mcpcAddedNotice", { name }));
          }}
        />
      </Show>

      <Show when={!props.brief}>
        <McpGithubConnect
          busy={busy()}
          run={(action) => void run(action)}
          onLegacyJson={setJson}
          onServers={(list, name) => {
            setServers(list);
            // Test right away, so the owner sees at once whether it works (audit §11.7).
            const added = list.find((server) => server.name === name);
            if (added) test(added);
          }}
          {...(guided()
            ? {
                onInstall: (analysis, candidate, name, env) =>
                  showPlan(() =>
                    window.sahkarmi.mcp.planInstall(analysis.id, candidate.id, name, env),
                  ),
                onSkillRoute: (analysis) =>
                  showPlan(() => window.sahkarmi.mcp.planSkill(analysis.id)),
                onAdapter: (analysis, name) =>
                  void run(async () =>
                    setServers(await window.sahkarmi.mcp.addAdapter(analysis.id, name)),
                  ),
              }
            : {})}
        />
      </Show>

      <Show when={plan()} keyed>
        {(current) => (
          <McpInstallCard
            plan={current}
            onServers={setServers}
            onDone={() => void window.sahkarmi.mcp.recheck().then(setServers)}
            onClose={() => setPlan(null)}
          />
        )}
      </Show>

      <Show
        when={draft()}
        fallback={
          <Show when={!props.brief}>
            <div class="settings-buttons">
              <button type="button" disabled={busy()} onClick={() => setDraft({ ...EMPTY })}>
                {t("mcpAddByHand")}
              </button>
            </div>
          </Show>
        }
      >
        {(current) => (
          <div class="extension-form">
            <label class="extension-field">
              <span>{t("mcpName")}</span>
              <input
                value={current().name}
                placeholder="github"
                onInput={(event) => edit({ name: event.currentTarget.value })}
              />
            </label>
            <div class="extension-field">
              <span>{t("mcpTransport")}</span>
              <div class="segmented">
                <button
                  type="button"
                  classList={{ "segmented-active": current().transport === "stdio" }}
                  onClick={() => edit({ transport: "stdio" })}
                >
                  {t("mcpLocal")}
                </button>
                <button
                  type="button"
                  classList={{ "segmented-active": current().transport === "http" }}
                  onClick={() => edit({ transport: "http" })}
                >
                  {t("mcpRemote")}
                </button>
              </div>
            </div>
            <Show
              when={current().transport === "stdio"}
              fallback={
                <>
                  <label class="extension-field">
                    <span>{t("mcpUrl")}</span>
                    <input
                      type="url"
                      value={current().url}
                      placeholder="https://example.com/mcp"
                      onInput={(event) => edit({ url: event.currentTarget.value })}
                    />
                  </label>
                  <label class="extension-field">
                    <span>{t("mcpHeaders")}</span>
                    <textarea
                      rows={2}
                      spellcheck={false}
                      value={current().headers}
                      placeholder="Authorization: Bearer ..."
                      onInput={(event) => edit({ headers: event.currentTarget.value })}
                    />
                  </label>
                </>
              }
            >
              <label class="extension-field">
                <span>{t("mcpCommand")}</span>
                <input
                  value={current().command}
                  placeholder="npx"
                  onInput={(event) => edit({ command: event.currentTarget.value })}
                />
              </label>
              <label class="extension-field">
                <span>{t("mcpArgs")}</span>
                <textarea
                  rows={3}
                  spellcheck={false}
                  value={current().args}
                  placeholder={"-y\n@modelcontextprotocol/server-github"}
                  onInput={(event) => edit({ args: event.currentTarget.value })}
                />
              </label>
              <label class="extension-field">
                <span>{t("mcpxCwd")}</span>
                <input
                  value={current().cwd}
                  placeholder={folderExample()}
                  onInput={(event) => edit({ cwd: event.currentTarget.value })}
                />
              </label>
              <label class="extension-field">
                <span>{t("mcpEnv")}</span>
                <textarea
                  rows={2}
                  spellcheck={false}
                  value={current().env}
                  placeholder="GITHUB_PERSONAL_ACCESS_TOKEN=..."
                  onInput={(event) => edit({ env: event.currentTarget.value })}
                />
              </label>
            </Show>
            <Show when={current().id}>
              <p class="settings-meta">{t("mcpSecretKept")}</p>
            </Show>
            <div class="settings-buttons">
              <button type="button" disabled={busy()} onClick={() => saveDraft(current())}>
                {t("mcpSave")}
              </button>
              <button type="button" disabled={busy()} onClick={() => setDraft(null)}>
                {t("mcpCancel")}
              </button>
            </div>
          </div>
        )}
      </Show>

      <Show when={notice()}>
        <p class="settings-meta" role="status">
          {notice()}
        </p>
      </Show>
      <Show when={error()}>
        <p class="center-view-error" role="alert">
          {error()}
        </p>
      </Show>

      <h3>{t("mcpServers")}</h3>
      <div class="settings-buttons">
        <button
          type="button"
          disabled={busy()}
          onClick={() =>
            void run(async () => {
              setServers(await window.sahkarmi.mcp.recheck());
              setLooked(true);
            })
          }
        >
          {t("mcpxRecheck")}
        </button>
      </div>
      <p class="settings-meta">{t("mcpxRecheckHint")}</p>
      <Show when={testing()}>
        <p class="settings-meta" role="status">
          {t("mcpxTesting")}
        </p>
      </Show>
      <Show
        when={servers().length > 0}
        fallback={
          <Show
            when={looked()}
            fallback={
              <Show when={busy()}>
                <Loading />
              </Show>
            }
          >
            <p class="settings-meta">{t("mcpNone")}</p>
          </Show>
        }
      >
        <ul class="extension-list">
          <For each={servers()}>
            {(server) => (
              <McpServerRow
                server={server}
                bots={bots()}
                busy={busy()}
                fixes={fixes()}
                onToggle={() =>
                  void run(async () =>
                    setServers(await window.sahkarmi.mcp.setEnabled(server.id, !server.enabled)),
                  )
                }
                onEdit={() => setDraft(draftOf(server))}
                onRemove={() =>
                  void run(async () => setServers(await window.sahkarmi.mcp.remove(server.id)))
                }
                onTest={() => test(server)}
                onFix={(action) => fix(server, action)}
                {...(featureOn("mcp-shared-mode")
                  ? {
                      onShared: (shared: boolean) =>
                        void run(async () =>
                          setServers(await window.sahkarmi.mcp.setShared(server.id, shared)),
                        ),
                    }
                  : {})}
                onCoworkers={(ids) =>
                  void run(async () =>
                    setServers(await window.sahkarmi.mcp.setCoworkers(server.id, ids)),
                  )
                }
              />
            )}
          </For>
        </ul>
      </Show>
      <p class="settings-meta">{t("mcpRestartNote")}</p>
      <p class="settings-meta">{t("mcpTrustNote")}</p>
    </div>
  );
}
