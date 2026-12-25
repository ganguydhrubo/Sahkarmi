import type { BusinessDoc } from "../../shared/business";
import { type Amount, money, text } from "./money";
import { numberKey } from "./parties";

const DAY = 86_400_000;
/** The same bill, or the next one of a firm that prints one account number on every month's bill? */
export const farApart = (left: BusinessDoc, right: BusinessDoc): boolean =>
  Boolean(left.date && right.date) &&
  Math.abs(Date.parse(left.date ?? "") - Date.parse(right.date ?? "")) >= 25 * DAY;

/** What was paid on a document: one place for every sum that says who still owes what. */

const NOT_PAID =
  /\bnot (?:[a-z]+ ){0,2}(?:paid|settled)|\bto be (?:paid|settled)|\b(?:payment|settlement) (?:is )?(?:still )?pending|pending payment|\bawait|\b(un|not |non |part|half|in)[- ]?(fully )?paid|partial|unsettled|partially|nicht|unbezahlt|offen|teil|impag|no pag|non pag|não pag|parcial|parzial|impay|non pay|non régl|partiel|未|一部|部分|미|부분|일부|niet|onbetaald|deels|nie|części|не |неопл|частич|ödenmedi|ödenmemiş|kısm|अवैतनिक|नहीं|आंशिक|অপরিশোধিত|হয়নি|আংশিক|غير|جزئي|لم |לא |חלקי/iu;
const PAID =
  /\bpaid\b|settled|bezahlt|beglichen|\bpagad[oa]|\bpagat[oa]|\bpag[oa]\b|payée?|réglée?|支払済|支払い済|入金済|결제 ?완료|지급 ?완료|입금 ?완료|betaald|voldaan|zapłacon|opłacon|оплачен|ödendi|已付|已支付|已收|已结清|付清|भुगतान|পরিশোধ|مدفوع|تم الدفع|שולם/iu;

/** What the invoice itself says was paid. The word "Paid" counts where no amount stands. */
export function paidOnPaper(doc: BusinessDoc): Amount {
  const written = money(doc.paid);
  const status = doc.status ?? "";
  if (written.isZero() && PAID.test(status) && !NOT_PAID.test(status)) return money(doc.total);
  return written;
}

/**
 * Payments by the invoice they are for. One payment that names several invoices is shared out in
 * their order, each up to its total, so no coin of it counts twice.
 */
export function sharePayments(
  payments: readonly BusinessDoc[],
  invoicesOf: (payment: BusinessDoc) => readonly BusinessDoc[],
): Map<string, Array<{ doc: BusinessDoc; amount: Amount }>> {
  const shares = new Map<string, Array<{ doc: BusinessDoc; amount: Amount }>>();
  const got = new Map<string, Amount>();
  for (const payment of payments) {
    // The same number twice (a double bill) is one invoice to pay.
    const invoices: BusinessDoc[] = [];
    for (const invoice of invoicesOf(payment)) {
      if (invoice.currency !== payment.currency) continue;
      const key = numberKey(invoice.number);
      const known = invoices.some(
        (other) => numberKey(other.number) === key && !farApart(other, invoice),
      );
      if (!known) invoices.push(invoice);
    }
    let left = money(payment.total);
    invoices.forEach((invoice, index) => {
      const before = got.get(invoice.id) ?? money(0);
      const room = money(invoice.total).minus(before);
      const last = index === invoices.length - 1;
      const amount = last || left.lt(room) ? left : room.gt(0) ? room : money(0);
      if (amount.isZero()) return;
      left = left.minus(amount);
      got.set(invoice.id, before.plus(amount));
      shares.set(invoice.id, [...(shares.get(invoice.id) ?? []), { doc: payment, amount }]);
    });
  }
  return shares;
}

export const shareText = (shares: ReadonlyArray<{ amount: Amount }>) =>
  shares
    .map(({ amount }) => text(amount))
    .join(" + ")
    .replaceAll("+ -", "− ");
