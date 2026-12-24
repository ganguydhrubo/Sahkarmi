/**
 * What a coworker typed on a page and has not sent yet. A yes covers what goes out, so all of it
 * counts: the receiver, the subject and the text, not only the last field.
 */
const PRIVATE_FIELD =
  /pass|otp|one.?time|\bpin\b|cvv|cvc|card|secret|token|aadhaar|\bpan\b|\bssn\b|\bupi\b/i;
const SEARCH =
  /search|\bfind\b|খুঁজ|সার্চ|खोज|सर्च|تلاش|بحث|搜索|搜尋|検索|검색|buscar|busca\b|pesquis|recherch|suche|cerca\b|\bcari\b|\bara\b|поиск|szukaj/iu;
const MESSAGE_FIELD =
  /messag|\breply\b|comment|\bchat\b|বার্তা|মেসেজ|মন্তব্য|संदेश|मैसेज|टिप्पणी|رسالة|پیغام|消息|訊息|メッセージ|메시지|mensaje|mensagem|nachricht|messaggio|\bpesan\b|mesaj|сообщени|wiadomo/iu;
/** Enter makes a new line here. */
const LONG_TEXT = /\bbody\b|\bsubject\b/i;
const CHAT_SITE =
  /^https?:\/\/(?:[\w-]+\.)*(?:whatsapp\.com|telegram\.org|messenger\.com|messages\.google\.com|slack\.com|discord\.com|teams\.(?:microsoft|live)\.com|(?:facebook|instagram|linkedin|x|twitter)\.com\/(?:messages|direct|messaging|i\/chat))/i;

/** Enter in this field sends what was typed. */
function entersSend(label: string, url: string): boolean {
  if (SEARCH.test(label) || LONG_TEXT.test(label)) return false;
  return MESSAGE_FIELD.test(label) || CHAT_SITE.test(url);
}

interface Page {
  fields: Map<string, string>;
  last: string;
  sent: boolean;
  /** Which message on this page it is. */
  round: number;
}

const MAX_PAGES = 200;

export class TypedText {
  readonly #pages = new Map<string, Page>();

  note(page: string, label: string, text: string): void {
    const known = this.#pages.get(page);
    // Text typed after a send belongs to the next message.
    const entry =
      known && !known.sent
        ? known
        : {
            fields: new Map<string, string>(),
            last: "",
            sent: false,
            round: (known?.round ?? 0) + 1,
          };
    entry.fields.set(label, text.slice(0, 20_000));
    entry.last = label;
    this.#pages.delete(page);
    this.#pages.set(page, entry);
    if (this.#pages.size > MAX_PAGES) {
      const oldest = this.#pages.keys().next().value;
      if (oldest !== undefined) this.#pages.delete(oldest);
    }
  }

  /** It went out. Still known, so a second press of the same button is the same message. */
  sent(page: string): void {
    const entry = this.#pages.get(page);
    if (entry) entry.sent = true;
  }

  /**
   * The same words typed again after a send go to somebody else, also where the page does not name
   * the receiver. Pressing the button again without typing is the same message.
   */
  round(page: string): number {
    return this.#pages.get(page)?.round ?? 0;
  }

  /** Everything typed since the last send, each with the name of its field. */
  all(page: string): string | undefined {
    const parts = [...(this.#pages.get(page)?.fields ?? [])]
      .filter(([label]) => !SEARCH.test(label))
      .map(([label, text]) => {
        const shown = PRIVATE_FIELD.test(label) ? "(private)" : text;
        return label ? `${label}: ${shown}` : shown;
      });
    return parts.length > 0 ? parts.join("\n") : undefined;
  }

  /** Does this key send what was typed? The name of the field it was typed in, else null. */
  sentByKey(page: string, key: string, url: string): string | null {
    const entry = this.#pages.get(page);
    if (!entry || entry.sent || !/(?:^|\+)\s*(?:enter|return|numpadenter)\s*$/i.test(key)) {
      return null;
    }
    const held = /\b(?:ctrl|control|cmd|meta|command)\b/i.test(key);
    const sends = held ? !SEARCH.test(entry.last) : entersSend(entry.last, url);
    return sends ? entry.last : null;
  }
}
