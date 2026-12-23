import { fireEvent, render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import type { AttachmentSummary } from "../../../../shared/ipc";
import { t } from "../../i18n";
import { AttachmentCards, fileBadge, groupAttachments } from "./attachments";

function file(
  id: string,
  name: string,
  previewKind: AttachmentSummary["previewKind"],
  origin?: AttachmentSummary["origin"],
): AttachmentSummary {
  return {
    id,
    name,
    size: 2048,
    kind: previewKind === "image" ? "image" : "file",
    mimeType: previewKind === "image" ? "image/jpeg" : "text/plain",
    previewKind,
    previewUrl: `sahkarmi-attachment://file/${id}`,
    ...(origin ? { origin } : {}),
  };
}

const at = "2026-12-18T10:00:00.000Z";
const capture = (captureId: string) => [
  file(`${captureId}-t`, "screen-text-1.txt", "text", {
    kind: "screen-text",
    captureId,
    capturedAt: at,
  }),
  file(`${captureId}-i`, "screen-1.jpg", "image", {
    kind: "screen-image",
    captureId,
    capturedAt: at,
  }),
];

describe("Screen snapshot (owner's case: picture and screen text were two rows)", () => {
  it("groups one capture's picture and text, picture first, and keeps other files apart", () => {
    const own = file("own", "screen-2.jpg", "image"); // a user's file with a capture-like name
    const { snapshots, files } = groupAttachments([...capture("c1"), own]);
    expect(snapshots).toHaveLength(1);
    expect(snapshots[0].files.map((f) => f.origin?.kind)).toEqual(["screen-image", "screen-text"]);
    expect(files).toEqual([own]);
  });

  it("groups an older capture (no tag) by the number its two files share, and nothing else", () => {
    const old = [
      file("i", "screen-1797533397620.jpg", "image"),
      file("t", "screen-text-1797533397620.txt", "text"),
      file("x", "screen-1797533399999.jpg", "image"), // no words file: stays a file
    ];
    const { snapshots, files } = groupAttachments(old);
    expect(snapshots).toHaveLength(1);
    expect(snapshots[0].files.map((f) => f.id)).toEqual(["i", "t"]);
    expect(files.map((f) => f.id)).toEqual(["x"]);
  });

  it("keeps two captures as two snapshots", () => {
    expect(groupAttachments([...capture("c1"), ...capture("c2")]).snapshots).toHaveLength(2);
  });

  it("shows one disclosure that still opens, previews and reveals each file", async () => {
    const onPreview = vi.fn();
    const onAction = vi.fn();
    render(() => (
      <AttachmentCards attachments={capture("c1")} onPreview={onPreview} onAction={onAction} />
    ));
    expect(screen.getAllByText("Screen snapshot")).toHaveLength(1);
    const details = document.querySelector("details.screen-snapshot") as HTMLDetailsElement;
    expect(details.open).toBe(false);
    details.open = true;
    await fireEvent.click(screen.getByRole("button", { name: /screen-text-1\.txt/ }));
    expect(onPreview).toHaveBeenCalledWith(expect.objectContaining({ id: "c1-t" }));
    await fireEvent.click(screen.getAllByRole("button", { name: t("previewMore") })[0]);
    await fireEvent.click(screen.getByRole("menuitem", { name: "Open" }));
    expect(onAction).toHaveBeenCalledWith(expect.objectContaining({ id: "c1-i" }), "open");
  });

  it("opens a file with one click; without a Preview tab a picture opens in the quick look", async () => {
    const onPreview = vi.fn();
    const onAction = vi.fn();
    const onOpenPreview = vi.fn();
    const pdf = {
      ...capture("z")[0],
      id: "p1",
      name: "a-very-long-quarterly-sales-report-2026.pdf",
      origin: undefined,
      previewKind: "pdf" as const,
    };
    const { unmount } = render(() => (
      <AttachmentCards
        attachments={[pdf]}
        onPreview={onPreview}
        onAction={onAction}
        onOpenPreview={onOpenPreview}
      />
    ));
    // The whole name is there; only the card's width shortens it, at the end.
    expect(screen.getByText(pdf.name)).toBeTruthy();
    await fireEvent.click(screen.getByRole("button", { name: /Preview a-very-long/ }));
    expect(onOpenPreview).toHaveBeenCalledWith(expect.objectContaining({ id: "p1" }));
    unmount();
    render(() => <AttachmentCards attachments={[pdf]} onPreview={onPreview} onAction={onAction} />);
    await fireEvent.click(screen.getByRole("button", { name: /Preview a-very-long/ }));
    expect(onPreview).toHaveBeenCalledWith(expect.objectContaining({ id: "p1" }));
  });
});

describe("the result of a task (A13 points 16 and 35)", () => {
  it("names the real type on the badge", () => {
    expect(fileBadge(file("a", "notes.md", "text"))).toBe("MD");
    expect(fileBadge(file("a", "page.html", "text"))).toBe("HTML");
    expect(fileBadge(file("a", "list.csv", "text"))).toBe("CSV");
    expect(fileBadge(file("a", "report.pdf", "pdf"))).toBe("PDF");
  });

  it("offers the page, not the note beside it, with the label apart from the name", async () => {
    const onOpenPreview = vi.fn();
    render(() => (
      <AttachmentCards
        attachments={[file("n", "notes.md", "text"), file("p", "page.html", "text")]}
        onPreview={vi.fn()}
        onAction={vi.fn()}
        onOpenPreview={onOpenPreview}
        offer
      />
    ));
    const offer = document.querySelector(".preview-offer") as HTMLButtonElement;
    expect([...offer.children].map((part) => part.textContent)).toEqual([
      "◧",
      t("previewOpen"),
      "page.html",
    ]);
    await fireEvent.click(offer);
    expect(onOpenPreview).toHaveBeenCalledWith(expect.objectContaining({ id: "p" }));
  });
});
