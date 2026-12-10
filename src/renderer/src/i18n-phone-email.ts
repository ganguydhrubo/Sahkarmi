/** Settings > Phone: Telegram, email (the owner's own mailbox), or the same Wi-Fi / Tailscale. */
export const phoneEmailEn = {
  setPhone: "Phone",
  setDescPhone: "Results and approvals on your phone: Telegram, email, or the same Wi-Fi.",
  phoneIntro: "Get results, the morning brief and approvals away from your desk. Pick one way:",
  phoneTelegram: "Telegram",
  phoneEmail: "Email",
  phoneWifi: "Same Wi-Fi or Tailscale",
  emailIntro:
    "Use your own mailbox, any provider. Sahkarmi signs in with an app password and reads only your replies to its own mails. Mail can take a few seconds to a minute.",
  emailProvider: "Mail provider",
  emailProviderOther: "Other (type the servers)",
  emailAddress: "Your email address",
  emailPassword: "App password",
  emailAppPasswordHow: "Make an app password here (2-step sign-in must be on):",
  emailImap: "Incoming server (IMAP)",
  emailSmtp: "Outgoing server (SMTP)",
  emailPort: "Port",
  emailConnect: "Connect",
  emailConnecting: "Connecting…",
  emailRemove: "Disconnect email",
  emailRemoveConfirm: "Disconnect email? The saved app password is deleted from this computer.",
  emailConnected:
    "Connected as {address}. A welcome mail was sent: reply to it with a task for your coworker.",
  emailNotConnected: "Not connected right now. Sahkarmi keeps trying.",
  emailCoworker: "Coworker who answers your mail",
  emailCoworkerAuto: "The CEO, or the first coworker",
  emailSafety:
    "Only replies from your own address to Sahkarmi's mails are read; other mail is never opened. Approvals need the 6-digit code from the mail. Payments and messages to other people can only be approved on your computer. The app password stays locked on this computer.",
  emailOutlookNote:
    "Outlook, Hotmail and Microsoft 365 no longer allow app passwords for this. They need a Microsoft sign-in that Sahkarmi does not have yet. Please use Gmail, Yahoo, Zoho or another mailbox.",
};

export type PhoneEmailDictionary = Record<keyof typeof phoneEmailEn, string>;
