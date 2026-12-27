import { expect, it } from "vitest";
import { storeManifestFaults } from "./store-manifest";

const wanted = { version: "0.43.0", name: "Dhrubo.Sahkarmi", publisher: "CN=1" };
const manifest = (version: string) =>
  `<Package><Identity Name="Dhrubo.Sahkarmi" ProcessorArchitecture="x64" Publisher='CN=1' Version="${version}" /></Package>`;

it("knows a Store package that is ours, and one that is not", () => {
  expect(storeManifestFaults(manifest("0.43.0.0"), wanted)).toEqual([]);
  expect(storeManifestFaults(manifest("0.42.0.0"), wanted)).toHaveLength(1);
  expect(storeManifestFaults("<Package/>", wanted)).toHaveLength(4);
});
