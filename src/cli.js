import fs from "node:fs";
import path from "node:path";
import { fetchBoard, isRelevant, mergeTracker, scoreJob } from "./radar.js";

const args = process.argv.slice(2);
const configArg = args.find((arg) => arg.startsWith("--config="));
const outputArg = args.find((arg) => arg.startsWith("--output="));
const configPath = path.resolve(configArg?.split("=").slice(1).join("=") || "config.json");
const outputPath = path.resolve(outputArg?.split("=").slice(1).join("=") || "data/applications.csv");

if (!fs.existsSync(configPath)) {
  console.error(`Missing ${configPath}. Copy config.example.json to config.json and customize it.`);
  process.exit(1);
}

const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
const jobs = [];
for (const board of config.boards || []) {
  try {
    const fetched = await fetchBoard(board);
    jobs.push(...fetched);
    console.log(`Fetched ${fetched.length} jobs from ${board.company}.`);
  } catch (error) {
    console.error(`Skipped ${board.company}: ${error.message}`);
  }
}

const ranked = jobs.filter((job) => isRelevant(job, config)).map((job) => ({
  ...job,
  ...scoreJob(job, config)
}));
const rows = mergeTracker(ranked, outputPath);

console.log(`\nSaved ${ranked.length} matching jobs (${rows.length} total tracked) to ${outputPath}`);
if (ranked.length === 0) {
  console.log("No current postings matched all filters. This is not a crash.");
  console.log("Try adding more company boards or broadening keywords in config.json.");
}
console.log("\nTop matches:");
for (const job of ranked.sort((a, b) => b.score - a.score).slice(0, 10)) {
  console.log(`${String(job.score).padStart(3)}  ${job.company} — ${job.title} — ${job.location}`);
  console.log(`     ${job.url}`);
}
