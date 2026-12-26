import { contextBridge, ipcRenderer, webFrame, webUtils } from "electron";
import {
  type AgentEvent,
  type AiRuntimeStatus,
  type AttachmentImportEvent,
  type ImportAttachmentsInput,
  IPC_CHANNELS,
  type LiveAppCall,
  type LiveCommand,
  type LiveContext,
  type LiveHubState,
  type LiveRealtimeEvent,
  type ProviderSetupState,
  type SahkarmiDesktopApi,
  type UpdateStatus,
  type VoiceState,
} from "../shared/ipc";

type AttachmentImportListener = (event: AttachmentImportEvent) => void;

/** Pages that want to hear about dropped or pasted files (see agent.onAttachmentImport). */
const businessRecords = (call: string, input: object) =>
  ipcRenderer.invoke(IPC_CHANNELS.businessRecords, { ...input, call });
const importListeners = new Set<AttachmentImportListener>();

function announceImport(event: AttachmentImportEvent): void {
  for (const listener of importListeners) listener(event);
}

/** Turns dropped or pasted files into draft attachments, reporting progress to the listeners. */
async function importFiles(files: readonly File[]): Promise<void> {
  if (files.length === 0) return;
  const requestId = crypto.randomUUID();
  announceImport({ type: "started", requestId });
  try {
    const input: ImportAttachmentsInput = { paths: [], data: [] };
    for (const file of files) {
      const path = webUtils.getPathForFile(file);
      if (path) {
        input.paths.push(path);
        continue;
      }
      // A pasted screenshot or other in-memory file has no path: send its bytes instead.
      input.data.push({
        name: file.name || `pasted-${Date.now()}.png`,
        mimeType: file.type,
        bytes: new Uint8Array(await file.arrayBuffer()),
      });
    }
    const attachments = await ipcRenderer.invoke(IPC_CHANNELS.agentImportAttachments, input);
    announceImport({ type: "completed", requestId, attachments });
  } catch (error) {
    announceImport({
      type: "error",
      requestId,
      message: error instanceof Error ? error.message : String(error),
    });
  }
}

function filesOf(list: FileList | readonly File[] | null | undefined): File[] {
  return list ? Array.from(list) : [];
}

window.addEventListener("dragover", (event) => {
  const items = event.dataTransfer?.items;
  if (items && Array.from(items).some((item) => item.kind === "file")) event.preventDefault();
});

window.addEventListener("drop", (event) => {
  const files = filesOf(event.dataTransfer?.files);
  if (files.length === 0) return;
  event.preventDefault();
  void importFiles(files);
});

window.addEventListener("paste", (event) => {
  const files = filesOf(event.clipboardData?.files);
  if (files.length === 0) return;
  event.preventDefault();
  void importFiles(files);
});

/**
 * The window loads while the main process is still starting its services. This resolves on the
 * app:ready message, or as soon as app:is-ready answers true (the message may have been sent
 * before this script ran, and the handler exists from the first moment of start-up).
 */
const mainReady = new Promise<void>((resolve) => {
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    resolve();
  };
  ipcRenderer.once(IPC_CHANNELS.appReady, finish);
  const ask = () => {
    if (done) return;
    ipcRenderer.invoke(IPC_CHANNELS.appIsReady).then(
      (ready) => (ready ? finish() : setTimeout(ask, 100)),
      () => setTimeout(ask, 100),
    );
  };
  ask();
});

const sahkarmiApi: SahkarmiDesktopApi = {
  ready: () => mainReady,
  firstScreenShown: () => ipcRenderer.send(IPC_CHANNELS.appFirstScreen),
  setTheme: (theme) => ipcRenderer.invoke(IPC_CHANNELS.setTheme, theme),
  readClipboardText: () => ipcRenderer.invoke(IPC_CHANNELS.readClipboardText),
  setKeepAwake: (on) => {
    void ipcRenderer.invoke(IPC_CHANNELS.powerKeepAwake, on === true).catch(() => undefined);
  },
  setUiZoom: (factor) => {
    if (Number.isFinite(factor) && factor >= 0.5 && factor <= 2) webFrame.setZoomFactor(factor);
  },
  getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.getAppInfo),
  getSetupState: () => ipcRenderer.invoke(IPC_CHANNELS.getSetupState),
  saveSetup: (input) => ipcRenderer.invoke(IPC_CHANNELS.saveSetup, input),
  getMacPermissions: () => ipcRenderer.invoke(IPC_CHANNELS.getMacPermissions),
  requestMacPermission: (permission) =>
    ipcRenderer.invoke(IPC_CHANNELS.requestMacPermission, permission),
  openExternal: (destination) => ipcRenderer.invoke(IPC_CHANNELS.openExternal, destination),
  openUrl: (url) => ipcRenderer.invoke(IPC_CHANNELS.openUrl, url),
  vault: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.vaultList),
    save: (input) => ipcRenderer.invoke(IPC_CHANNELS.vaultSave, input),
    remove: (id) => ipcRenderer.invoke(IPC_CHANNELS.vaultRemove, id),
    importCsv: (text) => ipcRenderer.invoke(IPC_CHANNELS.vaultImport, text),
  },
  ownAi: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.ownAiList),
    save: (input) => ipcRenderer.invoke(IPC_CHANNELS.ownAiSave, input),
    remove: (id) => ipcRenderer.invoke(IPC_CHANNELS.ownAiRemove, id),
    findModels: (input) => ipcRenderer.invoke(IPC_CHANNELS.ownAiFindModels, input),
    detect: () => ipcRenderer.invoke(IPC_CHANNELS.ownAiDetect),
    testKey: (input) => ipcRenderer.invoke(IPC_CHANNELS.ownAiTestKey, input),
  },
  live: {
    status: () => ipcRenderer.invoke(IPC_CHANNELS.liveStatus),
    start: () => ipcRenderer.invoke(IPC_CHANNELS.liveStart),
    stop: (botId) => ipcRenderer.invoke(IPC_CHANNELS.liveStop, botId ?? ""),
    authorize: (botId, sessionId) =>
      ipcRenderer.invoke(IPC_CHANNELS.liveAuthorize, botId, sessionId),
    decideByVoice: (input) => ipcRenderer.invoke(IPC_CHANNELS.liveDecideByVoice, input),
    attachScreen: (force) => ipcRenderer.invoke(IPC_CHANNELS.liveAttachScreen, force === true),
    realtimeOptions: () => ipcRenderer.invoke(IPC_CHANNELS.liveRealtimeOptions),
    realtimeStart: (connectionId, botName) =>
      ipcRenderer.invoke(IPC_CHANNELS.liveRealtimeStart, connectionId, botName),
    realtimeAudio: (pcm16) => ipcRenderer.invoke(IPC_CHANNELS.liveRealtimeAudio, pcm16),
    realtimeText: (text) => ipcRenderer.invoke(IPC_CHANNELS.liveRealtimeText, text),
    realtimeStop: () => ipcRenderer.invoke(IPC_CHANNELS.liveRealtimeStop),
    appReply: (requestId, text) => ipcRenderer.invoke(IPC_CHANNELS.liveAppReply, requestId, text),
    askCommand: (input) => ipcRenderer.invoke(IPC_CHANNELS.liveAskCommand, input),
    report: (sessionId, change) =>
      ipcRenderer.invoke(IPC_CHANNELS.liveHubReport, sessionId, change),
    hubState: () => ipcRenderer.invoke(IPC_CHANNELS.liveHubGet),
    onHubState: (listener) => {
      const forward = (_event: Electron.IpcRendererEvent, state: LiveHubState) => listener(state);
      ipcRenderer.on(IPC_CHANNELS.liveHubState, forward);
      return () => ipcRenderer.removeListener(IPC_CHANNELS.liveHubState, forward);
    },
    command: (command) => ipcRenderer.invoke(IPC_CHANNELS.liveHubCommand, command),
    onCommand: (listener) => {
      const forward = (_event: Electron.IpcRendererEvent, command: LiveCommand) =>
        listener(command);
      ipcRenderer.on(IPC_CHANNELS.liveCommandRun, forward);
      return () => ipcRenderer.removeListener(IPC_CHANNELS.liveCommandRun, forward);
    },
    setContext: (context) => ipcRenderer.invoke(IPC_CHANNELS.liveContextSet, context),
    context: () => ipcRenderer.invoke(IPC_CHANNELS.liveContextGet),
    onContext: (listener) => {
      const forward = (_event: Electron.IpcRendererEvent, context: LiveContext) =>
        listener(context);
      ipcRenderer.on(IPC_CHANNELS.liveContextEvent, forward);
      return () => ipcRenderer.removeListener(IPC_CHANNELS.liveContextEvent, forward);
    },
    app: (call) => ipcRenderer.invoke(IPC_CHANNELS.liveAppCall, call),
    onAppCall: (listener) => {
      const forward = (_event: Electron.IpcRendererEvent, id: string, call: LiveAppCall) =>
        listener(id, call);
      ipcRenderer.on(IPC_CHANNELS.liveAppCallRun, forward);
      return () => ipcRenderer.removeListener(IPC_CHANNELS.liveAppCallRun, forward);
    },
    appAnswer: (id, result, showWindow) =>
      ipcRenderer.invoke(IPC_CHANNELS.liveAppCallAnswer, id, result, showWindow),
    approvalShown: (approvalId) => ipcRenderer.invoke(IPC_CHANNELS.liveApprovalShown, approvalId),
    fitPopup: (height) => ipcRenderer.invoke(IPC_CHANNELS.livePopupFit, height),
    closePopup: () => ipcRenderer.invoke(IPC_CHANNELS.livePopupClose),
    instant: (sessionId, command) =>
      ipcRenderer.invoke(IPC_CHANNELS.liveInstant, sessionId, command),
    frontControl: (sessionId, name) =>
      ipcRenderer.invoke(IPC_CHANNELS.liveFrontControl, sessionId, name),
    timing: (kind, ms) => ipcRenderer.invoke(IPC_CHANNELS.liveTiming, kind, ms),
    shortcut: () => ipcRenderer.invoke(IPC_CHANNELS.handsOnShortcutGet),
    setShortcut: (change) => ipcRenderer.invoke(IPC_CHANNELS.handsOnShortcutSet, change),
    onRealtimeEvent: (listener) => {
      const forward = (_event: Electron.IpcRendererEvent, payload: LiveRealtimeEvent) =>
        listener(payload);
      ipcRenderer.on(IPC_CHANNELS.liveRealtimeEvent, forward);
      return () => ipcRenderer.removeListener(IPC_CHANNELS.liveRealtimeEvent, forward);
    },
  },
  devices: {
    state: () => ipcRenderer.invoke(IPC_CHANNELS.devicesState),
    refresh: () => ipcRenderer.invoke(IPC_CHANNELS.devicesRefresh),
  },
  browserProfiles: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.browserProfilesList),
    save: (input) => ipcRenderer.invoke(IPC_CHANNELS.browserProfilesSave, input),
    remove: (id) => ipcRenderer.invoke(IPC_CHANNELS.browserProfilesRemove, id),
    assign: (botId, profileId) =>
      ipcRenderer.invoke(IPC_CHANNELS.browserProfilesAssign, { botId, profileId }),
  },
  usageCount: {
    get: () => ipcRenderer.invoke(IPC_CHANNELS.usageCountGet),
    set: (enabled) => ipcRenderer.invoke(IPC_CHANNELS.usageCountSet, enabled),
    shareLink: () => ipcRenderer.invoke(IPC_CHANNELS.usageShareLink),
  },
  siteNotes: {
    get: (screen) => ipcRenderer.invoke(IPC_CHANNELS.siteNotesGet, screen ?? null),
    answer: (id, choice) => ipcRenderer.invoke(IPC_CHANNELS.siteNotesAnswer, { id, choice }),
    skip: (id) => ipcRenderer.invoke(IPC_CHANNELS.siteNotesSkip, { id }),
    note: (id, state) => ipcRenderer.invoke(IPC_CHANNELS.siteNotesNote, { id, state }),
    pro: (kind, value) => ipcRenderer.invoke(IPC_CHANNELS.siteNotesPro, { kind, value }),
    waitlist: (email) => ipcRenderer.invoke(IPC_CHANNELS.siteNotesWaitlist, { email }),
  },
  usageSignals: {
    get: () => ipcRenderer.invoke(IPC_CHANNELS.usageSignalsGet),
    set: (enabled) => ipcRenderer.invoke(IPC_CHANNELS.usageSignalsSet, enabled),
    note: (kind, value) => ipcRenderer.invoke(IPC_CHANNELS.usageSignalsNote, kind, value),
  },
  agent: {
    getStatus: () => ipcRenderer.invoke(IPC_CHANNELS.agentGetStatus),
    getUsage: () => ipcRenderer.invoke(IPC_CHANNELS.agentGetUsage),
    listModels: () => ipcRenderer.invoke(IPC_CHANNELS.agentListModels),
    listBots: () => ipcRenderer.invoke(IPC_CHANNELS.agentListBots),
    createBot: (workspaceId, name, about) =>
      ipcRenderer.invoke(IPC_CHANNELS.agentCreateBot, workspaceId, name, about),
    teamAis: (workspaceId) => ipcRenderer.invoke(IPC_CHANNELS.agentTeamAis, workspaceId),
    updateBot: (input) => ipcRenderer.invoke(IPC_CHANNELS.agentUpdateBot, input),
    deleteBot: (botId) => ipcRenderer.invoke(IPC_CHANNELS.agentDeleteBot, botId),
    readConversation: (botId, options) =>
      ipcRenderer.invoke(IPC_CHANNELS.agentReadConversation, botId, options),
    chooseAttachments: () => ipcRenderer.invoke(IPC_CHANNELS.agentChooseAttachments),
    onAttachmentImport: (listener) => {
      importListeners.add(listener);
      return () => {
        importListeners.delete(listener);
      };
    },
    discardDraftAttachment: (attachmentId) =>
      ipcRenderer.invoke(IPC_CHANNELS.agentDiscardDraftAttachment, attachmentId),
    openAttachment: (input) => ipcRenderer.invoke(IPC_CHANNELS.agentOpenAttachment, input),
    dashboardPdf: (attachmentId, language) =>
      ipcRenderer.invoke(IPC_CHANNELS.agentDashboardPdf, { attachmentId, language }),
    previewDocument: (attachmentId) =>
      ipcRenderer.invoke(IPC_CHANNELS.agentPreviewDocument, attachmentId),
    onPreviewLink: (listener) => {
      const handler = (_event: unknown, url: unknown) => {
        if (typeof url === "string") listener(url);
      };
      ipcRenderer.on(IPC_CHANNELS.previewLinkAsked, handler);
      return () => ipcRenderer.removeListener(IPC_CHANNELS.previewLinkAsked, handler);
    },
    sendMessage: (input) => ipcRenderer.invoke(IPC_CHANNELS.agentSendMessage, input),
    answerWith: (input) => ipcRenderer.invoke(IPC_CHANNELS.agentAnswerWith, input),
    startAnyway: (botId) => ipcRenderer.invoke(IPC_CHANNELS.agentStartAnyway, botId),
    setMessageReaction: (input) => ipcRenderer.invoke(IPC_CHANNELS.agentSetMessageReaction, input),
    listQueue: (botId) => ipcRenderer.invoke(IPC_CHANNELS.agentListQueue, botId),
    cancelQueuedMessage: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.agentCancelQueuedMessage, input),
    setQueuePaused: (input) => ipcRenderer.invoke(IPC_CHANNELS.agentSetQueuePaused, input),
    interrupt: (input) => ipcRenderer.invoke(IPC_CHANNELS.agentInterrupt, input),
    respondToPrompt: (input) => ipcRenderer.invoke(IPC_CHANNELS.agentRespondToPrompt, input),
    onEvent: (listener) => {
      const forward = (_event: Electron.IpcRendererEvent, payload: AgentEvent) => listener(payload);
      ipcRenderer.on(IPC_CHANNELS.agentEvent, forward);
      return () => ipcRenderer.removeListener(IPC_CHANNELS.agentEvent, forward);
    },
    refreshModels: () => ipcRenderer.invoke(IPC_CHANNELS.agentRefreshModels),
    probeProviders: () => ipcRenderer.invoke(IPC_CHANNELS.agentProbeProviders),
    setOnScreen: (botId) => ipcRenderer.invoke(IPC_CHANNELS.agentOnScreen, botId),
    warmFreeAi: () => ipcRenderer.invoke(IPC_CHANNELS.agentWarmFreeAi),
    searchMessages: (input) => ipcRenderer.invoke(IPC_CHANNELS.agentSearchMessages, input),
    importData: (data) =>
      ipcRenderer.invoke(IPC_CHANNELS.agentImportAttachments, { paths: [], data }),
    readInstructions: (botId) => ipcRenderer.invoke(IPC_CHANNELS.agentReadInstructions, botId),
    saveInstructions: (input) => ipcRenderer.invoke(IPC_CHANNELS.agentSaveInstructions, input),
    revealInstructions: (botId) => ipcRenderer.invoke(IPC_CHANNELS.agentRevealInstructions, botId),
    branchConversation: (input) => ipcRenderer.invoke(IPC_CHANNELS.agentBranchConversation, input),
    hideMessage: (input) => ipcRenderer.invoke(IPC_CHANNELS.agentHideMessage, input),
    clearConversation: (botId) => ipcRenderer.invoke(IPC_CHANNELS.agentClearConversation, botId),
    sendQueuedNow: (input) => ipcRenderer.invoke(IPC_CHANNELS.agentSendQueuedNow, input),
    editQueuedMessage: (input) => ipcRenderer.invoke(IPC_CHANNELS.agentEditQueuedMessage, input),
    moveQueuedMessage: (input) => ipcRenderer.invoke(IPC_CHANNELS.agentMoveQueuedMessage, input),
    rerunInterrupted: (input) => ipcRenderer.invoke(IPC_CHANNELS.agentRerunInterrupted, input),
    dismissInterrupted: (input) => ipcRenderer.invoke(IPC_CHANNELS.agentDismissInterrupted, input),
  },
  browser: {
    open: (input) => ipcRenderer.invoke(IPC_CHANNELS.browserOpen, input),
    activate: (tabId) => ipcRenderer.invoke(IPC_CHANNELS.browserActivate, tabId),
    close: (tabId) => ipcRenderer.invoke(IPC_CHANNELS.browserClose, tabId),
    listTabs: () => ipcRenderer.invoke(IPC_CHANNELS.browserListTabs),
    getControlState: () => ipcRenderer.invoke(IPC_CHANNELS.browserGetControlState),
    setVisible: (input) => ipcRenderer.invoke(IPC_CHANNELS.browserSetVisible, input),
    navigate: (tabId, action) =>
      ipcRenderer.invoke(IPC_CHANNELS.browserNavigate, { tabId, action }),
    getTakeover: () => ipcRenderer.invoke(IPC_CHANNELS.browserGetTakeover),
    takeOver: () => ipcRenderer.invoke(IPC_CHANNELS.browserTakeOver),
    handBack: (note, botId) =>
      ipcRenderer.invoke(IPC_CHANNELS.browserHandBack, note ?? null, botId ?? null),
    teachStart: () => ipcRenderer.invoke(IPC_CHANNELS.browserTeachStart),
    teachStop: () => ipcRenderer.invoke(IPC_CHANNELS.browserTeachStop),
    teachCount: () => ipcRenderer.invoke(IPC_CHANNELS.browserTeachCount),
    declineTakeover: (note, botId) =>
      ipcRenderer.invoke(IPC_CHANNELS.browserDeclineTakeover, note ?? null, botId ?? null),
    preview: (tabId, fullSize) =>
      ipcRenderer.invoke(IPC_CHANNELS.browserPreview, tabId, fullSize === true),
    recentlyClosed: (botId) => ipcRenderer.invoke(IPC_CHANNELS.browserRecentlyClosed, botId),
    tidiedSeen: () => ipcRenderer.invoke(IPC_CHANNELS.browserTidiedSeen),
    answerShow: (requestId, shown) =>
      ipcRenderer.invoke(IPC_CHANNELS.browserAnswerShow, { requestId, shown }),
    listSecureInputs: () => ipcRenderer.invoke(IPC_CHANNELS.secureInputList),
    permissionAsks: () => ipcRenderer.invoke(IPC_CHANNELS.browserPermissionList),
    answerPermission: (id, decision) =>
      ipcRenderer.invoke(IPC_CHANNELS.browserPermissionAnswer, { id, decision }),
    submitSecureInput: (input) => ipcRenderer.invoke(IPC_CHANNELS.secureInputSubmit, input),
    dismissSecureInput: (id) => ipcRenderer.invoke(IPC_CHANNELS.secureInputDismiss, id),
    takeOverSecureInput: (id) => ipcRenderer.invoke(IPC_CHANNELS.secureInputTakeOver, id),
    fillSecureInputFromVault: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.secureInputFillFromVault, input),
  },
  team: {
    listWorkspaces: () => ipcRenderer.invoke(IPC_CHANNELS.teamListWorkspaces),
    createWorkspace: (name) => ipcRenderer.invoke(IPC_CHANNELS.teamCreateWorkspace, name),
    renameWorkspace: (workspaceId, name) =>
      ipcRenderer.invoke(IPC_CHANNELS.teamRenameWorkspace, { workspaceId, name }),
    setActiveWorkspace: (workspaceId) =>
      ipcRenderer.invoke(IPC_CHANNELS.teamSetActiveWorkspace, workspaceId),
    deleteWorkspace: (input) => ipcRenderer.invoke(IPC_CHANNELS.teamDeleteWorkspace, input),
    setWorkspaceCeo: (workspaceId, botId) =>
      ipcRenderer.invoke(IPC_CHANNELS.teamSetWorkspaceCeo, { workspaceId, botId }),
    createFolder: (input) => ipcRenderer.invoke(IPC_CHANNELS.teamCreateFolder, input),
    renameFolder: (folderId, name) =>
      ipcRenderer.invoke(IPC_CHANNELS.teamRenameFolder, { folderId, name }),
    moveFolder: (folderId, parentId) =>
      ipcRenderer.invoke(IPC_CHANNELS.teamMoveFolder, { folderId, parentId }),
    reorderFolder: (folderId, direction) =>
      ipcRenderer.invoke(IPC_CHANNELS.teamReorderFolder, { folderId, direction }),
    deleteFolder: (folderId) => ipcRenderer.invoke(IPC_CHANNELS.teamDeleteFolder, folderId),
    setBotFolder: (botId, folderId) =>
      ipcRenderer.invoke(IPC_CHANNELS.teamSetBotFolder, { botId, folderId }),
    unbindPublishingAccount: (botId, platform, source) =>
      ipcRenderer.invoke(IPC_CHANNELS.teamUnbindPublishingAccount, { botId, platform, source }),
  },
  approvals: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.approvalsList),
    decide: (input) => ipcRenderer.invoke(IPC_CHANNELS.approvalsDecide, input),
    listAuthority: () => ipcRenderer.invoke(IPC_CHANNELS.approvalsListAuthority),
    grantAuthority: (input) => ipcRenderer.invoke(IPC_CHANNELS.approvalsGrantAuthority, input),
    revokeAuthority: (grantId) =>
      ipcRenderer.invoke(IPC_CHANNELS.approvalsRevokeAuthority, grantId),
  },
  permissions: {
    get: () => ipcRenderer.invoke(IPC_CHANNELS.permissionsGet),
    setLevel: (category, level) =>
      ipcRenderer.invoke(IPC_CHANNELS.permissionsSetLevel, { category, level }),
    addGrant: (input) => ipcRenderer.invoke(IPC_CHANNELS.permissionsAddGrant, input),
    alwaysOffered: (botId, category) =>
      ipcRenderer.invoke(IPC_CHANNELS.permissionsAlwaysOffered, botId, category),
    allowAlways: (botId, category) =>
      ipcRenderer.invoke(IPC_CHANNELS.permissionsAllowAlways, botId, category),
    revokeGrant: (grantId) => ipcRenderer.invoke(IPC_CHANNELS.permissionsRevokeGrant, grantId),
    audit: () => ipcRenderer.invoke(IPC_CHANNELS.permissionsAudit),
    clearAudit: () => ipcRenderer.invoke(IPC_CHANNELS.permissionsClearAudit),
    setAutoMode: (enabled) => ipcRenderer.invoke(IPC_CHANNELS.permissionsSetAutoMode, enabled),
    setAskStyle: (style) => ipcRenderer.invoke(IPC_CHANNELS.permissionsSetAskStyle, style),
    setProtection: (which, enabled) =>
      ipcRenderer.invoke(IPC_CHANNELS.permissionsSetProtection, { which, enabled }),
    setDesktopEngine: (engine) =>
      ipcRenderer.invoke(IPC_CHANNELS.permissionsSetDesktopEngine, engine),
    installHandsOn: () => ipcRenderer.invoke(IPC_CHANNELS.permissionsHandsOnInstall),
    removeHandsOn: () => ipcRenderer.invoke(IPC_CHANNELS.permissionsHandsOnRemove),
    setAskLess: (enabled) => ipcRenderer.invoke(IPC_CHANNELS.permissionsSetAskLess, enabled),
  },
  usage: {
    overview: () => ipcRenderer.invoke(IPC_CHANNELS.usageOverview),
    refresh: () => ipcRenderer.invoke(IPC_CHANNELS.usageRefresh),
    clear: () => ipcRenderer.invoke(IPC_CHANNELS.usageClear),
  },
  features: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.featuresList),
    setEnabled: (featureId, enabled) =>
      ipcRenderer.invoke(IPC_CHANNELS.featuresSetEnabled, { featureId, enabled }),
    previewManifest: (json) => ipcRenderer.invoke(IPC_CHANNELS.featuresPreviewManifest, json),
    applyManifest: (json) => ipcRenderer.invoke(IPC_CHANNELS.featuresApplyManifest, json),
    resetCatalogue: () => ipcRenderer.invoke(IPC_CHANNELS.featuresResetCatalogue),
  },
  business: {
    integrations: () => ipcRenderer.invoke(IPC_CHANNELS.businessIntegrations),
    listTargets: () => ipcRenderer.invoke(IPC_CHANNELS.businessListTargets),
    saveTarget: (input) => ipcRenderer.invoke(IPC_CHANNELS.businessSaveTarget, input),
    deleteTarget: (targetId) => ipcRenderer.invoke(IPC_CHANNELS.businessDeleteTarget, targetId),
    records: {
      pick: (input) => businessRecords("pick", input),
      take: (input) => businessRecords("take", input),
      sample: (input) => businessRecords("sample", input),
      sources: (input) => businessRecords("sources", input),
      removeSource: (input) => businessRecords("removeSource", input),
      same: (input) => businessRecords("same", input),
      settleSame: (input) => businessRecords("settleSame", input),
      leaks: (input) => businessRecords("leaks", input),
      settleFinding: (input) => businessRecords("settleFinding", input),
      leakSettings: (input) => businessRecords("leakSettings", input),
      cards: (input) => businessRecords("cards", input),
      answerCard: (input) => businessRecords("answerCard", input),
      cardNever: (input) => businessRecords("cardNever", input),
      cardSettings: (input) => businessRecords("cardSettings", input),
      value: (input) => businessRecords("value", input),
      changeValue: (input) => businessRecords("changeValue", input),
      pickPaper: (input) => businessRecords("pickPaper", input),
      exportValue: (input) => businessRecords("exportValue", input),
      open: (input) => businessRecords("open", input),
      export: (input) => businessRecords("export", input),
    },
  },
  sponsor: {
    show: (place) => ipcRenderer.invoke(IPC_CHANNELS.sponsorShow, place),
    note: (what, place, id) => ipcRenderer.invoke(IPC_CHANNELS.sponsorNote, what, place, id),
  },
  marketplace: {
    installedSkills: () => ipcRenderer.invoke(IPC_CHANNELS.marketplaceInstalledSkills),
    installSkill: (skillId) => ipcRenderer.invoke(IPC_CHANNELS.marketplaceInstallSkill, skillId),
    uninstallSkill: (skillId) =>
      ipcRenderer.invoke(IPC_CHANNELS.marketplaceUninstallSkill, skillId),
    learnedSkills: () => ipcRenderer.invoke(IPC_CHANNELS.marketplaceLearnedSkills),
    removeLearnedSkill: (skillId) =>
      ipcRenderer.invoke(IPC_CHANNELS.marketplaceRemoveLearnedSkill, skillId),
  },
  schedules: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.schedulesList),
    create: (input) => ipcRenderer.invoke(IPC_CHANNELS.schedulesCreate, input),
    setEnabled: (scheduleId, enabled) =>
      ipcRenderer.invoke(IPC_CHANNELS.schedulesSetEnabled, { scheduleId, enabled }),
    delete: (scheduleId) => ipcRenderer.invoke(IPC_CHANNELS.schedulesDelete, scheduleId),
    runNow: (scheduleId) => ipcRenderer.invoke(IPC_CHANNELS.schedulesRunNow, scheduleId),
    setSendToPhone: (scheduleId, on) =>
      ipcRenderer.invoke(IPC_CHANNELS.schedulesSetSendToPhone, { scheduleId, on }),
  },
  learn: {
    windows: () => ipcRenderer.invoke(IPC_CHANNELS.learnWindows),
    pickFolder: () => ipcRenderer.invoke(IPC_CHANNELS.learnFolder),
    pickFile: () => ipcRenderer.invoke(IPC_CHANNELS.learnFile),
    start: (input) => ipcRenderer.invoke(IPC_CHANNELS.learnStart, input),
    state: () => ipcRenderer.invoke(IPC_CHANNELS.learnState),
    pause: (paused) => ipcRenderer.invoke(IPC_CHANNELS.learnPause, paused),
    note: (text) => ipcRenderer.invoke(IPC_CHANNELS.learnNote, text),
    stop: () => ipcRenderer.invoke(IPC_CHANNELS.learnStop),
  },
  workflows: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.workflowGraphsList),
    save: (input) => ipcRenderer.invoke(IPC_CHANNELS.workflowGraphsSave, input),
    delete: (workflowId) => ipcRenderer.invoke(IPC_CHANNELS.workflowGraphsDelete, workflowId),
    run: (workflowId) => ipcRenderer.invoke(IPC_CHANNELS.workflowGraphsRun, workflowId),
    stop: (runId) => ipcRenderer.invoke(IPC_CHANNELS.workflowGraphsStop, runId),
    reply: (input) => ipcRenderer.invoke(IPC_CHANNELS.workflowGraphsReply, input),
    stepIO: (input) => ipcRenderer.invoke(IPC_CHANNELS.workflowGraphsStepIO, input),
    test: (input) => ipcRenderer.invoke(IPC_CHANNELS.workflowGraphsTest, input),
    versions: (workflowId) => ipcRenderer.invoke(IPC_CHANNELS.workflowGraphsVersions, workflowId),
    webhook: (workflowId) => ipcRenderer.invoke(IPC_CHANNELS.workflowGraphsWebhook, workflowId),
  },
  packs: {
    draft: (source) => ipcRenderer.invoke(IPC_CHANNELS.packsDraft, source),
    save: (pack) => ipcRenderer.invoke(IPC_CHANNELS.packsSave, pack),
    open: () => ipcRenderer.invoke(IPC_CHANNELS.packsOpen),
    waiting: () => ipcRenderer.invoke(IPC_CHANNELS.packsWaiting),
    add: (pack, workspaceId) => ipcRenderer.invoke(IPC_CHANNELS.packsAdd, { pack, workspaceId }),
    onWaiting: (listener) => {
      const forward = () => listener();
      ipcRenderer.on(IPC_CHANNELS.packsWaitingEvent, forward);
      return () => ipcRenderer.removeListener(IPC_CHANNELS.packsWaitingEvent, forward);
    },
  },
  rules: {
    list: (workspaceId) => ipcRenderer.invoke(IPC_CHANNELS.rulesList, workspaceId),
    save: (rule) => ipcRenderer.invoke(IPC_CHANNELS.rulesSave, rule),
    delete: (id) => ipcRenderer.invoke(IPC_CHANNELS.rulesDelete, id),
    answerStop: (id, botId, answer) =>
      ipcRenderer.invoke(IPC_CHANNELS.rulesAnswerStop, { id, botId, answer }),
  },
  routines: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.routinesList),
    save: (input) => ipcRenderer.invoke(IPC_CHANNELS.routinesSave, input),
    delete: (routineId) => ipcRenderer.invoke(IPC_CHANNELS.routinesDelete, routineId),
    setEnabled: (routineId, enabled) =>
      ipcRenderer.invoke(IPC_CHANNELS.routinesSetEnabled, { routineId, enabled }),
    runNow: (routineId) => ipcRenderer.invoke(IPC_CHANNELS.routinesRunNow, routineId),
    rerunFrom: (runId, stepId) =>
      ipcRenderer.invoke(IPC_CHANNELS.routinesRerunFrom, { runId, stepId }),
    design: (input) => ipcRenderer.invoke(IPC_CHANNELS.routinesDesign, input),
    pickFolder: () => ipcRenderer.invoke(IPC_CHANNELS.routinesPickFolder),
    versions: (routineId) => ipcRenderer.invoke(IPC_CHANNELS.routinesVersions, routineId),
    restoreVersion: (input) => ipcRenderer.invoke(IPC_CHANNELS.routinesRestoreVersion, input),
    webhook: (routineId) => ipcRenderer.invoke(IPC_CHANNELS.routinesWebhook, routineId),
    newWebhookKey: (routineId) => ipcRenderer.invoke(IPC_CHANNELS.routinesNewWebhookKey, routineId),
  },
  files: {
    list: (directory) => ipcRenderer.invoke(IPC_CHANNELS.filesList, directory ?? ""),
    add: (directory) => ipcRenderer.invoke(IPC_CHANNELS.filesAdd, directory ?? ""),
    open: (input) => ipcRenderer.invoke(IPC_CHANNELS.filesOpen, input),
  },
  update: {
    getStatus: () => ipcRenderer.invoke(IPC_CHANNELS.updateGetStatus),
    check: () => ipcRenderer.invoke(IPC_CHANNELS.updateCheck),
    download: () => ipcRenderer.invoke(IPC_CHANNELS.updateDownload),
    install: () => ipcRenderer.invoke(IPC_CHANNELS.updateInstall),
    onEvent: (listener) => {
      const forward = (_event: Electron.IpcRendererEvent, status: UpdateStatus) => listener(status);
      ipcRenderer.on(IPC_CHANNELS.updateEvent, forward);
      return () => ipcRenderer.removeListener(IPC_CHANNELS.updateEvent, forward);
    },
  },
  aiRuntime: {
    getStatus: () => ipcRenderer.invoke(IPC_CHANNELS.aiRuntimeGetStatus),
    check: () => ipcRenderer.invoke(IPC_CHANNELS.aiRuntimeCheck),
    update: (toolId) => ipcRenderer.invoke(IPC_CHANNELS.aiRuntimeUpdate, toolId),
    onEvent: (listener) => {
      const handler = (_event: Electron.IpcRendererEvent, status: AiRuntimeStatus) =>
        listener(status);
      ipcRenderer.on(IPC_CHANNELS.aiRuntimeEvent, handler);
      return () => ipcRenderer.removeListener(IPC_CHANNELS.aiRuntimeEvent, handler);
    },
  },
  providerSetup: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.providerSetupList),
    connect: (provider, request) =>
      ipcRenderer.invoke(IPC_CHANNELS.providerSetupConnect, provider, request),
    cancel: (provider) => ipcRenderer.invoke(IPC_CHANNELS.providerSetupCancel, provider),
    submitCode: (provider, code) =>
      ipcRenderer.invoke(IPC_CHANNELS.providerSetupSubmitCode, { provider, code }),
    setApiKey: (provider, apiKey) =>
      ipcRenderer.invoke(IPC_CHANNELS.providerSetupSetApiKey, { provider, apiKey }),
    check: (provider) => ipcRenderer.invoke(IPC_CHANNELS.providerSetupCheck, provider),
    disconnect: (provider) => ipcRenderer.invoke(IPC_CHANNELS.providerSetupDisconnect, provider),
    onEvent: (listener) => {
      const handler = (_event: Electron.IpcRendererEvent, state: ProviderSetupState) =>
        listener(state);
      ipcRenderer.on(IPC_CHANNELS.providerSetupEvent, handler);
      return () => ipcRenderer.removeListener(IPC_CHANNELS.providerSetupEvent, handler);
    },
  },
  board: {
    get: () => ipcRenderer.invoke(IPC_CHANNELS.boardGet),
    summary: () => ipcRenderer.invoke(IPC_CHANNELS.boardSummary),
    createCard: (input) => ipcRenderer.invoke(IPC_CHANNELS.boardCreateCard, input),
    move: (input) => ipcRenderer.invoke(IPC_CHANNELS.boardMove, input),
    reassign: (input) => ipcRenderer.invoke(IPC_CHANNELS.boardReassign, input),
    setCoworkerReview: (enabled) =>
      ipcRenderer.invoke(IPC_CHANNELS.boardSetCoworkerReview, enabled),
  },
  pins: {
    list: (botId) => ipcRenderer.invoke(IPC_CHANNELS.pinsList, botId),
    toggle: (input) => ipcRenderer.invoke(IPC_CHANNELS.pinsToggle, input),
  },
  aiAccounts: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.aiAccountsList),
    add: (provider) => ipcRenderer.invoke(IPC_CHANNELS.aiAccountsAdd, provider),
    use: (provider, id) => ipcRenderer.invoke(IPC_CHANNELS.aiAccountsUse, provider, id),
    remove: (provider, id) => ipcRenderer.invoke(IPC_CHANNELS.aiAccountsRemove, provider, id),
  },
  geminiAccounts: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.geminiAccountsList),
    add: () => ipcRenderer.invoke(IPC_CHANNELS.geminiAccountsAdd),
    signIn: (id) => ipcRenderer.invoke(IPC_CHANNELS.geminiAccountsSignIn, id),
    use: (id) => ipcRenderer.invoke(IPC_CHANNELS.geminiAccountsUse, id),
    remove: (id) => ipcRenderer.invoke(IPC_CHANNELS.geminiAccountsRemove, id),
  },
  maintenance: {
    exportData: () => ipcRenderer.invoke(IPC_CHANNELS.maintenanceExportData),
    exportDiagnostics: () => ipcRenderer.invoke(IPC_CHANNELS.maintenanceExportDiagnostics),
    storageUsage: () => ipcRenderer.invoke(IPC_CHANNELS.maintenanceStorageUsage),
    diskFree: () => ipcRenderer.invoke(IPC_CHANNELS.maintenanceDiskFree),
    cleanStorage: (input) => ipcRenderer.invoke(IPC_CHANNELS.maintenanceStorageClean, input),
  },
  orchestrator: {
    getRuns: () => ipcRenderer.invoke(IPC_CHANNELS.orchestratorGetRuns),
    getRun: (runId) => ipcRenderer.invoke(IPC_CHANNELS.orchestratorGetRun, runId),
    startRun: (input) => ipcRenderer.invoke(IPC_CHANNELS.orchestratorStartRun, input),
    pauseRun: (runId) => ipcRenderer.invoke(IPC_CHANNELS.orchestratorPauseRun, runId),
    resumeRun: (runId) => ipcRenderer.invoke(IPC_CHANNELS.orchestratorResumeRun, runId),
    answerGoal: (input) => ipcRenderer.invoke(IPC_CHANNELS.orchestratorAnswerGoal, input),
    changeGoal: (input) => ipcRenderer.invoke(IPC_CHANNELS.orchestratorChangeGoal, input),
    keepMade: (input) => ipcRenderer.invoke(IPC_CHANNELS.orchestratorKeepMade, input),
    setGoalTarget: (input) => ipcRenderer.invoke(IPC_CHANNELS.orchestratorSetTarget, input),
    archivedGoals: () => ipcRenderer.invoke(IPC_CHANNELS.orchestratorArchive),
    cancelRun: (runId) => ipcRenderer.invoke(IPC_CHANNELS.orchestratorCancelRun, runId),
    getEngineSettings: () => ipcRenderer.invoke(IPC_CHANNELS.orchestratorGetEngineSettings),
    setEngineSettings: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.orchestratorSetEngineSettings, input),
    performance: () => ipcRenderer.invoke(IPC_CHANNELS.orchestratorPerformance),
    performanceReport: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.orchestratorPerformanceReport, input),
    yourYear: (input) => ipcRenderer.invoke(IPC_CHANNELS.orchestratorYourYear, input),
    saveYourYear: (input) => ipcRenderer.invoke(IPC_CHANNELS.orchestratorSaveYourYear, input),
    resourceStatus: () => ipcRenderer.invoke(IPC_CHANNELS.orchestratorResourceStatus),
    freeMemory: () => ipcRenderer.invoke(IPC_CHANNELS.orchestratorFreeMemory),
    computerStep: () => ipcRenderer.invoke(IPC_CHANNELS.orchestratorComputerStep),
    getBudgets: () => ipcRenderer.invoke(IPC_CHANNELS.orchestratorGetBudgets),
    setBudgets: (input) => ipcRenderer.invoke(IPC_CHANNELS.orchestratorSetBudgets, input),
  },
  home: {
    understand: (input) => ipcRenderer.invoke(IPC_CHANNELS.homeUnderstand, input),
    sideAnswer: (input) => ipcRenderer.invoke(IPC_CHANNELS.homeSideAnswer, input),
    suggestNext: (input) => ipcRenderer.invoke(IPC_CHANNELS.homeSuggestNext, input),
  },
  intelligence: {
    status: (workspaceId) =>
      ipcRenderer.invoke(IPC_CHANNELS.intelligenceStatus, workspaceId ?? null),
    performance: (workspaceId) =>
      ipcRenderer.invoke(IPC_CHANNELS.intelligencePerformance, workspaceId ?? null),
    outcomes: (input) => ipcRenderer.invoke(IPC_CHANNELS.intelligenceOutcomes, input ?? {}),
    recommend: (input) => ipcRenderer.invoke(IPC_CHANNELS.intelligenceRecommend, input),
    predictions: (workspaceId) =>
      ipcRenderer.invoke(IPC_CHANNELS.intelligencePredictions, workspaceId ?? null),
    analyzeRun: (runId) => ipcRenderer.invoke(IPC_CHANNELS.intelligenceAnalyzeRun, runId),
    decisions: (workspaceId) =>
      ipcRenderer.invoke(IPC_CHANNELS.intelligenceDecisions, workspaceId ?? null),
    experiences: (workspaceId) =>
      ipcRenderer.invoke(IPC_CHANNELS.intelligenceExperiences, workspaceId ?? null),
    playbooks: (workspaceId) =>
      ipcRenderer.invoke(IPC_CHANNELS.intelligencePlaybooks, workspaceId ?? null),
    correctPlaybook: (input) => ipcRenderer.invoke(IPC_CHANNELS.intelligenceCorrectPlaybook, input),
    learnedWeek: (workspaceId) =>
      ipcRenderer.invoke(IPC_CHANNELS.intelligenceLearnedWeek, workspaceId ?? null),
    addExperience: (input) => ipcRenderer.invoke(IPC_CHANNELS.intelligenceAddExperience, input),
    correctExperience: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.intelligenceCorrectExperience, input),
    deleteExperience: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.intelligenceDeleteExperience, input),
    setFeedback: (input) => ipcRenderer.invoke(IPC_CHANNELS.intelligenceSetFeedback, input),
    afterTask: (input) => ipcRenderer.invoke(IPC_CHANNELS.intelligenceAfterTask, input),
    firstJob: (workspaceId) => ipcRenderer.invoke(IPC_CHANNELS.intelligenceFirstJob, workspaceId),
    keepSchedule: (scheduleId) =>
      ipcRenderer.invoke(IPC_CHANNELS.intelligenceKeepSchedule, scheduleId),
    rateTurn: (input) => ipcRenderer.invoke(IPC_CHANNELS.intelligenceRateTurn, input),
    setExcluded: (input) => ipcRenderer.invoke(IPC_CHANNELS.intelligenceSetExcluded, input),
    resources: () => ipcRenderer.invoke(IPC_CHANNELS.intelligenceResources),
    rollbackModel: (input) => ipcRenderer.invoke(IPC_CHANNELS.intelligenceRollbackModel, input),
    resetLearning: (workspaceId) =>
      ipcRenderer.invoke(IPC_CHANNELS.intelligenceResetLearning, workspaceId ?? null),
  },
  knowledge: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.knowledgeList),
    create: (input) => ipcRenderer.invoke(IPC_CHANNELS.knowledgeCreate, input),
    update: (input) => ipcRenderer.invoke(IPC_CHANNELS.knowledgeUpdate, input),
    delete: (id) => ipcRenderer.invoke(IPC_CHANNELS.knowledgeDelete, id),
    addFiles: (kbId, paths) =>
      ipcRenderer.invoke(IPC_CHANNELS.knowledgeAddFiles, paths ? { kbId, paths } : kbId),
    pathsForFiles: (files) =>
      files.map((file) => webUtils.getPathForFile(file)).filter((path) => Boolean(path)),
    addFolder: (kbId) => ipcRenderer.invoke(IPC_CHANNELS.knowledgeAddFolder, kbId),
    removeFolder: (kbId, folderId) =>
      ipcRenderer.invoke(IPC_CHANNELS.knowledgeRemoveFolder, { kbId, folderId }),
    removeSource: (kbId, sourceId) =>
      ipcRenderer.invoke(IPC_CHANNELS.knowledgeRemoveSource, { kbId, sourceId }),
    setSourceEnabled: (kbId, sourceId, enabled) =>
      ipcRenderer.invoke(IPC_CHANNELS.knowledgeSetSourceEnabled, { kbId, sourceId, enabled }),
    sync: (kbId) => ipcRenderer.invoke(IPC_CHANNELS.knowledgeSync, kbId),
    search: (input) => ipcRenderer.invoke(IPC_CHANNELS.knowledgeSearch, input),
    openSource: (kbId, documentId) =>
      ipcRenderer.invoke(IPC_CHANNELS.knowledgeOpenSource, { kbId, documentId }),
    semanticStatus: () => ipcRenderer.invoke(IPC_CHANNELS.knowledgeSemanticStatus),
    installSemantic: () => ipcRenderer.invoke(IPC_CHANNELS.knowledgeSemanticInstall),
    removeSemantic: () => ipcRenderer.invoke(IPC_CHANNELS.knowledgeSemanticRemove),
  },
  memory: {
    list: (input) => ipcRenderer.invoke(IPC_CHANNELS.memoryList, input),
    save: (entry) => ipcRenderer.invoke(IPC_CHANNELS.memorySave, entry),
    delete: (id, workspaceId) => ipcRenderer.invoke(IPC_CHANNELS.memoryDelete, { id, workspaceId }),
    act: (input) => ipcRenderer.invoke(IPC_CHANNELS.memoryAct, input),
    export: (workspaceId) => ipcRenderer.invoke(IPC_CHANNELS.memoryExport, workspaceId),
  },
  assignments: {
    overview: () => ipcRenderer.invoke(IPC_CHANNELS.assignmentsOverview),
    set: (kind, id, access) =>
      ipcRenderer.invoke(IPC_CHANNELS.assignmentsSet, { kind, id, access }),
  },
  composio: {
    getStatus: () => ipcRenderer.invoke(IPC_CHANNELS.composioGetStatus),
    setKey: (key: string) => ipcRenderer.invoke(IPC_CHANNELS.composioSetApiKey, { key }),
    listApps: (refresh?: boolean) =>
      ipcRenderer.invoke(IPC_CHANNELS.composioListApps, { refresh: refresh === true }),
    connect: (appId: string) => ipcRenderer.invoke(IPC_CHANNELS.composioConnectApp, { appId }),
    connectionStatus: (connectionId: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.composioConnectionStatus, { connectionId }),
    disconnect: (connectionId: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.composioDisconnectApp, { connectionId }),
  },
  apis: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.apisList),
    discover: (input) => ipcRenderer.invoke(IPC_CHANNELS.apisDiscover, input),
    update: (id, patch) => ipcRenderer.invoke(IPC_CHANNELS.apisUpdate, { id, patch }),
    runTests: (id) => ipcRenderer.invoke(IPC_CHANNELS.apisRunTests, id),
    activate: (id) => ipcRenderer.invoke(IPC_CHANNELS.apisActivate, id),
    setEnabled: (id, enabled) => ipcRenderer.invoke(IPC_CHANNELS.apisSetEnabled, { id, enabled }),
    setAccess: (id, access) => ipcRenderer.invoke(IPC_CHANNELS.apisSetAccess, { id, access }),
    activity: (id) => ipcRenderer.invoke(IPC_CHANNELS.apisActivity, id),
    revoke: (id) => ipcRenderer.invoke(IPC_CHANNELS.apisRevoke, id),
  },
  telegram: {
    status: () => ipcRenderer.invoke(IPC_CHANNELS.telegramStatus),
    setToken: (token: string) => ipcRenderer.invoke(IPC_CHANNELS.telegramSetToken, { token }),
    setCoworker: (botId: string) => ipcRenderer.invoke(IPC_CHANNELS.telegramSetCoworker, { botId }),
    unpair: () => ipcRenderer.invoke(IPC_CHANNELS.telegramUnpair),
    setAllowPasswords: (allow: boolean) =>
      ipcRenderer.invoke(IPC_CHANNELS.telegramSetAllowPasswords, { allow }),
  },
  systemNotice: {
    show: (input) => ipcRenderer.invoke(IPC_CHANNELS.systemNoticeShow, input),
  },
  suggest: {
    forMessage: (input) => ipcRenderer.invoke(IPC_CHANNELS.suggestForMessage, input),
    afterTask: (input) => ipcRenderer.invoke(IPC_CHANNELS.suggestAfterTask, input),
    forSteps: (input) => ipcRenderer.invoke(IPC_CHANNELS.suggestForSteps, input),
  },
  undo: {
    lastChanges: (botId) => ipcRenderer.invoke(IPC_CHANNELS.undoLastChanges, botId),
    files: (input) => ipcRenderer.invoke(IPC_CHANNELS.undoFiles, input),
    turn: (input) => ipcRenderer.invoke(IPC_CHANNELS.undoTurn, input),
  },
  proof: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.proofList),
    get: (key) => ipcRenderer.invoke(IPC_CHANNELS.proofGet, key),
    open: (input) => ipcRenderer.invoke(IPC_CHANNELS.proofOpen, input),
    recovery: () => ipcRenderer.invoke(IPC_CHANNELS.proofRecovery),
  },
  chat: {
    compress: (botId) => ipcRenderer.invoke(IPC_CHANNELS.chatCompress, botId),
  },
  checkin: {
    get: (botId) => ipcRenderer.invoke(IPC_CHANNELS.checkinGet, botId),
    set: (botId, level) => ipcRenderer.invoke(IPC_CHANNELS.checkinSet, { botId, level }),
    use: (botId) => ipcRenderer.invoke(IPC_CHANNELS.checkinUse, botId),
  },
  email: {
    status: () => ipcRenderer.invoke(IPC_CHANNELS.emailStatus),
    save: (input) => ipcRenderer.invoke(IPC_CHANNELS.emailSave, input),
    setCoworker: (botId: string) => ipcRenderer.invoke(IPC_CHANNELS.emailSetCoworker, { botId }),
    setReaders: (readers: string) => ipcRenderer.invoke(IPC_CHANNELS.emailSetReaders, readers),
    remove: () => ipcRenderer.invoke(IPC_CHANNELS.emailRemove),
    sendBrief: (text: string) => ipcRenderer.invoke(IPC_CHANNELS.phoneSendBrief, { text }),
  },
  myChrome: {
    status: () => ipcRenderer.invoke(IPC_CHANNELS.myChromeStatus),
    setEnabled: (enabled: boolean) =>
      ipcRenderer.invoke(IPC_CHANNELS.myChromeSetEnabled, { enabled }),
    newCode: () => ipcRenderer.invoke(IPC_CHANNELS.myChromeNewCode),
    openFolder: () => ipcRenderer.invoke(IPC_CHANNELS.myChromeOpenFolder),
  },
  host: {
    status: (options?: { refresh?: boolean }) =>
      ipcRenderer.invoke(IPC_CHANNELS.hostStatus, { refresh: options?.refresh === true }),
    setEnabled: (enabled: boolean) => ipcRenderer.invoke(IPC_CHANNELS.hostSetEnabled, { enabled }),
    setStartWithWindows: (enabled: boolean) =>
      ipcRenderer.invoke(IPC_CHANNELS.hostSetStartWithWindows, { enabled }),
    setAddress: (address: string) => ipcRenderer.invoke(IPC_CHANNELS.hostSetAddress, { address }),
    setupTailscale: () => ipcRenderer.invoke(IPC_CHANNELS.hostSetupTailscale),
    startPairing: () => ipcRenderer.invoke(IPC_CHANNELS.hostStartPairing),
    cancelPairing: () => ipcRenderer.invoke(IPC_CHANNELS.hostCancelPairing),
    removeDevice: (deviceId: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.hostRemoveDevice, { deviceId }),
  },
  customSkills: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.customSkillsList),
    add: (text: string) => ipcRenderer.invoke(IPC_CHANNELS.customSkillsAdd, { text }),
    addFromDisk: (kind: "file" | "folder") =>
      ipcRenderer.invoke(IPC_CHANNELS.customSkillsAddFromDisk, { kind }),
    previewGithub: (url: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.customSkillsPreviewGithub, { url }),
    installGithub: (url: string, paths: string[]) =>
      ipcRenderer.invoke(IPC_CHANNELS.customSkillsInstallGithub, { url, paths }),
    remove: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.customSkillsRemove, { id }),
    markReviewed: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.customSkillsMarkReviewed, { id }),
    installPack: (packId: string, skills?: string[]) =>
      ipcRenderer.invoke(IPC_CHANNELS.customSkillsInstallPack, { packId, skills }),
  },
  mcp: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.mcpList),
    save: (input) => ipcRenderer.invoke(IPC_CHANNELS.mcpSave, input),
    importJson: (text: string, replace?: string[]) =>
      ipcRenderer.invoke(IPC_CHANNELS.mcpImportJson, { text, replace: replace ?? [] }),
    githubJson: (url: string) => ipcRenderer.invoke(IPC_CHANNELS.mcpGithubJson, { url }),
    setEnabled: (id: string, enabled: boolean) =>
      ipcRenderer.invoke(IPC_CHANNELS.mcpSetEnabled, { id, enabled }),
    remove: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.mcpRemove, { id }),
    recheck: () => ipcRenderer.invoke(IPC_CHANNELS.mcpRecheck),
    test: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.mcpTest, { id }),
    setCoworkers: (id: string, coworkerIds: string[] | null) =>
      ipcRenderer.invoke(IPC_CHANNELS.mcpSetCoworkers, { id, coworkerIds }),
    analyzeGithub: (url: string) => ipcRenderer.invoke(IPC_CHANNELS.mcpAnalyzeGithub, { url }),
    addCandidate: (
      analysisId: string,
      candidateId: string,
      name: string,
      env: Record<string, string>,
    ) => ipcRenderer.invoke(IPC_CHANNELS.mcpAddCandidate, { analysisId, candidateId, name, env }),
    planInstall: (analysisId, candidateId, name, env) =>
      ipcRenderer.invoke(IPC_CHANNELS.mcpPlanInstall, { analysisId, candidateId, name, env }),
    planSkill: (analysisId: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.mcpPlanSkill, { analysisId }),
    planTool: (tool) => ipcRenderer.invoke(IPC_CHANNELS.mcpPlanTool, { tool }),
    runInstall: (planId: string) => ipcRenderer.invoke(IPC_CHANNELS.mcpRunInstall, { planId }),
    installStatus: (jobId: string) => ipcRenderer.invoke(IPC_CHANNELS.mcpInstallStatus, { jobId }),
    cancelInstall: (jobId: string) => ipcRenderer.invoke(IPC_CHANNELS.mcpCancelInstall, { jobId }),
    setShared: (id: string, shared: boolean) =>
      ipcRenderer.invoke(IPC_CHANNELS.mcpSetShared, { id, shared }),
    addAdapter: (analysisId: string, name: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.mcpAddAdapter, { analysisId, name }),
    connectors: () => ipcRenderer.invoke(IPC_CHANNELS.mcpConnectors),
    addConnector: (id: string, name: string, values: Record<string, string>) =>
      ipcRenderer.invoke(IPC_CHANNELS.mcpAddConnector, { id, name, values }),
  },
  workflow: {
    export: (source, format) => ipcRenderer.invoke(IPC_CHANNELS.workflowExport, { source, format }),
    readImport: () => ipcRenderer.invoke(IPC_CHANNELS.workflowReadImport),
  },
  voice: {
    getState: () => ipcRenderer.invoke(IPC_CHANNELS.voiceGetState),
    install: (modelId) => ipcRenderer.invoke(IPC_CHANNELS.voiceInstall, modelId),
    cancel: (modelId) => ipcRenderer.invoke(IPC_CHANNELS.voiceCancel, modelId),
    remove: (modelId) => ipcRenderer.invoke(IPC_CHANNELS.voiceRemove, modelId),
    setSettings: (settings) => ipcRenderer.invoke(IPC_CHANNELS.voiceSetSettings, settings),
    transcribe: (samples) => ipcRenderer.invoke(IPC_CHANNELS.voiceTranscribe, samples),
    speak: (text, language, whole) =>
      ipcRenderer.invoke(IPC_CHANNELS.voiceSpeak, text, language ?? "", whole === true),
    onEvent: (listener) => {
      const handler = (_event: Electron.IpcRendererEvent, state: VoiceState) => listener(state);
      ipcRenderer.on(IPC_CHANNELS.voiceEvent, handler);
      return () => ipcRenderer.removeListener(IPC_CHANNELS.voiceEvent, handler);
    },
  },
};

contextBridge.exposeInMainWorld("sahkarmi", sahkarmiApi);
