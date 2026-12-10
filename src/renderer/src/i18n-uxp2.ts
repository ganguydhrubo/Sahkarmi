/** 0.41 UX text: Approvals tabs, empty states, help when things go wrong, brief, milestones. */
export const uxp2En = {
  apTabWaiting: "Waiting",
  apTabHistory: "History",
  apTabAsk: "How much to ask",
  apTabPhone: "From your phone",
  apHistoryEmpty: "Nothing decided yet.",
  apPhoneIntro:
    "Pair your phone in Settings › Phone, then send these commands to your Sahkarmi bot on Telegram.",
  apPhoneCopy: "Copy",
  apPhoneCopied: "Copied",
  phoneCmdCoworkers: "Pick the coworker to talk to",
  phoneCmdStatus: "Who you are talking to, and what is waiting for you",
  phoneCmdStop: "Stop what the coworker is doing now",
  phoneCmdUse: "Talk to another coworker",
  phoneCmdCeo: "Talk to the CEO of your workspace",
  phoneCmdRoutines: "Your routines",
  phoneCmdRun: "Start a routine now",
  phoneCmdFlow: "Start a workflow; write its input on the next line",
  phoneCmdPending: "Approvals waiting for you",
  phoneCmdDetails: "Everything about one request",
  phoneCmdApprove: "Allow it",
  phoneCmdReject: "Refuse it",
  phoneCmdCancel: "Refuse it and tell the coworker to stop",
  phoneCmdPolicy: "Your current permission settings",
  phoneCmdHelp: "Show all commands",
  emptyActWriteTask: "Write a task",
  emptyActShowAll: "Show everything",
  emptyActAddTarget: "Add a target",
  emptyActReadyMade: "See the ready-made ones",
  activityShowMore: "Show more ({count} left)",
};

export type Uxp2Dictionary = Record<keyof typeof uxp2En, string>;
