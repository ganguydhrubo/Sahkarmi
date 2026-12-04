import { describe, expect, it } from "vitest";
import { getArray, getRecord, getString, isRecord, isRpcMessage } from "./protocol";

describe("isRecord", () => {
  it("accepts plain, null-prototype and class objects", () => {
    expect(isRecord({})).toBe(true);
    expect(isRecord({ a: 1 })).toBe(true);
    expect(isRecord(Object.create(null))).toBe(true);
    expect(isRecord(new Date())).toBe(true);
    expect(isRecord(new Map())).toBe(true);
  });

  it("rejects arrays, null, functions and primitives", () => {
    for (const value of [[], [1], null, undefined, () => 1, "x", 0, 1n, true, Symbol("s")]) {
      expect(isRecord(value)).toBe(false);
    }
  });
});

describe("isRpcMessage", () => {
  it("accepts anything with a string method, whatever else it carries", () => {
    expect(isRpcMessage({ method: "turn/started" })).toBe(true);
    expect(isRpcMessage({ method: "" })).toBe(true);
    expect(isRpcMessage({ method: "x", id: { odd: true }, params: 4 })).toBe(true);
    expect(isRpcMessage({ method: "x", result: 1 })).toBe(true);
  });

  it("rejects a method key that is not a string, even when it looks like a response", () => {
    expect(isRpcMessage({ method: 5, id: 1, result: 1 })).toBe(false);
    expect(isRpcMessage({ method: undefined, id: 1, result: 1 })).toBe(false);
    expect(isRpcMessage({ method: null })).toBe(false);
  });

  it("accepts responses with a string or numeric id and a result or error key", () => {
    expect(isRpcMessage({ id: 1, result: {} })).toBe(true);
    expect(isRpcMessage({ id: 0, result: null })).toBe(true);
    expect(isRpcMessage({ id: "a", error: { code: 1, message: "m" } })).toBe(true);
    expect(isRpcMessage({ id: Number.NaN, result: undefined })).toBe(true);
    expect(isRpcMessage({ id: "", error: null })).toBe(true);
  });

  it("rejects responses without a usable id or without result/error", () => {
    expect(isRpcMessage({ id: 1 })).toBe(false);
    expect(isRpcMessage({ result: 1 })).toBe(false);
    expect(isRpcMessage({ id: null, result: 1 })).toBe(false);
    expect(isRpcMessage({ id: ["1"], error: {} })).toBe(false);
    expect(isRpcMessage({ id: true, result: 1 })).toBe(false);
  });

  it("rejects non-records", () => {
    for (const value of [null, undefined, "x", 3, [], [{ method: "x" }]]) {
      expect(isRpcMessage(value)).toBe(false);
    }
  });
});

describe("getString", () => {
  it("returns string values, including the empty string", () => {
    expect(getString({ name: "Asha" }, "name")).toBe("Asha");
    expect(getString({ name: "" }, "name")).toBe("");
  });

  it("returns null for other values, missing keys and non-records", () => {
    expect(getString({ name: 3 }, "name")).toBeNull();
    expect(getString({ name: null }, "name")).toBeNull();
    expect(getString({}, "name")).toBeNull();
    expect(getString(["a"], "0")).toBeNull();
    expect(getString(null, "name")).toBeNull();
    expect(getString("text", "length")).toBeNull();
  });
});

describe("getRecord", () => {
  it("returns the same nested object", () => {
    const inner = { a: 1 };
    expect(getRecord({ inner }, "inner")).toBe(inner);
  });

  it("returns null for arrays, null, primitives, missing keys and non-records", () => {
    expect(getRecord({ inner: [] }, "inner")).toBeNull();
    expect(getRecord({ inner: null }, "inner")).toBeNull();
    expect(getRecord({ inner: "x" }, "inner")).toBeNull();
    expect(getRecord({}, "inner")).toBeNull();
    expect(getRecord(undefined, "inner")).toBeNull();
    expect(getRecord([{ a: 1 }], "0")).toBeNull();
  });
});

describe("getArray", () => {
  it("returns the same array when present", () => {
    const list = [1, "two"];
    expect(getArray({ list }, "list")).toBe(list);
  });

  it("returns a fresh empty array otherwise", () => {
    const first = getArray({ list: "nope" }, "list");
    const second = getArray(null, "list");
    expect(first).toEqual([]);
    expect(second).toEqual([]);
    expect(first).not.toBe(second);
    expect(getArray({ list: { length: 1 } }, "list")).toEqual([]);
    expect(getArray({}, "list")).toEqual([]);
  });
});
