/** What is wrong with the Store package's own description, or nothing. */
export function storeManifestFaults(
  manifest: string,
  wanted: { version: string; name: string; publisher: string },
): string[] {
  const identity = /<Identity\b[^>]*>/.exec(manifest)?.[0] ?? "";
  const has = (name: string) => new RegExp(`\\s${name}=(["'])(.*?)\\1`).exec(identity)?.[2] ?? "";
  const expected = {
    Name: wanted.name,
    Publisher: wanted.publisher,
    Version: `${wanted.version}.0`,
    ProcessorArchitecture: "x64",
  };
  return Object.entries(expected)
    .filter(([name, value]) => !value || has(name) !== value)
    .map(([name, value]) => `${name} is "${has(name)}", wanted "${value}"`);
}
