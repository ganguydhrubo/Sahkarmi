export interface RequestNote {
  key: string;
  long: boolean;
  at: number;
  /** A big job by its length, and one about mail. Only the fact is kept, not the words. */
  big?: boolean;
  mail?: boolean;
}

/** An address, or the word for mail in the app's languages. */
const MAIL =
  /[^\s@]+@[^\s@]+\.[a-z]{2,}|\be-?mails?\b|\bgmail\b|\boutlook\b|ईमेल|ই-?মেইল|ইমেল|بريد|correo|courriel|דוא"?ל|メール|이메일|почт|письм|邮件/iu;

/** The first words of a request, so the same kind of request is recognised without keeping it. */
export function requestKey(text: string): Omit<RequestNote, "at"> {
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  return {
    ...{ key: words.slice(0, 5).join(" "), long: words.length >= 12 },
    ...(words.length >= 60 ? { big: true } : {}),
    ...(MAIL.test(text) ? { mail: true } : {}),
  };
}
