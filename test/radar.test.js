import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fetchBoard, isRelevant, mergeTracker, scoreJob } from "../src/radar.js";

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

test("maps listed Ashby jobs", async () => {
  const fetchImpl = async (url) => {
    assert.equal(url, "https://api.ashbyhq.com/posting-api/job-board/acme");
    return {
      ok: true,
      json: async () => ({ jobs: [
        {
          id: "job-1",
          title: "Software Engineer Intern",
          location: "New York",
          secondaryLocations: [{ location: "Remote" }],
          descriptionPlain: "Build with JavaScript",
          jobUrl: "https://jobs.ashbyhq.com/acme/job-1",
          isListed: true
        },
        { id: "job-2", title: "Hidden role", isListed: false }
      ] })
    };
  };
  const jobs = await fetchBoard({ type: "ashby", company: "Acme", board: "acme" }, fetchImpl);
  assert.deepEqual(jobs, [{
    id: "ashby:acme:job-1",
    company: "Acme",
    title: "Software Engineer Intern",
    location: "New York, Remote",
    description: "Build with JavaScript",
    source: "Ashby",
    url: "https://jobs.ashbyhq.com/acme/job-1"
  }]);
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
