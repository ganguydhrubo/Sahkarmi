import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  DeviceService,
  deviceChanges,
  deviceProblem,
  devicesForCoworker,
  parseDeviceList,
} from "./devices";

const reading = (devices: unknown[], drivers: unknown[] = []) =>
  JSON.stringify({ devices, drivers });

const mouse = {
  Name: "USB Mouse",
  PNPClass: "Mouse",
  Manufacturer: "Logi",
  DeviceID: "USB\\VID_1",
  ConfigManagerErrorCode: 0,
};
const camera = {
  Name: "HD Camera",
  PNPClass: "Camera",
  Manufacturer: "Acme",
  DeviceID: "USB\\VID_2",
  ConfigManagerErrorCode: 28,
};
const plumbing = {
  Name: "PCI bridge",
  PNPClass: "System",
  DeviceID: "PCI\\X",
  ConfigManagerErrorCode: 0,
};

describe("deviceProblem", () => {
  it("puts Windows codes in plain groups", () => {
    expect(deviceProblem(0)).toBeNull();
    expect(deviceProblem(28)).toBe("no-driver");
    expect(deviceProblem(22)).toBe("disabled");
    expect(deviceProblem(14)).toBe("restart");
    expect(deviceProblem(52)).toBe("blocked");
    expect(deviceProblem(10)).toBe("not-working");
  });
});

describe("parseDeviceList", () => {
  it("joins drivers by device id and sorts problems first", () => {
    const list = parseDeviceList(
      reading(
        [plumbing, mouse, camera],
        [
          {
            DeviceID: "usb\\vid_1",
            DriverVersion: "1.2",
            DriverDate: "2024-01-02",
            DriverProviderName: "Microsoft",
            IsSigned: true,
            Signer: "Microsoft Windows",
          },
        ],
      ),
    );
    expect(list.map((d) => d.name)).toEqual(["HD Camera", "USB Mouse", "PCI bridge"]);
    expect(list[0]).toMatchObject({ problem: "no-driver", main: true, driverVersion: null });
    expect(list[1]).toMatchObject({
      driverVersion: "1.2",
      signed: true,
      signer: "Microsoft Windows",
    });
    expect(list[2].main).toBe(false);
  });

  it("accepts a single object instead of a list and skips bad entries", () => {
    expect(parseDeviceList(JSON.stringify({ devices: mouse, drivers: null }))).toHaveLength(1);
    expect(parseDeviceList(reading([{ Name: "" }, 5, null]))).toEqual([]);
    expect(parseDeviceList("[]")).toEqual([]);
  });
});

describe("deviceChanges", () => {
  it("notices plug-ins, removals, problems and fixes", () => {
    const before = parseDeviceList(reading([mouse, plumbing]));
    const broken = parseDeviceList(reading([camera, { ...mouse, ConfigManagerErrorCode: 10 }]));
    const kinds = deviceChanges(before, broken, "t").map((e) => `${e.kind}:${e.name}`);
    expect(kinds).toEqual(["connected:HD Camera", "problem:HD Camera", "problem:USB Mouse"]);
    const fixed = deviceChanges(broken, parseDeviceList(reading([mouse])), "t");
    expect(fixed.map((e) => `${e.kind}:${e.name}`)).toEqual([
      "fixed:USB Mouse",
      "removed:HD Camera",
    ]);
  });
});

describe("DeviceService", () => {
  let folder = "";
  afterEach(async () => {
    if (folder) await rm(folder, { recursive: true, force: true });
  });

  it("keeps history, reports new problems and keeps drivers on a quick reading", async () => {
    folder = await mkdtemp(join(tmpdir(), "devices-"));
    const readings = [
      reading([mouse], [{ DeviceID: mouse.DeviceID, DriverVersion: "9.9" }]),
      reading([mouse, camera]),
    ];
    const calls: boolean[] = [];
    const service = new DeviceService(folder, async (quick) => {
      calls.push(quick);
      return readings.shift() ?? "{}";
    });
    await service.initialize();
    const problems: string[] = [];
    service.onProblem((events) => problems.push(...events.map((e) => e.name)));
    expect((await service.refresh()).devices).toHaveLength(1);
    const state = await service.refresh(true);
    expect(calls).toEqual([false, true]);
    expect(problems).toEqual(["HD Camera"]);
    expect(state.devices?.find((d) => d.name === "USB Mouse")?.driverVersion).toBe("9.9");
    expect(state.history[0].kind).toBe("problem");

    // A full reading asked while a quick one runs still ends with a full reading.
    const order: boolean[] = [];
    let release: (text: string) => void = () => undefined;
    const slow = new DeviceService(folder, (quick) => {
      order.push(quick);
      return quick
        ? new Promise<string>((resolve) => {
            release = resolve;
          })
        : Promise.resolve(reading([mouse], [{ DeviceID: mouse.DeviceID, DriverVersion: "7.7" }]));
    });
    await slow.initialize();
    const quickRead = slow.refresh(true);
    const fullRead = slow.refresh(false);
    release(reading([mouse]));
    await quickRead;
    const full = await fullRead;
    expect(order).toEqual([true, false]);
    expect(full.devices?.[0].driverVersion).toBe("7.7");

    const again = new DeviceService(folder, null);
    await again.initialize();
    expect(again.state()).toMatchObject({ supported: false, devices: null });
    expect(again.state().history).toHaveLength(2);
    expect(devicesForCoworker(again.state(), false)).toContain("Windows only");
    expect(JSON.parse(devicesForCoworker(state, false)).problemCount).toBe(1);
  });
});
