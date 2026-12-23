import type { Region } from "./importer";

/** The money of each country where it is not the euro; asked only when a file names none. */
const CURRENCIES =
  "AE:AED AF:AFN AL:ALL AM:AMD AO:AOA AR:ARS AU:AUD AZ:AZN BA:BAM BD:BDT BH:BHD BO:BOB BR:BRL BW:BWP BY:BYN CA:CAD CH:CHF CL:CLP CN:CNY CO:COP CR:CRC CZ:CZK DK:DKK DO:DOP DZ:DZD EG:EGP ET:ETB GB:GBP GE:GEL GH:GHS GT:GTQ HK:HKD HN:HNL HU:HUF ID:IDR IL:ILS IN:INR IQ:IQD IR:IRR IS:ISK JM:JMD JO:JOD JP:JPY KE:KES KH:KHR KR:KRW KW:KWD KZ:KZT LA:LAK LB:LBP LK:LKR LY:LYD MA:MAD MD:MDL MK:MKD MM:MMK MN:MNT MU:MUR MX:MXN MY:MYR MZ:MZN NA:NAD NG:NGN NI:NIO NO:NOK NP:NPR NZ:NZD OM:OMR PA:PAB PE:PEN PH:PHP PK:PKR PL:PLN PY:PYG QA:QAR RO:RON RS:RSD RU:RUB RW:RWF SA:SAR SE:SEK SG:SGD SN:XOF CI:XOF CM:XAF TH:THB TN:TND TR:TRY TW:TWD TZ:TZS UA:UAH UG:UGX UY:UYU UZ:UZS VE:VES VN:VND YE:YER ZA:ZAR ZM:ZMW ZW:USD US:USD EC:USD SV:USD PR:USD";
const byCountry = new Map(CURRENCIES.split(" ").map((pair) => pair.split(":") as [string, string]));
const EURO = new Set(
  "AT BE BG CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK ME XK MC AD SM VA".split(" "),
);

/** How dates, numbers and money are written where this PC stands. */
export function regionOf(locale: string, country: string): Region {
  const sample = new Intl.DateTimeFormat(`${locale}-u-ca-gregory-nu-latn`, {
    day: "numeric",
    month: "numeric",
    year: "numeric",
  })
    .formatToParts(new Date(2026, 10, 25))
    .flatMap((part) => ({ day: "d", month: "m", year: "y" })[part.type as "day"] ?? [])
    .join("");
  const mark = new Intl.NumberFormat(`${locale}-u-nu-latn`)
    .formatToParts(1.5)
    .find((part) => part.type === "decimal")?.value;
  const place = country.toUpperCase();
  return {
    language: locale.split("-")[0] ?? "en",
    dateOrder: sample === "mdy" || sample === "ymd" ? sample : "dmy",
    decimalMark: mark === "," ? "," : ".",
    currency: byCountry.get(place) ?? (EURO.has(place) ? "EUR" : "USD"),
  };
}
