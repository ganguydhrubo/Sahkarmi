/** Settings › MCP servers › Ready-made connectors (feature "mcp-connector-gallery"). */
export const connectorsEn = {
  mcpcTitle: "Ready-made connectors",
  mcpcIntro:
    "Free, checked connectors. Nothing is downloaded or started until you press Add, and each one is saved switched off: press Test server in the list, then turn it on.",
  mcpcAdd: "Add",
  mcpcAddOff: "Add (switched off)",
  mcpcAddNote:
    "Saved switched off. The first test downloads the checked version once; after that it starts only when a coworker uses it.",
  mcpcAddedNotice:
    '"{name}" was added switched off. Press Test server below, then turn it on for the coworkers you choose.',
  mcpcAlreadyAdded: 'Added as "{name}".',
  mcpcHosted: "Hosted online",
  mcpcVersion: "version {version}",
  mcpcRuntimeNode: "Runs on this computer (Node.js)",
  mcpcRuntimePython: "Runs on this computer (uv)",
  mcpcRuntimeRemote: "Online, nothing to install",
  mcpcRuntimeProgram: "Runs a program you download",
  mcpcNeedsKeys: "You will need: {keys}.",
  mcpcNeedsNode: "Needs Node.js {min} or newer.",
  mcpcNeedsNodeFound: "Needs Node.js {min} or newer; this computer has {found}.",
  mcpcNeedsUv: "Needs uv, the free tool that runs Python connectors.",
  mcpcNeedsGit: "Needs Git for Windows.",
  mcpcNeedsChrome: "Needs Google Chrome.",
  mcpcInstallHint: "Sahkarmi does not install it for you: install it, then press Re-check.",
  mcpcGetIt: "Where to get it",
  mcpcSetup: "Open the setup page",
  // Mac twin: t() picks "<key>_mac" on a Mac.
  mcpcNeedsGit_mac: "Needs Git.",
};

export type ConnectorsDictionary = Record<keyof typeof connectorsEn, string>;
