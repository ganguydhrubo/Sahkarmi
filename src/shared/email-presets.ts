/**
 * Mail providers the owner can pick by name. Servers and the app-password page were read on
 * each provider's own help page on 10 Dec 2026 (the `docs` link).
 *
 * Left out: Outlook.com and Microsoft 365 work accounts. Microsoft ended password sign-in for
 * IMAP (Outlook.com: 16 Sep 2024; Microsoft 365: 2022), and app passwords do not get around
 * it, so they need OAuth, which needs an app registered with Microsoft. iCloud is left out
 * because its IMAP and SMTP want different user names. Both can still be typed under "Other".
 */
export interface EmailPreset {
  id: string;
  label: string;
  imapHost: string;
  imapPort: number;
  smtpHost: string;
  smtpPort: number;
  /** Where the owner makes an app password. */
  appPasswordPage: string;
  docs: string;
  /** Address endings that pick this provider by themselves. */
  domains: readonly string[];
}

export const EMAIL_PRESETS: readonly EmailPreset[] = [
  {
    id: "gmail",
    label: "Gmail",
    // https://developers.google.com/workspace/gmail/imap/imap-smtp
    imapHost: "imap.gmail.com",
    imapPort: 993,
    smtpHost: "smtp.gmail.com",
    smtpPort: 465,
    // https://support.google.com/accounts/answer/185833 (needs 2-Step Verification)
    appPasswordPage: "https://myaccount.google.com/apppasswords",
    docs: "https://developers.google.com/workspace/gmail/imap/imap-smtp",
    domains: ["gmail.com", "googlemail.com"],
  },
  {
    id: "yahoo",
    label: "Yahoo Mail",
    // https://help.yahoo.com/kb/SLN4075.html
    imapHost: "imap.mail.yahoo.com",
    imapPort: 993,
    smtpHost: "smtp.mail.yahoo.com",
    smtpPort: 465,
    appPasswordPage: "https://help.yahoo.com/kb/SLN15241.html",
    docs: "https://help.yahoo.com/kb/SLN4075.html",
    domains: ["yahoo.com", "yahoo.co.in", "yahoo.co.uk", "ymail.com", "rocketmail.com"],
  },
  {
    id: "zoho",
    label: "Zoho Mail",
    // https://www.zoho.com/mail/help/zoho-smtp.html; IMAP must be switched on in Zoho's settings
    // (https://www.zoho.com/mail/help/imap-access.html). New free accounts have no IMAP.
    imapHost: "imap.zoho.com",
    imapPort: 993,
    smtpHost: "smtp.zoho.com",
    smtpPort: 465,
    appPasswordPage: "https://www.zoho.com/mail/help/adminconsole/two-factor-authentication.html",
    docs: "https://www.zoho.com/mail/help/imap-access.html",
    domains: ["zoho.com", "zohomail.com"],
  },
  {
    id: "yandex",
    label: "Yandex Mail",
    // https://yandex.com/support/yandex-360/customers/mail/en/mail-clients/others
    imapHost: "imap.yandex.com",
    imapPort: 993,
    smtpHost: "smtp.yandex.com",
    smtpPort: 465,
    appPasswordPage: "https://yandex.com/support/yandex-360/customers/mail/en/mail-clients/others",
    docs: "https://yandex.com/support/yandex-360/customers/mail/en/mail-clients/others",
    domains: ["yandex.com", "yandex.ru", "ya.ru"],
  },
  {
    id: "mailru",
    label: "Mail.ru",
    // https://help.mail.ru/mail/mailer/popsmtp (an app password is required)
    imapHost: "imap.mail.ru",
    imapPort: 993,
    smtpHost: "smtp.mail.ru",
    smtpPort: 465,
    appPasswordPage: "https://help.mail.ru/mail/mailer/popsmtp",
    docs: "https://help.mail.ru/mail/mailer/popsmtp",
    domains: ["mail.ru", "inbox.ru", "list.ru", "bk.ru"],
  },
  {
    id: "gmx",
    label: "GMX (gmx.com)",
    // https://support.gmx.com/pop-imap/imap/server.html; IMAP must be switched on first.
    imapHost: "imap.gmx.com",
    imapPort: 993,
    smtpHost: "mail.gmx.com",
    smtpPort: 465,
    appPasswordPage: "https://support.gmx.com/security/2fa/application-specific-passwords.html",
    docs: "https://support.gmx.com/pop-imap/imap/server.html",
    domains: ["gmx.com"],
  },
];

/** Microsoft mailboxes, which cannot connect with an app password (see above). */
export const OAUTH_ONLY_DOMAINS = ["outlook.com", "hotmail.com", "live.com", "msn.com"];

export function emailPreset(id: string | null | undefined): EmailPreset | undefined {
  return id ? EMAIL_PRESETS.find((preset) => preset.id === id) : undefined;
}

/** The provider an address belongs to, by its ending: "asha@gmail.com" → Gmail. */
export function presetForAddress(address: string): EmailPreset | undefined {
  const domain = address.trim().toLowerCase().split("@")[1] ?? "";
  return EMAIL_PRESETS.find((preset) => preset.domains.includes(domain));
}

export function needsOAuth(address: string): boolean {
  const domain = address.trim().toLowerCase().split("@")[1] ?? "";
  return OAUTH_ONLY_DOMAINS.includes(domain);
}
