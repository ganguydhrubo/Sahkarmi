import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { LoginVault, loginOrigin, parseLoginCsv, usernameHint } from "./login-vault";
import { SecretCodec } from "./secret-store";

function codec(available = true) {
  return new SecretCodec({
    isEncryptionAvailable: () => available,
    encryptString: (text) => Buffer.from(`locked:${text}`),
    decryptString: (data) => data.toString().replace(/^locked:/, ""),
  });
}

let root = "";
afterEach(async () => {
  if (root) await rm(root, { recursive: true, force: true });
  root = "";
});

async function vault(available = true) {
  root = await mkdtemp(join(tmpdir(), "sahkarmi-vault-"));
  const store = new LoginVault(root, codec(available));
  await store.initialize();
  return store;
}

describe("login vault", () => {
  it("keeps the login ID and password locked on disk and never lists them", async () => {
    const store = await vault();
    const logins = await store.save({
      address: "mail.example.com/login",
      username: "rahul.sharma@gmail.com",
      password: "Secret#123",
    });
    expect(logins).toHaveLength(1);
    expect(logins[0]).toMatchObject({
      origin: "https://mail.example.com",
      label: "mail.example.com",
      usernameHint: "ra•••@gmail.com",
      locked: false,
    });
    expect(JSON.stringify(logins)).not.toContain("Secret#123");
    const file = await readFile(join(root, "login-vault.json"), "utf8");
    expect(file).not.toContain("Secret#123");
    expect(file).not.toContain("rahul.sharma");
  });

  it("gives a value only to a page on the login's own site", async () => {
    const store = await vault();
    const [login] = await store.save({
      address: "https://www.example.com",
      username: "rahul",
      password: "pw",
    });
    const id = login?.id ?? "";
    expect(store.matches("https://example.com")).toHaveLength(1);
    expect(await store.valueFor(id, "https://example.com", "password")).toBe("pw");
    expect(await store.valueFor(id, "https://www.example.com", "username")).toBe("rahul");
    expect(store.matches("https://evil-example.com")).toEqual([]);
    expect(await store.valueFor(id, "https://example.com.evil.in", "password")).toBeNull();
    expect(await store.valueFor(id, "http://www.example.com", "password")).toBeNull();
  });

  it("remembers which coworkers a login was filled in for, across restarts", async () => {
    const store = await vault();
    const [login] = await store.save({ address: "a.com", username: "me", password: "one" });
    const id = login?.id ?? "";
    expect(store.matches("https://a.com")[0]?.usedBy).toEqual([]);
    await store.valueFor(id, "https://a.com", "username", "asha");
    await store.valueFor(id, "https://a.com", "password", "wei");
    await store.valueFor(id, "https://a.com", "password", "asha");
    // A page on another site records nothing.
    await store.valueFor(id, "https://evil.example", "password", "kenji");
    expect(store.matches("https://a.com")[0]?.usedBy).toEqual(["wei", "asha"]);
    const again = new LoginVault(root, codec(true));
    await again.initialize();
    expect(again.matches("https://a.com")[0]?.usedBy).toEqual(["wei", "asha"]);
  });

  it("keeps saved values when edit boxes are left empty", async () => {
    const store = await vault();
    const [login] = await store.save({ address: "a.com", username: "me", password: "one" });
    await store.save({ id: login?.id, address: "a.com", label: "Office mail" });
    expect(store.list()[0]?.label).toBe("Office mail");
    expect(await store.valueFor(login?.id ?? "", "https://a.com", "password")).toBe("one");
    expect(await store.valueFor(login?.id ?? "", "https://a.com", "username")).toBe("me");
  });

  it("saves nothing when Windows cannot lock it", async () => {
    const store = await vault(false);
    await expect(store.save({ address: "a.com", password: "x" })).rejects.toThrow(/cannot lock/);
    await expect(store.importCsv("url,password\na.com,x")).rejects.toThrow(/cannot lock/);
    expect(store.list()).toEqual([]);
  });

  it("imports browser and password-app CSV exports, skipping repeats", async () => {
    const store = await vault();
    const chrome = [
      "name,url,username,password,note",
      'Gmail,https://accounts.google.com/signin,me@gmail.com,"p,w""1",',
      "Bad,notaurl,x,y,",
    ].join("\n");
    expect(await store.importCsv(chrome)).toMatchObject({ added: 1, skipped: 0 });
    expect(await store.importCsv(chrome)).toMatchObject({ added: 0, skipped: 1 });
    // The same login twice in one file is saved once.
    const twice = "url,username,password\nhttps://shop.example,me,a\nhttps://shop.example,me,b";
    expect(await store.importCsv(twice)).toMatchObject({ added: 1, skipped: 1 });
    const bitwarden =
      "folder,name,login_uri,login_username,login_password\n,Tally,tally.example.in,admin,t1";
    expect(parseLoginCsv(bitwarden)).toEqual([
      { origin: "https://tally.example.in", label: "Tally", username: "admin", password: "t1" },
    ]);
    const [gmail] = store.list();
    expect(await store.valueFor(gmail?.id ?? "", "https://accounts.google.com", "password")).toBe(
      'p,w"1',
    );
  });
});

describe("helpers", () => {
  it("reads website addresses and shortens login IDs", () => {
    expect(loginOrigin("example.com")).toBe("https://example.com");
    expect(loginOrigin("javascript:alert(1)")).toBeNull();
    expect(loginOrigin("hello")).toBeNull();
    expect(usernameHint("9876543210")).toBe("98•••0");
  });
});
