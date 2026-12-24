import { createHash } from "node:crypto";
import type { ColumnMap, Field, Side, TableKind } from "../../shared/business";
import { FIELDS } from "../../shared/business";
import type { Cell, RawTable } from "./table-reader";
import { type DateOrder, plainDigits, readDate, readNumber } from "./values";

/**
 * Which column is what, from the heading and the values, for the exports of any program. The
 * owner looks at it once and may correct it; his choice then stands for files of the same shape.
 */

/** Words for each field in the app's 17 languages; the longest match wins. */
const HEADINGS: Record<Field, string> = {
  number:
    "invoice no|invoice number|invoice #|inv no|bill no|bill number|voucher no|voucher number|document no|document number|doc no|order no|order number|order id|po number|po no|so number|quote no|quotation no|receipt no|payment no|credit note no|transaction id|number|no.|id|चालान संख्या|बिल नंबर|क्रमांक|ইনভয়েস নম্বর|বিল নম্বর|ক্রমিক নম্বর|رقم الفاتورة|رقم|rechnungsnummer|rechnung nr|belegnummer|auftragsnummer|número de factura|número|nº factura|numéro de facture|n° facture|numéro|מספר חשבונית|מספר|numero fattura|n. fattura|numero|請求書番号|伝票番号|番号|송장번호|전표번호|번호|factuurnummer|bonnummer|numer faktury|nr faktury|numer|número da nota|nº da nota|номер счета|номер документа|номер|fatura no|belge no|发票号|单号|编号",
  date: "invoice date|bill date|order date|document date|voucher date|posting date|payment date|date|दिनांक|तारीख|তারিখ|التاريخ|تاريخ|rechnungsdatum|belegdatum|datum|fecha de factura|fecha|date de facture|תאריך|data fattura|data|請求日|日付|날짜|일자|factuurdatum|data wystawienia|data de emissão|дата|fatura tarihi|tarih|开票日期|日期",
  due: "due date|payment due|due on|pay by|due|देय तिथि|পরিশোধের তারিখ|تاريخ الاستحقاق|fälligkeitsdatum|fällig am|fällig|fecha de vencimiento|vencimiento|date d'échéance|échéance|תאריך פירעון|scadenza|data scadenza|支払期日|支払期限|만기일|지급기한|vervaldatum|termin płatności|data de vencimento|срок оплаты|vade tarihi|vade|到期日",
  party:
    "customer name|customer|client|buyer|supplier name|supplier|vendor name|vendor|party name|party|dealer|patient|account name|bill to|payee|payer|name|ग्राहक|आपूर्तिकर्ता|पार्टी|গ্রাহক|সরবরাহকারী|পার্টি|العميل|المورد|الزبون|kunde|lieferant|kundenname|cliente|proveedor|fournisseur|לקוח|ספק|fornitore|顧客|得意先|取引先|仕入先|고객|거래처|공급업체|klant|leverancier|klient|kontrahent|dostawca|nabywca|fornecedor|клиент|покупатель|поставщик|контрагент|müşteri|tedarikçi|客户|供应商",
  item: "item name|item code|item|product name|product code|product|sku|service|treatment|article|material|goods|description of goods|description|particulars|उत्पाद|वस्तु|পণ্য|আইটেম|المنتج|الصنف|artikel|produkt|bezeichnung|leistung|producto|artículo|concepto|produit|désignation|מוצר|פריט|prodotto|articolo|descrizione|品名|商品|品目|품목|상품|omschrijving|towar|nazwa towaru|usługa|produto|товар|наименование|услуга|ürün|malzeme|产品|商品名称|品名规格",
  quantity:
    "quantity|qty|units sold|units|pcs|billed qty|hours|मात्रा|পরিমাণ|الكمية|menge|anzahl|cantidad|quantité|qté|כמות|quantità|q.tà|数量|수량|aantal|ilość|quantidade|qtd|количество|кол-во|miktar|adet",
  unit: "unit of measure|uom|unit|इकाई|একক|الوحدة|einheit|unidad|unité|יחידה|unità|単位|단위|eenheid|jednostka|j.m.|unidade|единица|ед. изм.|birim|单位",
  price:
    "unit price|price per unit|rate per unit|selling price|list price|price|rate|दर|मूल्य|একক দাম|দর|দাম|سعر الوحدة|السعر|einzelpreis|stückpreis|preis|precio unitario|precio|prix unitaire|prix|מחיר ליחידה|מחיר|prezzo unitario|prezzo|単価|단가|stukprijs|prijs|cena jednostkowa|cena|preço unitário|preço|цена|birim fiyat|fiyat|单价|价格",
  discount:
    "discount %|discount percent|discount|disc|छूट|ছাড়|خصم|rabatt|descuento|remise|הנחה|sconto|値引|割引|할인|korting|rabat|desconto|скидка|iskonto|indirim|折扣",
  tax: 'tax amount|sales tax|tax|vat amount|vat|gst|कर|ট্যাক্স|কর|ضريبة|الضريبة|mwst|ust|steuer|iva|impuesto|tva|taxe|מע"מ|מס|消費税|税額|부가세|세액|btw|podatek|imposto|ндс|налог|kdv|税额',
  amount:
    "line total|line amount|net amount|taxable value|taxable amount|amount|value|राशि|পরিমাণ টাকা|টাকা|المبلغ|nettobetrag|betrag|importe|montant|סכום|importo|金額|금액|bedrag|kwota|wartość netto|valor|сумма|tutar|金额",
  total:
    'grand total|invoice total|invoice amount|invoice value|bill amount|total amount|gross amount|total|कुल|সর্বমোট|মোট|الإجمالي|المجموع|gesamtbetrag|bruttobetrag|gesamt|summe|importe total|total ttc|montant total|סה"כ|totale|合計|総額|합계|총액|totaalbedrag|totaal|razem|wartość brutto|valor total|итого|всего|genel toplam|toplam|总计|合计|总额',
  paid: "amount paid|paid amount|paid|received amount|received|amount received|भुगतान|পরিশোধিত|পরিশোধ|المدفوع|bezahlt|gezahlt|pagado|payé|montant réglé|שולם|pagato|入金額|支払済|입금액|결제액|betaald|zapłacono|pago|оплачено|ödenen|已付|已收",
  currency:
    "currency|curr|मुद्रा|মুদ্রা|العملة|währung|moneda|devise|מטבע|valuta|通貨|통화|waluta|moeda|валюта|para birimi|币种|货币",
  ref: "order reference|against invoice|invoice ref|reference no|reference|against|po ref|original invoice|संदर्भ|রেফারেন্স|المرجع|referenz|bezug|zu rechnung|referencia|référence|אסמכתא|riferimento|参照番号|関連番号|참조|referentie|odniesienie|dotyczy faktury|referência|основание|referans|参考号|关联单号",
  freight:
    "freight charges|freight|shipping charges|shipping|transport|carriage|delivery charge|भाड़ा|ढुलाई|ভাড়া|পরিবহন|الشحن|fracht|versandkosten|flete|envío|fret|transport ttc|frais de port|הובלה|משלוח|trasporto|spedizione|運賃|送料|운임|배송비|vracht|verzendkosten|frete|доставка|фрахт|nakliye|navlun|运费",
  cost: "unit cost|cost price|purchase price|landed cost|cost|लागत|ক্রয়মূল্য|খরচ|التكلفة|einstandspreis|einkaufspreis|kosten|costo|coste|coût|prix d'achat|עלות|原価|仕入単価|원가|kostprijs|koszt|custo|себестоимость|maliyet|成本",
  status:
    "status|state|stage|स्थिति|অবস্থা|স্ট্যাটাস|الحالة|estado|statut|état|סטטוס|stato|状態|ステータス|상태|situação|статус|durum|状态",
  type: "agreement type|scheme type|terms type|type|kind|प्रकार|ধরন|النوع|art|typ|tipo|genre|סוג|種類|区分|유형|구분|soort|rodzaj|тип|вид|tür|类型",
  rate: "agreed rate|rebate %|rebate|incentive %|incentive|commission|agreed value|agreed price|बोनस दर|রিবেট|কমিশন|النسبة|bonus|provision|bonificación|ristourne|אחוז|percentuale|リベート|料率|리베이트|요율|staffel|prowizja|comissão|ставка|prim|oran|返利|比例",
  threshold:
    "threshold|minimum quantity|minimum value|min qty|target|slab|above|न्यूनतम|সর্বনিম্ন|লক্ষ্য|الحد الأدنى|mindestmenge|ab menge|schwelle|mínimo|minimum|seuil|מינימום|soglia|最低数量|基準|최소수량|기준|drempel|próg|limite|порог|минимум|eşik|asgari|起订量|门槛",
  from: "valid from|effective from|start date|from date|starts|from|से मान्य|শুরু|من تاريخ|gültig ab|desde|à partir du|valable du|מתאריך|valido dal|dal|有効開始日|開始日|시작일|geldig vanaf|ważne od|válido de|действует с|başlangıç|生效日期|开始日期",
  until:
    "valid until|valid to|expiry date|expires|end date|to date|until|तक मान्य|শেষ|حتى تاريخ|gültig bis|hasta|valable jusqu'au|עד תאריך|valido fino al|有効期限|終了日|종료일|유효기간|geldig tot|ważne do|válido até|действует до|bitiş|失效日期|结束日期|有效期至",
  approved:
    "approved by|approval no|approval|authorised by|authorized by|स्वीकृत|অনুমোদন|الموافقة|genehmigt|freigabe|aprobado|approuvé|אישור|approvato|承認|승인|goedgekeurd|zatwierdził|aprovado|утверждено|onaylayan|审批",
  note: "remarks|comment|comments|reason|notes|note|narration|टिप्पणी|মন্তব্য|ملاحظات|bemerkung|notiz|observaciones|remarque|הערות|osservazioni|備考|摘要|비고|적요|opmerking|uwagi|observação|примечание|açıklama|备注",
};

/** What is left to pay. It is the total only where the table has no other, and then already net. */
const STILL_OPEN =
  /\b(amount|balance|total) due\b|\boutstanding\b|\bopen (amount|balance)\b|offener betrag|restbetrag|saldo pendiente|importe pendiente|reste à payer|solde dû|saldo residuo|未払|未収|미수금|openstaand|do zapłaty|valor em aberto|задолженность|остаток к оплате|kalan tutar|未付金额|欠款|बकाया|বকেয়া|المتبقي|יתרה לתשלום/iu;

/** A value without the tax. "Net amount" is before tax in one program and what to pay in another. */
const BEFORE_TAX =
  /\btaxable\b|\bnet (amount|value|total)\b|\b(before|excl\.?|excluding|without) (tax|vat|gst)\b|nettobetrag|\bnetto\b|hors tax|\bht\b|imponibile|base imponible|sin iva|sem iva|税抜|공급가|不含税|未税|без ндс|kdv hariç|matrah|कर योग्य|করযোগ্য|قبل الضريبة|לפני מע/iu;

/** The table's total is a value before tax. */
export const totalIsNet = (heading: string | undefined): boolean =>
  heading !== undefined && BEFORE_TAX.test(plainHeading(heading));

const SUM_WORDS = new Set([
  ...HEADINGS.total.split("|").map(plainHeading),
  ..."sum|subtotal|sub total|totals|net total|zwischensumme|sous total|subtotale|小計|소계|subtotaal|suma|soma|сумма|ara toplam|小计|योग|যোগফল|المجموع الكلي".split(
    "|",
  ),
]);
/** "Total", "Sub-total:" or "Total INR": a sum under the rows, not a name or a number. */
export const isSumWord = (value: string | null): boolean => {
  const word = plainHeading(value ?? "").replace(/\s+[a-z]{3}$/, "");
  return SUM_WORDS.has(word) || SUM_WORDS.has(plainHeading(value ?? ""));
};

const DATE_FIELDS = new Set<Field>(["date", "due", "from", "until"]);
const NUMBER_FIELDS = new Set<Field>(
  "quantity price discount tax amount total paid freight cost rate threshold".split(" ") as Field[],
);
/** Rows whose words are the names of columns, for each field ready to compare. */
const FORMS = FIELDS.map((field) => ({
  field,
  forms: HEADINGS[field].split("|").map(plainHeading),
}));

export function plainHeading(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKC")
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
    .replace(/[_\-/:*#.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function headingScore(heading: string, forms: readonly string[]): number {
  let best = 0;
  for (const form of forms) {
    if (!form) continue;
    if (heading === form) best = Math.max(best, 100 + form.length);
    else if (/[\u0E00-\u0E7F\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]/.test(form)) {
      if (heading.includes(form)) best = Math.max(best, 40 + form.length * 4);
    } else if (` ${heading} `.includes(` ${form} `)) best = Math.max(best, 40 + form.length);
  }
  return best;
}

/** The row that names the columns: the one with the most known names, near the top. */
export function headingRow(table: RawTable): number {
  let best = 0;
  let bestScore = 0;
  table.rows.slice(0, 40).forEach((row, index) => {
    const known = new Set<Field>();
    for (const cell of row.cells.values()) {
      if (cell.number !== undefined || cell.date) continue;
      const heading = plainHeading(cell.text);
      if (!heading || heading.length > 60) continue;
      const hit = FORMS.map(({ field, forms }) => ({ field, score: headingScore(heading, forms) }))
        .filter(({ score }) => score > 0)
        .sort((left, right) => right.score - left.score)[0];
      if (hit) known.add(hit.field);
    }
    if (known.size > bestScore) {
      best = index;
      bestScore = known.size;
    }
  });
  return best;
}

interface Shape {
  filled: number;
  dates: number;
  numbers: number;
}

function shapeOf(cells: Cell[], order: DateOrder): Shape {
  let dates = 0;
  let numbers = 0;
  for (const cell of cells) {
    if (cell.date || readDate(cell.text, order)) dates += 1;
    else if (
      cell.number !== undefined ||
      readNumber(cell.text, ".") ||
      readNumber(cell.text, ",")
    ) {
      numbers += 1;
    }
  }
  return { filled: cells.length, dates, numbers };
}

export function proposeMap(table: RawTable, at: number, order: DateOrder): ColumnMap {
  const headings = table.rows[at]?.cells ?? new Map<number, Cell>();
  const body = table.rows.slice(at + 1, at + 201);
  const wishes: Array<{ field: Field; column: number; score: number }> = [];
  let stillOpen: number | undefined;
  for (const [column, cell] of headings) {
    const heading = plainHeading(cell.text);
    const shape = shapeOf(
      body.flatMap((row) => row.cells.get(column) ?? []),
      order,
    );
    const mostly = (count: number) => shape.filled === 0 || count / shape.filled >= 0.6;
    if (STILL_OPEN.test(heading) && mostly(shape.numbers)) {
      stillOpen ??= column;
      continue;
    }
    for (const { field, forms } of FORMS) {
      const score = headingScore(heading, forms);
      if (score === 0) continue;
      if (DATE_FIELDS.has(field) && !mostly(shape.dates)) continue;
      if (NUMBER_FIELDS.has(field) && !mostly(shape.numbers)) continue;
      // A column of dates or of plain amounts is not a name.
      if ((field === "party" || field === "item") && shape.filled > 0) {
        if (shape.dates / shape.filled > 0.5) continue;
        if (field === "party" && shape.numbers / shape.filled > 0.5) continue;
      }
      wishes.push({ field, column, score });
    }
  }
  wishes.sort((left, right) => right.score - left.score || left.column - right.column);
  const map: ColumnMap = {};
  const taken = new Set<number>();
  for (const { field, column } of wishes) {
    if (map[field] !== undefined || taken.has(column)) continue;
    map[field] = column;
    taken.add(column);
  }
  // One amount in a table without items is the document's total.
  if (map.total === undefined && map.amount !== undefined && !perItem(map)) {
    map.total = map.amount;
    delete map.amount;
  }
  if (map.total === undefined && stillOpen !== undefined && !perItem(map)) {
    map.total = stillOpen;
    delete map.paid;
  }
  return map;
}

export const perItem = (map: ColumnMap) =>
  map.item !== undefined && (map.quantity !== undefined || map.price !== undefined);

const KIND_WORDS: Array<[TableKind, RegExp]> = [
  [
    "credit",
    /credit note|credit memo|returns?\b|gutschrift|nota de crédito|avoir|nota di credito|クレジット|返品|кредит|iade|贷项|退货|क्रेडिट|ক্রেডিট|إشعار دائن|זיכוי|korekt/i,
  ],
  [
    "price-list",
    /price ?list|rate card|preisliste|lista de precios|tarif|listino|価格表|단가표|prijslijst|cennik|tabela de preços|прайс|fiyat listesi|价目表|मूल्य सूची|মূল্য তালিকা|قائمة الأسعار|מחירון/i,
  ],
  [
    "agreement",
    /agreement|rebate|scheme|contract|discount approval|terms|vereinbarung|vertrag|acuerdo|contrato|accord|contrat|accordo|contratto|契約|계약|overeenkomst|umowa|acordo|договор|sözleşme|合同|अनुबंध|চুক্তি|اتفاق|عقد|הסכם/i,
  ],
  [
    "stock",
    /stock|inventory|bestand|lager|existencias|inventario|inventaire|在庫|재고|voorraad|zapas|magazyn|estoque|остатки|склад|stok|库存|भंडार|মজুদ|স্টক|المخزون|מלאי/i,
  ],
  [
    "quotation",
    /quot|estimate|angebot|presupuesto|cotización|devis|preventivo|見積|견적|offerte|oferta|orçamento|предложение|teklif|报价|कोटेशन|কোটেশন|عرض سعر|הצעת מחיר/i,
  ],
  [
    "enquiry",
    /enquir|inquir|leads?\b|anfrage|consulta|demande|richiest|問い合わせ|문의|aanvraag|zapytani|запрос|talep|询盘|पूछताछ|অনুসন্ধান|استفسار|פני/i,
  ],
  [
    "delivery",
    /deliver|despatch|dispatch|goods receipt|\bgrn\b|challan|lieferschein|wareneingang|albarán|entrega|livraison|consegna|納品|납품|levering|dostaw|wydani|отгрузк|irsaliye|teslim|送货|收货|डिलीवरी|ডেলিভারি|تسليم|משלוח/i,
  ],
  [
    "payment",
    /payment|receipts?\b|bank statement|collection|zahlung|kontoauszug|pago|cobro|paiement|règlement|pagament|incass|入金|支払|입금|지급|betaling|płatno|wpłat|recebimento|оплат|платеж|ödeme|tahsilat|付款|收款|भुगतान|পেমেন্ট|مدفوع|دفع|תשלום|תשלומים/i,
  ],
  [
    "invoice",
    /invoice|bills?\b|sales register|purchase register|rechnung|factura|facture|fattur|請求|송장|세금계산서|factuur|faktur|nota fiscal|счет|счёт|накладн|fatura|发票|चालान|बिल|ইনভয়েস|বিল|فاتورة|فواتير|חשבוני/i,
  ],
  [
    "order",
    /orders?\b|\bpo\b|\bso\b|bestell|auftrag|pedido|commande|ordin|注文|発注|주문|발주|bestelling|zamówien|заказ|sipariş|订单|ऑर्डर|অর্ডার|طلب|הזמנ/i,
  ],
];
const PURCHASE =
  /purchase|supplier|vendor|payable|paid to|bought|\bpo\b|einkauf|lieferant|eingangsrechnung|kreditor|compra|proveedor|achat|fournisseur|acquist|fornitore|仕入|発注|購買|매입|구매|공급업체|발주|inkoop|leverancier|crediteur|zakup|dostawc|fornecedor|закуп|поставщик|satın|tedarik|采购|供应商|应付|खरीद|आपूर्ति|ক্রয়|সরবরাহ|شراء|مورد|רכש|ספק/i;
const SALE =
  /sale|customer|client|receivable|dealer|patient|verkauf|kunde|ausgangsrechnung|debitor|venta|cliente|vente|vendit|売上|得意先|販売|매출|판매|고객|verkoop|klant|debiteur|sprzeda|klient|venda|продаж|покупател|клиент|satış|müşteri|销售|客户|应收|बिक्री|ग्राहक|বিক্রয়|গ্রাহক|مبيعات|عميل|מכירות|לקוח/i;

/** What the table holds, from its name, the file's name and its columns. */
export function proposeKind(
  names: string,
  headings: readonly string[],
  map: ColumnMap,
): { kind: TableKind; side: Side; sure: boolean } {
  const title = plainDigits(names).replace(/[_\-.]+/g, " ");
  const columns = headings.join(" ");
  const side: Side | null = PURCHASE.test(title)
    ? "purchase"
    : SALE.test(title)
      ? "sale"
      : PURCHASE.test(columns)
        ? "purchase"
        : SALE.test(columns)
          ? "sale"
          : null;
  const named =
    KIND_WORDS.find(([, words]) => words.test(title))?.[0] ??
    KIND_WORDS.find(([, words]) => words.test(columns))?.[0] ??
    null;
  let kind = named;
  if (!kind) {
    if (map.threshold !== undefined || map.rate !== undefined) kind = "agreement";
    else if (map.item !== undefined && map.party === undefined && map.date === undefined) {
      kind = map.price !== undefined ? "price-list" : "stock";
    } else kind = "invoice";
  }
  const needs = needed(kind, map);
  return {
    kind,
    side: side ?? "sale",
    sure: named !== null && needs.length === 0 && (side !== null || kind === "stock"),
  };
}

/** Whose number a reference names first: a payment is for an invoice, an invoice for an order. */
const REFERS: Partial<Record<TableKind, TableKind[]>> = {
  invoice: ["order", "delivery", "quotation"],
  payment: ["invoice", "order"],
  credit: ["invoice", "delivery", "order"],
  delivery: ["order", "invoice"],
  order: ["quotation", "enquiry"],
  quotation: ["enquiry"],
};

/**
 * "Invoice No" is the number of a bill in a list of bills, and a reference in a list of payments.
 * So the kind of the table decides which column is its own number and which one names another.
 */
export function settleNumbers(
  headings: readonly string[],
  map: ColumnMap,
  kind: TableKind,
): ColumnMap {
  const others = REFERS[kind];
  if (!others) return map;
  const used = new Map(
    Object.entries(map).map(([field, column]) => [column, field as Field] as const),
  );
  /** Columns that name a document and are no date, amount or anything else already. */
  const naming = headings.flatMap((heading, column) => {
    const field = used.get(column);
    if (field && field !== "number" && field !== "ref") return [];
    const plain = plainHeading(heading);
    const isValue = FORMS.some(
      ({ field: other, forms }) =>
        // "Pago" is the word for "paid" and for "payment".
        other !== "paid" &&
        (DATE_FIELDS.has(other) || NUMBER_FIELDS.has(other)) &&
        headingScore(plain, forms) > 0,
    );
    const names = isValue ? null : KIND_WORDS.find(([, words]) => words.test(heading))?.[0];
    return names ? [{ column, names }] : [];
  });
  const own = naming.find((item) => item.names === kind)?.column;
  const other = others
    .map((wanted) => naming.find((item) => item.names === wanted)?.column)
    .find((column) => column !== undefined);
  const settled = { ...map };
  if (own !== undefined) settled.number = own;
  if (other !== undefined) {
    settled.ref = other;
    if (settled.number === other) delete settled.number;
  }
  if (settled.ref !== undefined && settled.ref === settled.number) delete settled.ref;
  return settled;
}

/** The columns a table of this kind cannot do without and does not have. */
export function needed(kind: TableKind, map: ColumnMap): Field[] {
  const missing = (...fields: Field[]) => fields.filter((field) => map[field] === undefined);
  switch (kind) {
    case "price-list":
      return missing("item", "price");
    case "stock":
      return missing("item", "quantity");
    case "agreement":
      return map.price !== undefined || map.discount !== undefined ? [] : missing("rate");
    case "enquiry":
      return missing("party");
    case "delivery":
      return missing("item", "quantity");
    default: {
      const value = map.total !== undefined || map.amount !== undefined || perItem(map);
      return [...missing("party"), ...(value ? [] : (["total"] as Field[]))];
    }
  }
}

/** Files of one shape have the same headings in the same order. */
export function shapeKey(headings: readonly string[]): string {
  return createHash("sha256")
    .update(headings.map(plainHeading).join("|"))
    .digest("hex")
    .slice(0, 24);
}
