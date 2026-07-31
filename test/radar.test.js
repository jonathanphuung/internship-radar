import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { isRelevant, mergeTracker, scoreJob } from "../src/radar.js";

const config = {
  keywords: ["software engineer", "backend"],
  internshipWords: ["intern", "co-op"],
  preferredLocations: ["remote"],
  skills: ["python", "sql"],
  excludeWords: ["senior"]
};

test("scores a matching remote internship", () => {
  const job = { title: "Software Engineer Intern", location: "Remote", description: "Python and SQL" };
  assert.equal(isRelevant(job, config), true);
  assert.deepEqual(scoreJob(job, config), { score: 96, matchedSkills: ["python", "sql"] });
});

test("rejects senior roles", () => {
  const job = { title: "Senior Software Engineer Intern", location: "Remote", description: "Python" };
  assert.equal(isRelevant(job, config), false);
});

test("does not mistake internal for intern", () => {
  const job = { title: "Internal Communications Specialist", location: "San Francisco", description: "Engineering organization" };
  assert.equal(isRelevant(job, config), false);
});

test("preserves manually edited tracker fields", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "radar-"));
  const file = path.join(dir, "applications.csv");
  const job = { id: "1", company: "Acme", title: "SWE Intern", location: "Remote", score: 90, matchedSkills: ["sql"], source: "Lever", url: "https://example.com" };
  mergeTracker([job], file, "2026-01-01");
  fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(",new,,2026", ",applied,Referral sent,2026"));
  const rows = mergeTracker([job], file, "2026-01-02");
  assert.equal(rows[0].status, "applied");
  assert.equal(rows[0].notes, "Referral sent");
  assert.equal(rows[0].first_seen, "2026-01-01");
  assert.equal(rows[0].last_seen, "2026-01-02");
});
