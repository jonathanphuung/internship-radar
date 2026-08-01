import test from "node:test";
import assert from "node:assert/strict";
import { createNoResultsPayload, postDiscord } from "../src/discord.js";

test("builds a no-results Discord message", () => {
  const payload = createNoResultsPayload(0, "123");
  assert.equal(payload.content, "<@123>");
  assert.deepEqual(payload.allowed_mentions, { users: ["123"] });
  assert.equal(payload.embeds[0].title, "No internship results found");
  assert.match(payload.embeds[0].description, /scan completed successfully/);
});

test("distinguishes existing matches from new results", () => {
  const payload = createNoResultsPayload(5);
  assert.equal(payload.embeds[0].title, "No new internship results found");
  assert.match(payload.embeds[0].description, /5 matching posting\(s\)/);
});

test("posts a Discord payload", async () => {
  let request;
  const fetchImpl = async (url, options) => {
    request = { url, options };
    return { ok: true };
  };
  const payload = createNoResultsPayload(0);
  await postDiscord("https://discord.example/webhook", payload, fetchImpl);
  assert.equal(request.url, "https://discord.example/webhook");
  assert.equal(request.options.method, "POST");
  assert.deepEqual(JSON.parse(request.options.body), payload);
});
