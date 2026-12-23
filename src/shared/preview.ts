/**
 * The Preview pane (owner, 18 Dec): what a file a coworker made, or a chat file, looks like
 * beside the chat. Images, PDFs and web pages are shown by the page itself from their
 * attachment address; everything else is read in the main process into one of these plain
 * shapes, so no parser ships in the renderer and nothing in a file can run.
 */
export type PreviewDocument =
  | { kind: "html"; url: string }
  | { kind: "image"; url: string }
  | { kind: "pdf"; url: string }
  | { kind: "text"; text: string; truncated: boolean }
  | { kind: "markdown"; text: string; truncated: boolean }
  | { kind: "table"; sheets: PreviewSheet[] }
  | { kind: "document"; blocks: PreviewBlock[]; truncated: boolean }
  | {
      kind: "slides";
      slides: PreviewSlide[];
      truncated: boolean;
      /** The slide's width in points and width / height, for drawing it to scale. */
      widthPt?: number;
      ratio?: number;
    }
  | { kind: "other" };

export interface PreviewSheet {
  name: string;
  rows: string[][];
  /** The sheet had more rows or columns than are shown. */
  truncated: boolean;
}

export type PreviewBlock =
  | { type: "heading"; level: number; text: string }
  | { type: "paragraph"; text: string }
  | { type: "item"; text: string; depth: number }
  | { type: "table"; rows: string[][] }
  | { type: "image"; src: string; alt: string };

export interface PreviewSlide {
  title: string;
  lines: string[];
  /** A plain colour ("#rrggbb") for the slide's background, when it sets one. */
  background?: string;
  /** What is drawn on the slide, at its place (fractions of the slide's width and height). */
  boxes?: PreviewSlideBox[];
}

export interface PreviewSlideBox {
  x: number;
  y: number;
  w: number;
  h: number;
  title?: boolean;
  text?: string[];
  /** Text size in points. */
  size?: number;
  bold?: boolean;
  align?: "start" | "center" | "end";
  color?: string;
  fill?: string;
  /** A picture as a data: address. */
  image?: string;
}

/** The kinds the pane can show (everything else offers Open and Show in folder). */
export function previewKindOf(name: string): PreviewDocument["kind"] {
  const extension = name.toLowerCase().match(/\.[a-z0-9]+$/)?.[0] ?? "";
  // A dashboard is drawn by the app as a still page (dashboard-page.ts).
  if (/^\.(html?|dashboard)$/.test(extension)) return "html";
  if (/^\.(png|jpe?g|gif|webp|avif|svg|bmp)$/.test(extension)) return "image";
  if (extension === ".pdf") return "pdf";
  if (/^\.(md|markdown)$/.test(extension)) return "markdown";
  if (/^\.(csv|tsv|xlsx)$/.test(extension)) return "table";
  if (extension === ".docx") return "document";
  if (extension === ".pptx") return "slides";
  if (
    /^\.(txt|log|json|xml|ya?ml|ini|toml|css|js|jsx|ts|tsx|py|sql|sh|ps1|java|go|rs|c|cpp|h|cs|rb|php)$/.test(
      extension,
    )
  ) {
    return "text";
  }
  return "other";
}

/** A local site a coworker started: only these open in the Browser tab without asking. */
export function localSiteAddress(text: string): string | null {
  const match = text.match(
    /\bhttps?:\/\/(?:localhost|127\.0\.0\.1)(?::\d{2,5})?(?:\/[^\s)<>"'`]*)?/i,
  );
  return match ? match[0].replace(/[.,;:!?]+$/, "") : null;
}
