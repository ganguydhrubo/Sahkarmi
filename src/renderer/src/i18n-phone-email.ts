/** Settings > Phone: Telegram, email (the owner's own mailbox), or the same Wi-Fi / Tailscale. */
export const phoneEmailEn = {
  setPhone: "Phone",
  setDescPhone: "Results and approvals on your phone: Telegram, email, or the same Wi-Fi.",
  phoneIntro: "Get results, the morning brief and approvals away from your desk. Pick one way:",
  phoneTelegram: "Telegram",
  phoneEmail: "Email",
  phoneWifi: "Same Wi-Fi or Tailscale",
  emailIntro:
    "Use your own mailbox, any provider. Sahkarmi signs in with an app password. Mail can take a few seconds to a minute.",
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
  emailReaders: "Who may use this mailbox",
  emailReadersNone: "Nobody",
  emailReadersAll: "Every coworker",
  emailReadersNote:
    "They can search, read and sort mail and write drafts. Before anything is sent, you see the whole mail and say yes.",
  emailSafety:
    "Only replies from your own address to Sahkarmi's mails are read; other mail is opened only if you allow it above, or if a workflow of yours starts from an email. Approvals need the 6-digit code from the mail. Payments and messages to other people can only be approved on your computer. The app password stays locked on this computer.",
  emailOutlookNote:
    "Outlook, Hotmail and Microsoft 365 no longer allow app passwords for this. They need a Microsoft sign-in that Sahkarmi does not have yet. Please use Gmail, Yahoo, Zoho or another mailbox.",
  emGuideShow: "Show me how ({count} steps, about 2 minutes)",
  emGuideWhy:
    "An app password is a separate password your mail provider makes just for Sahkarmi. Your real password is never typed here, and you can delete the app password any time.",
  emGuideOpen: "Open {name} page",
  emGuideGmail1Title: "Open your Google Account, then Security",
  emGuideGmail1Text:
    "Go to myaccount.google.com, choose Security on the left and find “How you sign in to Google”.",
  emGuideGmail2Title: "Turn on 2-Step Verification",
  emGuideGmail2Text:
    "If it says Off, press it and follow Google’s steps with your phone. App passwords only appear once this is on. Already on? Skip ahead.",
  emGuideGmail3Title: "Open App passwords and name it Sahkarmi",
  emGuideGmail3Text:
    "Press the button above (or type “App passwords” in the search box at the top of the Google Account page). Type the name Sahkarmi and press Create.",
  emGuideGmail4Title: "Copy the 16 letters",
  emGuideGmail4Text:
    "Google shows the password once, in four groups of four letters. Copy it now; the spaces do not matter.",
  emGuideGmail5Title: "Paste it in Sahkarmi and press Connect",
  emGuideGmail5Text:
    "Come back here, paste the 16 letters in the App password box below and press Connect. Sahkarmi signs in and sends you a welcome mail.",
  emGuideYahoo1Title: "Open Account security",
  emGuideYahoo1Text:
    "Go to login.yahoo.com, open Account info, then Account security. Turn on two-step verification if it is off.",
  emGuideYahoo2Title: "Generate an app password named Sahkarmi",
  emGuideYahoo2Text:
    "Press “Generate and manage app passwords”, type Sahkarmi and press Generate password.",
  emGuideYahoo3Title: "Copy the password",
  emGuideYahoo3Text: "Yahoo shows it once. Copy it now.",
  emGuideYahoo4Title: "Paste it in Sahkarmi and press Connect",
  emGuideYahoo4Text: "Paste it in the App password box below and press Connect.",
  emGuideOther1Title: "Open your mail provider’s security settings",
  emGuideOther1Text:
    "Sign in on the provider’s website, open the account or security page and turn on two-step verification if it is off.",
  emGuideOther2Title: "Make an app password named Sahkarmi",
  emGuideOther2Text:
    "Look for “App passwords” (sometimes “Passwords for apps” or “Third-party app access”). Create one for Sahkarmi and copy it.",
  emGuideOther3Title: "Paste it in Sahkarmi and press Connect",
  emGuideOther3Text:
    "Paste it in the App password box below and press Connect. If your provider has no app passwords, it cannot be used here yet.",
  emGuideDone:
    "Stuck? Press the button above: it opens the exact page. The app password is only for Sahkarmi; your mail password stays yours.",
};

export type PhoneEmailDictionary = Record<keyof typeof phoneEmailEn, string>;
