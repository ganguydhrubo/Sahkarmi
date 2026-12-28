import { fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BrowserTab } from "../../../shared/ipc";
import { t } from "../i18n";
import { BrowserMoreTabs } from "./BrowserMoreTabs";

const tab = (id: string, title: string) =>
  ({ id, title, url: `https://example.com/${id}` }) as unknown as BrowserTab;

afterEach(() => {
  (window as unknown as { sahkarmi?: unknown }).sahkarmi = undefined;
});

describe("BrowserMoreTabs", () => {
  it("lists the sleeping pages, and a search finds the open ones too", async () => {
    (window as unknown as { sahkarmi: unknown }).sahkarmi = {
      browser: { recentlyClosed: async () => ({ tabs: [], tidied: 0 }) },
    };
    const sleeping = tab("a", "Old list");
    const opened = tab("b", "Kite page 3");
    const onOpen = vi.fn();
    render(() => (
      <BrowserMoreTabs
        botId="b1"
        tabs={[sleeping]}
        allTabs={[opened, sleeping]}
        onOpen={onOpen}
        onReopen={vi.fn()}
      />
    ));
    expect(screen.getByRole("button", { name: /Old list/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Kite page 3/ })).toBeNull();
    fireEvent.input(screen.getByRole("searchbox"), { target: { value: "page 3" } });
    fireEvent.click(await screen.findByRole("button", { name: /Kite page 3/ }));
    expect(onOpen).toHaveBeenCalledWith("b");
    fireEvent.input(screen.getByRole("searchbox"), { target: { value: "nowhere" } });
    expect(await screen.findByText(t("browserNoTabFound"))).toBeTruthy();
  });
});
