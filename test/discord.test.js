import test from "node:test";
import assert from "node:assert/strict";
import {
  createJobBatches, createJobDigestPayload, createNoResultsPayload, postDiscord
} from "../src/discord.js";

function createJob(id) {
  return {
    id: String(id),
    company: "Acme",
    title: `Software Engineer Intern ${id}`,
    location: "Remote",
    score: 90,
    matchedSkills: ["JavaScript"],
    url: `https://example.com/jobs/${id}`
  };
}

test("batches jobs into groups of ten", () => {
  const batches = createJobBatches(Array.from({ length: 21 }, (_, index) => createJob(index + 1)));
  assert.deepEqual(batches.map((batch) => batch.length), [10, 10, 1]);
});

test("builds a ranked job digest with one mention", () => {
  const payload = createJobDigestPayload([createJob(1), createJob(2)], {
    discordUserId: "123",
    totalJobs: 12,
    batchNumber: 1,
    batchCount: 2
  });
  assert.equal(payload.content, "<@123>\n**12 new internship result(s) found — batch 1 of 2.**");
  assert.deepEqual(payload.allowed_mentions, { users: ["123"] });
  assert.equal(payload.embeds.length, 2);
  assert.equal(payload.embeds[0].title, "Acme — Software Engineer Intern 1");
});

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
