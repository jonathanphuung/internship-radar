import fs from "node:fs";
import path from "node:path";

const CSV_COLUMNS = [
  "id", "company", "title", "location", "score", "matched_skills",
  "source", "url", "status", "notes", "first_seen", "last_seen"
];

function cleanText(value = "") {
  return String(value).replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
}

function includesAny(text, words = []) {
  const haystack = text.toLowerCase();
  return words.some((word) => haystack.includes(String(word).toLowerCase()));
}

function includesAnyTerm(text, words = []) {
  return words.some((word) => {
    const escaped = String(word).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(text);
  });
}

export function scoreJob(job, config) {
  const title = job.title.toLowerCase();
  const location = job.location.toLowerCase();
  const body = `${title} ${location} ${job.description}`.toLowerCase();
  let score = 0;

  if (includesAnyTerm(title, config.internshipWords)) score += 50;
  if (includesAny(title, config.keywords)) score += 25;
  if (includesAny(location, config.preferredLocations)) score += 15;
  if (includesAny(`${location} ${job.description}`, config.preferredWorkplaceTerms)) score += 10;
  if (includesAny(title, config.excludeWords)) score -= 100;

  const matchedSkills = (config.skills || []).filter((skill) =>
    body.includes(String(skill).toLowerCase())
  );
  score += Math.min(matchedSkills.length * 3, 15);
  return { score, matchedSkills };
}

export function isRelevant(job, config) {
  const title = job.title.toLowerCase();
  return includesAnyTerm(title, config.internshipWords) &&
    includesAny(title, config.keywords) &&
    !includesAny(title, config.excludeWords);
}

async function requestJson(url, fetchImpl) {
  const response = await fetchImpl(url, {
    headers: { "Accept": "application/json", "User-Agent": "internship-radar/1.0" }
  });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  return response.json();
}

export async function fetchBoard(board, fetchImpl = fetch) {
  if (board.type === "greenhouse") {
    const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board.token)}/jobs?content=true`;
    const data = await requestJson(url, fetchImpl);
    return (data.jobs || []).map((job) => ({
      id: `greenhouse:${board.token}:${job.id}`,
      company: board.company,
      title: cleanText(job.title),
      location: cleanText(job.location?.name),
      description: cleanText(job.content),
      source: "Greenhouse",
      url: job.absolute_url
    }));
  }

  if (board.type === "lever") {
    const host = board.eu ? "api.eu.lever.co" : "api.lever.co";
    const url = `https://${host}/v0/postings/${encodeURIComponent(board.site)}?mode=json`;
    const data = await requestJson(url, fetchImpl);
    return data.map((job) => ({
      id: `lever:${board.site}:${job.id}`,
      company: board.company,
      title: cleanText(job.text),
      location: cleanText(job.categories?.allLocations?.join(", ") || job.categories?.location),
      description: cleanText(job.descriptionPlain || job.description),
      source: "Lever",
      url: job.hostedUrl
    }));
  }

  if (board.type === "ashby") {
    const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board.board)}`;
    const data = await requestJson(url, fetchImpl);
    return (data.jobs || []).filter((job) => job.isListed !== false).map((job) => ({
      id: `ashby:${board.board}:${job.id}`,
      company: board.company,
      title: cleanText(job.title),
      location: cleanText([
        job.location,
        ...(job.secondaryLocations || []).map((secondary) => secondary.location)
      ].filter(Boolean).join(", ")),
      description: cleanText(job.descriptionPlain || job.descriptionHtml),
      source: "Ashby",
      url: job.jobUrl || job.applyUrl
    }));
  }

  throw new Error(`Unsupported board type: ${board.type}`);
}

function escapeCsv(value) {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted && char === '"' && text[i + 1] === '"') { field += '"'; i++; }
    else if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) { row.push(field); field = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some(Boolean)) rows.push(row);
      row = [];
    } else field += char;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  if (rows.length < 2) return [];
  const headers = rows[0];
  return rows.slice(1).map((values) => Object.fromEntries(headers.map((h, i) => [h, values[i] || ""])));
}

export function mergeTracker(jobs, trackerPath, today = new Date().toISOString().slice(0, 10)) {
  const previous = fs.existsSync(trackerPath) ? parseCsv(fs.readFileSync(trackerPath, "utf8")) : [];
  const byId = new Map(previous.map((row) => [row.id, row]));

  for (const job of jobs) {
    const old = byId.get(job.id) || {};
    byId.set(job.id, {
      ...job,
      matched_skills: job.matchedSkills.join("; "),
      status: old.status || "new",
      notes: old.notes || "",
      first_seen: old.first_seen || today,
      last_seen: today
    });
  }

  const rows = [...byId.values()].sort((a, b) => Number(b.score) - Number(a.score));
  const csv = [CSV_COLUMNS.join(","), ...rows.map((row) => CSV_COLUMNS.map((key) => escapeCsv(row[key])).join(","))].join("\r\n") + "\r\n";
  fs.mkdirSync(path.dirname(trackerPath), { recursive: true });
  fs.writeFileSync(trackerPath, csv, "utf8");
  return rows;
}
