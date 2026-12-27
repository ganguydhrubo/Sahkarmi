import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { HostDesktopApi, HostStatus } from "../../../shared/ipc";
import { countdown, groupCode, HostSettings } from "./HostSettings";

function status(patch: Partial<HostStatus> = {}): HostStatus {
  return {
    enabled: true,
    running: true,
    port: 47821,
    startWithWindows: false,
    canStartWithWindows: true,
    address: null,
    addressFromTailscale: false,
    tailscale: { installed: false, connected: false, dnsName: null, serving: false },
    devices: [],
    pairing: null,
    activity: [],
    installQrSvg: "<svg data-install></svg>",
    error: null,
    ...patch,
  };
}

function mockHost(initial: HostStatus): HostDesktopApi {
  const api: HostDesktopApi = {
    status: vi.fn(async () => initial),
    setEnabled: vi.fn(async (enabled) => status({ enabled, running: enabled })),
    setStartWithWindows: vi.fn(async (enabled) => ({ ...initial, startWithWindows: enabled })),
    setAddress: vi.fn(async () => initial),
    setupTailscale: vi.fn(async () => initial),
    startPairing: vi.fn(async () => initial),
    cancelPairing: vi.fn(async () => initial),
    removeDevice: vi.fn(async () => initial),
  };
  Object.assign(window, { sahkarmi: { host: api, openExternal: vi.fn(async () => undefined) } });
  return api;
}

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, "sahkarmi");
});

describe("Phone & Host settings", () => {
  it("starts switched off with one clear switch", async () => {
    const api = mockHost(status({ enabled: false, running: false }));
    render(() => <HostSettings />);
    const toggle = await screen.findByRole("switch", { name: "Sahkarmi Host" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(screen.queryByText("Three steps, once")).not.toBeInTheDocument();
    fireEvent.click(toggle);
    await waitFor(() => expect(api.setEnabled).toHaveBeenCalledWith(true));
    // Not set up yet, so it does not claim the phone can connect.
    expect(await screen.findByText("On: finish the steps below")).toBeInTheDocument();
  });

  it("guides to the first missing step: get Tailscale", async () => {
    mockHost(status());
    render(() => <HostSettings />);
    expect(await screen.findByRole("button", { name: "Get Tailscale (free)" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pair a phone" })).not.toBeInTheDocument();
  });

  it("offers one-click sharing once Tailscale is connected", async () => {
    const api = mockHost(
      status({
        tailscale: { installed: true, connected: true, dnsName: "pc.tail1.ts.net", serving: false },
      }),
    );
    render(() => <HostSettings />);
    fireEvent.click(await screen.findByRole("button", { name: "Set it up for me" }));
    await waitFor(() => expect(api.setupTailscale).toHaveBeenCalled());
  });

  it("shows the QR, the code in two groups and a countdown while pairing", async () => {
    const expiresAt = new Date(Date.now() + 90_000).toISOString();
    mockHost(
      status({
        address: "https://pc.tail1.ts.net",
        addressFromTailscale: true,
        tailscale: { installed: true, connected: true, dnsName: "pc.tail1.ts.net", serving: true },
        pairing: {
          code: "ABCD2345",
          url: "https://pc.tail1.ts.net/#pair=ABCD2345",
          qrSvg: "<svg data-qr></svg>",
          expiresAt,
        },
      }),
    );
    const { container } = render(() => <HostSettings />);
    expect(await screen.findByText("ABCD 2345")).toBeInTheDocument();
    expect(container.querySelector(".host-qr svg")).not.toBeNull();
    expect(screen.getByText(/Expires in 1:[23]\d/)).toBeInTheDocument();
  });

  it("every button does its own thing: check, pair, cancel, remove, startup and own address", async () => {
    const paired = status({
      tailscale: { installed: true, connected: true, dnsName: "pc.example.ts.net", serving: true },
      address: "https://pc.example.ts.net",
      addressFromTailscale: true,
      devices: [
        { id: "d1", name: "Riya's phone", pairedAt: "2026-12-01T09:00:00Z", lastSeenAt: null },
      ],
    } as Partial<HostStatus>);
    const api = mockHost(paired);
    const pairing = {
      ...paired,
      pairing: {
        code: "ABCD2345",
        qrSvg: "<svg></svg>",
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
      },
    } as HostStatus;
    vi.mocked(api.startPairing).mockResolvedValue(pairing);
    render(() => <HostSettings />);
    fireEvent.click(await screen.findByRole("button", { name: "Pair another phone" }));
    await waitFor(() => expect(api.startPairing).toHaveBeenCalledOnce());
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(api.cancelPairing).toHaveBeenCalledOnce());

    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValue(true);
    const remove = await screen.findByRole("button", { name: "Remove" });
    fireEvent.click(remove);
    expect(api.removeDevice).not.toHaveBeenCalled();
    fireEvent.click(remove);
    await waitFor(() => expect(api.removeDevice).toHaveBeenCalledWith("d1"));
    confirm.mockRestore();

    const startup = screen.getByRole("checkbox") as HTMLInputElement;
    await waitFor(() => expect(startup).toBeEnabled());
    // Windows says no: the box shows the real setting again.
    vi.mocked(api.setStartWithWindows).mockRejectedValueOnce(new Error("refused"));
    fireEvent.click(startup);
    await waitFor(() => expect(api.setStartWithWindows).toHaveBeenCalledWith(true));
    await waitFor(() => expect(startup).not.toBeChecked());

    const address = screen.getByRole("textbox");
    fireEvent.input(address, { target: { value: "https://my.example" } });
    fireEvent.submit(address.closest("form") as HTMLFormElement);
    await waitFor(() => expect(api.setAddress).toHaveBeenCalledWith("https://my.example"));
  });

  it("opens the Tailscale page and looks again for it", async () => {
    const api = mockHost(status());
    render(() => <HostSettings />);
    fireEvent.click(await screen.findByRole("button", { name: /^Get Tailscale/ }));
    expect(window.sahkarmi.openExternal).toHaveBeenCalledWith("tailscale-download");
    fireEvent.click(screen.getByRole("button", { name: "Check again" }));
    await waitFor(() => expect(api.status).toHaveBeenCalledWith({ refresh: true }));
  });

  it("folded parts open: the code to type, the page without Tailscale, the own address", async () => {
    const ready = { installed: true, connected: true, dnsName: "pc.tail1.ts.net", serving: true };
    const fold = async (pairing: HostStatus["pairing"]) => {
      mockHost(status({ tailscale: ready, address: "https://pc.tail1.ts.net", pairing }));
      const { container } = render(() => <HostSettings />);
      await waitFor(() =>
        expect(container.querySelectorAll("details").length).toBeGreaterThanOrEqual(2),
      );
      for (const part of container.querySelectorAll("details")) {
        expect(part.open).toBe(false);
        fireEvent.click(part.querySelector("summary") as HTMLElement);
        expect(part.open).toBe(true);
      }
      cleanup();
    };
    await fold(null);
    const expiresAt = new Date(Date.now() + 60_000).toISOString();
    await fold({ code: "12345678", expiresAt, qrSvg: "<svg></svg>" } as never);
  });

  it("formats codes and time left", () => {
    expect(groupCode("ABCD2345")).toBe("ABCD 2345");
    expect(countdown(119_100)).toBe("2:00");
    expect(countdown(61_000)).toBe("1:01");
    expect(countdown(-5)).toBe("0:00");
  });
});
