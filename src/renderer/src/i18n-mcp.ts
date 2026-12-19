/** Settings > MCP servers: checks, tests, smart GitHub import and guided installs. */
export const mcpEn = {
  mcpxRecheck: "Re-check",
  mcpxRecheckHint:
    "Installed something just now? Press Re-check: Sahkarmi looks for it again, no restart needed.",
  mcpxProblemPlaceholder:
    'This is a template: replace "{token}" with the real value (for example the folder the server is in), then turn it on.',
  mcpxProblemPlaceholderKey:
    'This is a template: {key} still says "{token}". Edit the server and put in the real value.',
  mcpxProblemMissingCommand:
    "Windows can't find \"{command}\" on this computer, so coworkers won't get this server's tools. Install it, or edit the server and use its full path, then press Re-check.",
  mcpxProblemStoreStub:
    '"{command}" is only the Microsoft Store shortcut, not a real Python. Install Python 3.11, then press Re-check.',
  mcpxProblemMissingFolder:
    'The folder "{path}" does not exist. Edit the server and use the folder where the server really is.',
  mcpxProblemMissingFile:
    'The file "{path}" does not exist. Check the folder, or download the server first.',
  mcpxProblemMissingEnv: "This server needs {name}. Edit the server and add it.",
  mcpxGetIt: "Download page",
  mcpxTest: "Test server",
  mcpxTesting: "Testing… the first run can take up to a minute while it downloads.",
  mcpxTestOk: "Works: {count} tools ({names}).",
  mcpxTestOkNone: "It starts, but it offers no tools.",
  mcpxTestFailed: "Test failed: {reason}",
  mcpxLastChecked: "Checked {time}",
  mcpxNeedsTest: "New server: press Test server. You can turn it on once the test passes.",
  mcpxShowDetails: "What the server printed",
  mcpxTools: "Tools",
  mcpxDiag_commandNotFound:
    "The program could not be started: it is not installed, or Sahkarmi cannot find it. Install it, then press Re-check.",
  mcpxDiag_storeStub:
    "Windows opened the Microsoft Store instead of Python: no real Python is installed.",
  mcpxDiag_moduleMissing:
    "The server started but its parts are missing (not installed, or started in the wrong folder).",
  mcpxDiag_notMcp:
    "This program is a web app or API, not an MCP server: it opened a web address instead of answering. Use it as a Skill instead.",
  mcpxDiag_noReply:
    "The program started but never answered like an MCP server. It may not be one, or it waits for something.",
  mcpxDiag_stdoutNoise:
    "The server prints normal text where MCP messages should go. Look for a --quiet or stdio option, or tell its author.",
  mcpxDiag_auth:
    "The server says the key or token is missing or wrong. Edit the server and check it.",
  mcpxDiag_portInUse:
    "The server tries to open a network port that is already taken, often because another copy runs. Turn on Shared so only one copy runs.",
  mcpxDiag_firstRunTimeout:
    "It was probably still downloading on its first run. Try again and wait a little longer.",
  mcpxDiag_pathNotFound: "A folder or file in the settings does not exist. Edit the server.",
  mcpxDiag_buildTools:
    "It needs build tools (C++ or Rust compilers) that Sahkarmi will not install. Choose a ready-made package or another server.",
  mcpxDiag_pythonVersion: "It needs a different Python version (3.11 is safest).",
  mcpxDiag_exited: "The server stopped right after starting. What it printed is below.",
  mcpxDiag_unknown: "Something went wrong. What the server printed is below.",
  mcpxFix_edit: "Edit server",
  mcpxFix_recheck: "Re-check",
  mcpxFix_retryLong: "Try again (wait longer)",
  mcpxFix_installUv: "Install uv for me",
  mcpxFix_installNode: "Install Node.js for me",
  mcpxFix_installPython: "Install Python 3.11 for me",
  mcpxFix_reinstall: "Install again",
  mcpxFix_skillRoute: "Use it another way",
  mcpxFix_shared: "Run one copy for everyone",
  mcpxCoworkers: "Coworkers",
  mcpxAllCoworkers: "All coworkers",
  mcpxSomeCoworkers: "{count} coworkers",
  mcpxChooseCoworkers: "Which coworkers get this server",
  mcpxCwd: "Folder to start in (optional)",
  mcpxConflict: "{names} already exists. Replace it with the pasted one?",
  mcpxReplace: "Replace",
  mcpxKeep: "Keep mine",
  mcpxKindStdio: "It is an MCP server: coworkers can use its tools.",
  mcpxKindHttp: "It is a hosted MCP server (a web address).",
  mcpxKindBuild: "It is an MCP server, but it must be installed from its source first.",
  mcpxKindNotMcp: "This is not an MCP server.",
  mcpxKindUnknown: "Sahkarmi could not tell what this is.",
  mcpxNotMcpCli: "It is a program you run with typed commands (a command-line tool).",
  mcpxNotMcpApi: "It runs its own small web server (an API) on your computer.",
  mcpxNotMcpWebapp: "It is an app that opens in your web browser.",
  mcpxNotMcpWhy:
    "Coworkers can't plug it in as MCP tools, and adding it as an MCP server would only fail. Sahkarmi can install it for you and write a Skill that tells coworkers how to run it. You approve every run.",
  mcpxUseAsSkill: "Use as a skill",
  mcpxHeavy:
    "This one is big (video, speech or AI libraries). Run one copy at a time: it can slow down a computer with 8 GB of memory.",
  mcpxEvidence: "How Sahkarmi knows",
  mcpxPinned: "Checked version: {commit}.",
  mcpxChooseWay: "Choose how to run it",
  mcpxCandidateTemplate: "Still a template ({tokens}): fill these in.",
  mcpxNeeds: "This computer needs: {tools}",
  mcpxRequired: "required",
  mcpxOptional: "optional",
  mcpxInstallForMe: "Install for me",
  mcpxAddCandidate: "Add it",
  mcpxAddedOff:
    "A new server stays off until Test server passes. Sahkarmi runs the test right after adding.",
  mcpxUnknownHint:
    "No MCP settings, package file or MCP code was found. If its README shows MCP JSON, paste it in the box above.",
  mcpxStep_downloadUv: "Download uv (Python package manager) into Sahkarmi's tools folder",
  mcpxStep_downloadNode: "Download Node.js (portable) into Sahkarmi's tools folder",
  mcpxStep_pythonInstall: "Get a private copy of Python (does not change your system)",
  mcpxStep_venv: "Make a separate Python environment for it",
  mcpxStep_pip: "Install the package (checked version)",
  mcpxStep_npm: "Install the Node.js package into its own folder",
  mcpxStep_clone: "Download the code at the checked version",
  mcpxStep_build: "Build it",
  mcpxStep_dockerPull: "Download the Docker image",
  mcpxStep_verify: "Check that the program starts",
  mcpxStep_skill: "Add a Sahkarmi Skill that tells coworkers how to use it",
  mcpxStep_save: "Save the server (switched off)",
  mcpxStep_test: "Test it: connect and list its tools",
  mcpxSize: "About {min} to {max}",
  mcpxSizeUnknown: "Size not known",
  mcpxApproveTitle: "Approve this install?",
  mcpxSkillTitle: 'Use "{name}" as a Skill',
  mcpxSkillIntro:
    "This project is a normal program, not an MCP server. Sahkarmi can install it in its own folder and write a short Skill, so your coworkers run it for you (you approve each run).",
  mcpxSource: "From",
  mcpxFolder: "Folder",
  mcpxDownload: "Download",
  mcpxApproveNote:
    "Only these steps run, in this order. Nothing is copied from the README, and nothing outside this folder and Sahkarmi's tools folder changes.",
  mcpxApprove: "Approve and install",
  mcpxInstalling: "Installing… this can take a few minutes.",
  mcpxInstallFailed: "The install stopped: {reason}",
  mcpxInstallDone: "Installed. Check the test result in the list below, then switch it on.",
  mcpxSkillDone: 'Done. The Skill "{name}" is in Settings › Skills.',
  mcpxSkillKeys:
    "Before the first video it needs a free Pexels key (stock footage) and an AI to write the script (your own key or a free one). The voice is free.",
  mcpxGetPexels: "Get a free Pexels key",
  mcpxSkillOutput:
    "Finished videos are saved in the MoneyPrinterTurbo folder. Press Show in folder to open it.",
  mcpxInstallLog: "Show details",
  mcpxDiag_longPath:
    "A file path got longer than Windows allows (260 characters). Sahkarmi now installs into a shorter folder: press Install again. Or switch on Windows long paths.",
  mcpxShared: "Shared: start once for all coworkers (saves memory; stops when idle)",
  mcpxHeavyServer:
    "This server loads big libraries. Turn on Shared so it does not start once per chat.",
  mcpxAdapter: "Connect its web API",
  mcpxAdapterNote:
    "Sahkarmi writes a small MCP adapter that calls this project's web API on this computer only (127.0.0.1). You start the project's own server yourself first; then press Test server.",
  mcpxAdapterAdd: "Add adapter (off)",
  // Mac twins of the sentences above that name Windows; t() picks "<key>_mac" on a Mac.
  mcpxRecheckHint_mac:
    "Installed something just now? Press Re-check: Sahkarmi looks for it again, no restart needed.",
  mcpxProblemMissingCommand_mac:
    "This Mac can't find \"{command}\", so coworkers won't get this server's tools. Install it, or edit the server and use its full path, then press Re-check.",
  mcpxSkillOutput_mac:
    "Finished videos are saved in ~/Library/Application Support/MoneyPrinterTurbo/storage/tasks.",
  mcpxDiag_longPath_mac: "A file name got too long for this Mac. Press Install again.",
};

export type McpDictionary = Record<keyof typeof mcpEn, string>;
