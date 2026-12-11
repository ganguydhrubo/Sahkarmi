import { describe, expect, it } from "vitest";
import {
  authHeaders,
  checkOwnAiKey,
  classifyRefusal,
  modelNamesFrom,
  tinyRequest,
} from "./own-ai-check";

const KEY = "sk-secret-123";

function answer(status: number, body: unknown): Response {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
}

/** A fake service: answers by path, and records each request. */
function service(routes: Record<string, Response | "down">) {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = [];
  const fetcher = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const path = new URL(url).pathname;
    const route = Object.entries(routes).find(([suffix]) => path.endsWith(suffix))?.[1];
    if (!route || route === "down") throw new TypeError("fetch failed");
    return route.clone();
  }) as typeof fetch;
  return { fetcher, calls };
}

describe("key headers and model lists per API", () => {
  it("sends the key the way each API wants it", () => {
    expect(authHeaders("openai", KEY)).toEqual({ authorization: `Bearer ${KEY}` });
    expect(authHeaders("anthropic", KEY)).toEqual({
      "x-api-key": KEY,
      "anthropic-version": "2023-06-01",
    });
    expect(authHeaders("google", KEY)).toEqual({ "x-goog-api-key": KEY });
    expect(authHeaders("openai", null)).toEqual({});
  });

  it("reads OpenAI/Anthropic data[].id and Gemini models[].name (chat models only)", () => {
    expect(modelNamesFrom("openai", { data: [{ id: "a" }, { id: "a" }, { id: 3 }, {}] })).toEqual([
      "a",
    ]);
    expect(
      modelNamesFrom("google", {
        models: [
          { name: "models/gemini-2.5-flash", supportedGenerationMethods: ["generateContent"] },
          { name: "models/text-embedding-004", supportedGenerationMethods: ["embedContent"] },
        ],
      }),
    ).toEqual(["gemini-2.5-flash"]);
    expect(modelNamesFrom("openai", null)).toEqual([]);
  });

  it("builds a 1-token request in each API's own shape", () => {
    expect(tinyRequest("openai", "https://x/v1", "m")).toMatchObject({
      url: "https://x/v1/chat/completions",
      body: { model: "m", max_tokens: 1 },
    });
    expect(tinyRequest("anthropic", "https://a/v1", "c")).toMatchObject({
      url: "https://a/v1/messages",
      body: { model: "c", max_tokens: 1 },
    });
    expect(tinyRequest("google", "https://g/v1beta", "gemini-2.5-flash")).toMatchObject({
      url: "https://g/v1beta/models/gemini-2.5-flash:generateContent",
      body: { generationConfig: { maxOutputTokens: 1 } },
    });
  });
});

describe("Test key: refusals in plain words", () => {
  it.each([
    [401, '{"error":{"message":"Incorrect API key provided: sk-se***23"}}', "wrong-key"],
    [403, "Forbidden", "other"],
    [403, '{"error":{"message":"Invalid API key"}}', "wrong-key"],
    [400, '{"error":{"status":"INVALID_ARGUMENT","message":"API key not valid."}}', "wrong-key"],
    [402, '{"error":{"message":"Insufficient Balance"}}', "no-credit"],
    [429, '{"error":{"code":"insufficient_quota"}}', "no-credit"],
    [400, '{"error":{"message":"Your credit balance is too low"}}', "no-credit"],
    [403, '{"error":{"code":"unsupported_country_region_territory"}}', "region"],
    [400, '{"error":{"message":"User location is not supported for the API use."}}', "region"],
    [404, '{"error":{"message":"model: foo"}}', "wrong-model"],
    [400, '{"error":{"code":"model_not_found"}}', "wrong-model"],
    [429, '{"error":{"code":"credit_balance_exhausted"}}', "no-credit"],
    [429, '{"error":{"type":"exceeded_current_quota_error"}}', "no-credit"],
    [429, '{"error":{"code":"1113","message":"Insufficient balance"}}', "no-credit"],
    [403, '{"error":{"code":"AccountOverdueError"}}', "no-credit"],
    [400, '{"error":{"message":"An incorrect API key was supplied."}}', "wrong-key"],
    [429, '{"error":{"message":"Rate limit reached"}}', "busy"],
    [500, "oops", "other"],
  ])("%i %s → %s", (status, text, result) => {
    expect(classifyRefusal(status, text)).toBe(result);
  });
});

describe("Test key: the call", () => {
  it("lists models only when no model is chosen", async () => {
    const { fetcher, calls } = service({ "/models": answer(200, { data: [{ id: "grok-4" }] }) });
    const check = await checkOwnAiKey(
      { api: "openai", baseUrl: "https://api.x.ai/v1", key: KEY },
      fetcher,
    );
    expect(check).toEqual({ result: "key-ok", status: 200, models: ["grok-4"] });
    expect(calls).toHaveLength(1);
  });

  it("sends one 1-token request when a model is chosen", async () => {
    const { fetcher, calls } = service({
      "/models": answer(200, { data: [{ id: "deepseek-chat" }] }),
      "/chat/completions": answer(200, { choices: [] }),
    });
    const check = await checkOwnAiKey(
      { api: "openai", baseUrl: "https://api.deepseek.com", key: KEY, model: "deepseek-chat" },
      fetcher,
    );
    expect(check.result).toBe("works");
    expect(calls[1]?.init?.method).toBe("POST");
    expect(JSON.parse(String(calls[1]?.init?.body))).toMatchObject({ max_tokens: 1 });
  });

  it("warns when the plan allows fewer tokens a minute than one coworker job needs", async () => {
    const small = new Response(JSON.stringify({ choices: [] }), {
      status: 200,
      headers: { "x-ratelimit-limit-tokens": "12000", "x-ratelimit-limit-requests": "14400" },
    });
    const { fetcher } = service({
      "/models": answer(200, { data: [{ id: "llama-3.3-70b-versatile" }] }),
      "/chat/completions": small,
    });
    const check = await checkOwnAiKey(
      {
        api: "openai",
        baseUrl: "https://api.groq.com/openai/v1",
        key: KEY,
        model: "llama-3.3-70b-versatile",
      },
      fetcher,
    );
    expect(check).toEqual({
      result: "small-plan",
      status: 200,
      models: ["llama-3.3-70b-versatile"],
      tokensPerMinute: 12000,
    });
    const big = new Response(JSON.stringify({ choices: [] }), {
      status: 200,
      headers: { "x-ratelimit-limit-tokens": "2000000" },
    });
    const paid = service({ "/chat/completions": big });
    expect(
      (
        await checkOwnAiKey(
          {
            api: "openai",
            baseUrl: "https://api.openai.com/v1",
            key: KEY,
            model: "gpt-4.1",
            noModelList: true,
          },
          paid.fetcher,
        )
      ).result,
    ).toBe("works");
  });

  it("reports no credit from the tiny request, keeping the models it found", async () => {
    const { fetcher } = service({
      "/models": answer(200, { data: [{ id: "deepseek-chat" }] }),
      "/chat/completions": answer(402, { error: { message: "Insufficient Balance" } }),
    });
    const check = await checkOwnAiKey(
      { api: "openai", baseUrl: "https://api.deepseek.com", key: KEY, model: "deepseek-chat" },
      fetcher,
    );
    expect(check).toEqual({ result: "no-credit", status: 402, models: ["deepseek-chat"] });
  });

  it("skips the model list where the company has none, and asks for a model first", async () => {
    const empty = service({});
    expect(
      await checkOwnAiKey(
        { api: "openai", baseUrl: "https://q/v1", key: KEY, noModelList: true },
        empty.fetcher,
      ),
    ).toEqual({ result: "pick-model", status: null, models: [] });
    expect(empty.calls).toHaveLength(0);
    const { fetcher, calls } = service({
      "/chat/completions": answer(403, { code: "Arrearage", message: "Access denied" }),
    });
    const check = await checkOwnAiKey(
      { api: "openai", baseUrl: "https://q/v1", key: KEY, noModelList: true, model: "qwen-plus" },
      fetcher,
    );
    expect(check.result).toBe("no-credit");
    expect(calls).toHaveLength(1);
  });

  it("asks the key path first where the model list is open to everyone", async () => {
    const { fetcher, calls } = service({
      "/key": answer(401, { error: { message: "No auth credentials found" } }),
      "/models": answer(200, { data: [{ id: "x" }] }),
    });
    const check = await checkOwnAiKey(
      { api: "openai", baseUrl: "https://openrouter.ai/api/v1", key: KEY, keyPath: "/key" },
      fetcher,
    );
    expect(check.result).toBe("wrong-key");
    expect(calls).toHaveLength(1);
  });

  it("says network when nothing answers, and never puts the key in the result", async () => {
    const { fetcher } = service({ "/models": "down" });
    const check = await checkOwnAiKey(
      { api: "anthropic", baseUrl: "https://api.anthropic.com/v1", key: KEY },
      fetcher,
    );
    expect(check).toEqual({ result: "network", status: null, models: [] });
    const refused = await checkOwnAiKey(
      { api: "openai", baseUrl: "https://api.openai.com/v1", key: KEY },
      service({ "/models": answer(401, `Incorrect API key provided: ${KEY}`) }).fetcher,
    );
    expect(JSON.stringify(refused)).not.toContain(KEY);
  });
});
