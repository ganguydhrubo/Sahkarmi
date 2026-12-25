import { escapeText, zip } from "../business/sheet-file";
import { fromRight, OFFICE_REL, PACKAGE, XML_HEAD } from "./word-file";

export interface NewSlide {
  title: string;
  points: string[];
}

const NAMES = `xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${OFFICE_REL}" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"`;
const TYPE = "application/vnd.openxmlformats-officedocument";
const COLORS =
  '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>';
const TREE =
  '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
const TITLE_PLACE =
  '<a:xfrm><a:off x="838200" y="457200"/><a:ext cx="10515600" cy="1143000"/></a:xfrm>';
const BODY_PLACE =
  '<a:xfrm><a:off x="838200" y="1752600"/><a:ext cx="10515600" cy="4495800"/></a:xfrm>';

function shape(id: number, kind: "title" | "body", place: string, words: string): string {
  const holder = kind === "title" ? '<p:ph type="title"/>' : '<p:ph type="body" idx="1"/>';
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${kind === "title" ? "Title" : "Text"} ${id}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr>${holder}</p:nvPr></p:nvSpPr><p:spPr>${place}</p:spPr><p:txBody><a:bodyPr><a:normAutofit/></a:bodyPr><a:lstStyle/>${words}</p:txBody></p:sp>`;
}

function line(text: string, size: number): string {
  const right = fromRight(text) ? '<a:pPr algn="r" rtl="1"/>' : "";
  const words = text
    .split("\n")
    .map((part) => `<a:r><a:rPr sz="${size}"/><a:t>${escapeText(part)}</a:t></a:r>`)
    .join("<a:br/>");
  return `<a:p>${right}${words}</a:p>`;
}

/** The size at which the words fit the page: a line holds about 1,300 / size letters. */
function sizeFor(points: string[]): number {
  for (const size of [28, 24, 20, 18, 16, 14]) {
    const perLine = Math.floor(1_500 / size);
    const lines = points.reduce((sum, point) => {
      return (
        sum +
        point.split("\n").reduce((n, part) => n + Math.max(1, Math.ceil(part.length / perLine)), 0)
      );
    }, 0);
    // The box is 354 points high; a line takes about 1.35 of its size with the space after it.
    if (lines * size * 1.35 <= 354) return size * 100;
  }
  return 1_200;
}

function slideXml(slide: NewSlide): string {
  const size = sizeFor(slide.points);
  const title = shape(2, "title", "", line(slide.title, slide.title.length > 60 ? 2_800 : 3_600));
  const body = slide.points.length
    ? shape(3, "body", "", slide.points.map((point) => line(point, size)).join(""))
    : "";
  return `<p:sld ${NAMES}><p:cSld><p:spTree>${TREE}${title}${body}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
}

const rels = (list: Array<[string, string]>) =>
  `<Relationships xmlns="${PACKAGE}/relationships">${list
    .map(
      ([type, target], at) =>
        `<Relationship Id="rId${at + 1}" Type="${OFFICE_REL}/${type}" Target="${target}"/>`,
    )
    .join("")}</Relationships>`;

function theme(): string {
  const color = (name: string, value: string) =>
    `<a:${name}><a:srgbClr val="${value}"/></a:${name}>`;
  const colors = [
    ["dk1", "1F2933"],
    ["lt1", "FFFFFF"],
    ["dk2", "334155"],
    ["lt2", "F1F5F9"],
    ["accent1", "2563EB"],
    ["accent2", "EA580C"],
    ["accent3", "16A34A"],
    ["accent4", "9333EA"],
    ["accent5", "0891B2"],
    ["accent6", "CA8A04"],
    ["hlink", "2563EB"],
    ["folHlink", "7C3AED"],
  ].map(([name, value]) => color(name ?? "", value ?? ""));
  const font = '<a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/>';
  const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const edge = `<a:ln w="6350">${fill}</a:ln>`;
  const effect = "<a:effectStyle><a:effectLst/></a:effectStyle>";
  return `<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Plain"><a:themeElements><a:clrScheme name="Plain">${colors.join("")}</a:clrScheme><a:fontScheme name="Plain"><a:majorFont>${font}</a:majorFont><a:minorFont>${font}</a:minorFont></a:fontScheme><a:fmtScheme name="Plain"><a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${edge.repeat(3)}</a:lnStyleLst><a:effectStyleLst>${effect.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
}

/** A small slide deck, 16:9: a title and points on each page. */
export function slidesFile(slides: NewSlide[]): Buffer {
  const layout = `<p:cSld name="Title and text"><p:spTree>${TREE}${shape(2, "title", TITLE_PLACE, "<a:p/>")}${shape(3, "body", BODY_PLACE, "<a:p/>")}</p:spTree></p:cSld>`;
  const point =
    '<a:lvl1pPr marL="342900" indent="-342900"><a:spcBef><a:spcPts val="600"/></a:spcBef><a:buFont typeface="Arial"/><a:buChar char="•"/><a:defRPr sz="2800"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mn-lt"/></a:defRPr></a:lvl1pPr>';
  const files: Array<[string, string]> = [
    [
      "[Content_Types].xml",
      `<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="${TYPE}.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="${TYPE}.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="${TYPE}.presentationml.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="${TYPE}.theme+xml"/>${slides
        .map(
          (_, at) =>
            `<Override PartName="/ppt/slides/slide${at + 1}.xml" ContentType="${TYPE}.presentationml.slide+xml"/>`,
        )
        .join("")}</Types>`,
    ],
    ["_rels/.rels", rels([["officeDocument", "ppt/presentation.xml"]])],
    [
      "ppt/presentation.xml",
      `<p:presentation ${NAMES}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${slides
        .map((_, at) => `<p:sldId id="${256 + at}" r:id="rId${at + 3}"/>`)
        .join(
          "",
        )}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`,
    ],
    [
      "ppt/_rels/presentation.xml.rels",
      rels([
        ["slideMaster", "slideMasters/slideMaster1.xml"],
        ["theme", "theme/theme1.xml"],
        ...slides.map((_, at): [string, string] => ["slide", `slides/slide${at + 1}.xml`]),
      ]),
    ],
    [
      "ppt/slideMasters/slideMaster1.xml",
      `<p:sldMaster ${NAMES}>${layout.replace(' name="Title and text"', "").replace("<p:spTree>", '<p:bg><p:bgPr><a:solidFill><a:schemeClr val="bg1"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>')}${COLORS}<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle><a:lvl1pPr><a:defRPr sz="3600" b="1"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mj-lt"/></a:defRPr></a:lvl1pPr></p:titleStyle><p:bodyStyle>${point}</p:bodyStyle><p:otherStyle/></p:txStyles></p:sldMaster>`,
    ],
    [
      "ppt/slideMasters/_rels/slideMaster1.xml.rels",
      rels([
        ["slideLayout", "../slideLayouts/slideLayout1.xml"],
        ["theme", "../theme/theme1.xml"],
      ]),
    ],
    [
      "ppt/slideLayouts/slideLayout1.xml",
      `<p:sldLayout ${NAMES} type="obj" preserve="1">${layout}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`,
    ],
    [
      "ppt/slideLayouts/_rels/slideLayout1.xml.rels",
      rels([["slideMaster", "../slideMasters/slideMaster1.xml"]]),
    ],
    ["ppt/theme/theme1.xml", theme()],
    ...slides.flatMap(
      (slide, at): Array<[string, string]> => [
        [`ppt/slides/slide${at + 1}.xml`, slideXml(slide)],
        [
          `ppt/slides/_rels/slide${at + 1}.xml.rels`,
          rels([["slideLayout", "../slideLayouts/slideLayout1.xml"]]),
        ],
      ],
    ),
  ];
  return zip(files.map(([name, xml]) => [name, Buffer.from(XML_HEAD + xml, "utf8")]));
}
