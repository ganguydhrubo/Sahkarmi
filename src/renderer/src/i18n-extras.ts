/** Extra everyday features: several AI accounts, pinned messages, quick answers, quiet routines. */
export const extrasEn = {
  helpQThumbs: "Can I answer a coworker's question with 👍?",
  helpAThumbs:
    'Yes. When a coworker\'s newest reply ends with a question, 👍 tells it "Yes, go ahead" and 👎 tells it "No". On any other message a reaction is only a reaction.',
  helpQPin: "How do I keep an important message handy?",
  helpAPin:
    "Open the message's More menu and choose Pin to top. Pinned messages stay in a bar above the chat, so you can read or copy them however long the chat grows.",
  helpQRunLate: "Why did a routine or scheduled task run late?",
  helpARunLate:
    "A small line under the task tells you. It ran late if the computer was off or asleep, it waited if routines were paused or the coworker was busy, and it shows the reason if it could not start.",
  helpQAiAccounts: "Can I add a second ChatGPT or Claude account?",
  helpAAiAccounts:
    "Yes. In Settings › AI & models, under ChatGPT or Claude, choose Add another account and sign in. When one account reaches its usage limit, Sahkarmi moves the same work to your other account and carries on.",
  pinPin: "Pin to top",
  pinUnpin: "Unpin",
  pinnedTitle: "Pinned",
  pinnedCopy: "Copy",
  pinnedCopied: "Copied",
  runNoteLate:
    "Ran late at {at}: it was due at {due}, but Sahkarmi was closed or the computer was asleep.",
  runNotePaused: "Waiting since {at}: all coworkers are paused. It runs once you resume.",
  runNoteBusy: "Waited at {at}: the previous run was still going.",
  runNoteFailed: "Could not start at {at}: {detail}",
  aiAccountsHelp:
    "Add another {ai} account. When one account's limit is used up, coworkers carry on with the next one by themselves, in the same chat.",
  aiAccountsAdd: "Add another account",
  aiAccountsUse: "Use this one",
  aiAccountsInUse: "In use",
  aiAccountsResting: "Limit used up · back at {time}",
  aiAccountsRemove: "Remove",
  aiAccountsAdding: "Sign in with the other account now. Your first account is kept.",
  aiAccountsNumber: "Account {n}",
  aiAccountsAddConfirmCodex:
    "Sahkarmi keeps your current ChatGPT account and opens a fresh ChatGPT sign-in for the other one. ChatGPT's sign-in is shared with the Codex app on this computer, so that app follows the account in use here.",
  aiAccountsAddConfirmClaude:
    "Sahkarmi keeps your current Claude account and opens a fresh Claude sign-in for the other one.",
  aiAccountsRemoveConfirm: "Remove {name} from Sahkarmi? You can add it again at any time.",
};

export type ExtrasDictionary = typeof extrasEn;
