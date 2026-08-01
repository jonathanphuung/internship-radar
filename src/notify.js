import fs from "node:fs";
import path from "node:path";
import { createJobPayload, createNoResultsPayload, postDiscord } from "./discord.js";
import { fetchBoard, isRelevant, scoreJob } from "./radar.js";

const args = process.argv.slice(2);
const configArg = args.find((arg) => arg.startsWith("--config="));
const stateArg = args.find((arg) => arg.startsWith("--state="));
const dryRun = args.includes("--dry-run");
const sendCurrent = args.includes("--send-current");
const configPath = path.resolve(configArg?.split("=").slice(1).join("=") || "config.json");
const statePath = path.resolve(stateArg?.split("=").slice(1).join("=") || "data/seen-jobs.json");

if (!fs.existsSync(configPath)) {
  console.error(`Missing ${configPath}.`);
  process.exit(1);
}

const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
const discordUserId = process.env.DISCORD_USER_ID;
if (!dryRun && !webhookUrl) {
  console.error("Missing DISCORD_WEBHOOK_URL. Use --dry-run to test without Discord.");
  process.exit(1);
}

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

const matches = jobs.filter((job) => isRelevant(job, config)).map((job) => ({
  ...job,
  ...scoreJob(job, config)
})).sort((a, b) => b.score - a.score);

const hasState = fs.existsSync(statePath);
const seen = new Set(hasState ? JSON.parse(fs.readFileSync(statePath, "utf8")) : []);
const newJobs = sendCurrent ? matches : matches.filter((job) => !seen.has(job.id));

async function sendDiscord(job) {
  await postDiscord(webhookUrl, createJobPayload(job, discordUserId));
}

if (!hasState) {
  console.log(`Baseline created with ${matches.length} current match(es); no notifications sent.`);
} else if (newJobs.length === 0) {
  if (dryRun) {
    console.log(matches.length === 0 ? "No internship results found." : "No new internship results found.");
  } else {
    await postDiscord(webhookUrl, createNoResultsPayload(matches.length, discordUserId));
    console.log(matches.length === 0
      ? "Notified Discord that no internship results were found."
      : "Notified Discord that no new internship results were found.");
  }
} else if (dryRun) {
  console.log(`Dry run: would notify about ${newJobs.length} new job(s):`);
  for (const job of newJobs) console.log(`- ${job.company} — ${job.title}: ${job.url}`);
} else {
  let sent = 0;
  for (const job of newJobs) {
    try {
      await sendDiscord(job);
      seen.add(job.id);
      sent++;
      console.log(`Notified: ${job.company} — ${job.title}`);
    } catch (error) {
      console.error(`Notification failed for ${job.title}: ${error.message}`);
    }
  }
  console.log(`Sent ${sent} Discord notification(s).`);
}

// All current matches become the baseline on first run. Later, only successfully
// delivered jobs are added so a temporary Discord failure can retry next time.
if (!hasState) for (const job of matches) seen.add(job.id);
fs.mkdirSync(path.dirname(statePath), { recursive: true });
fs.writeFileSync(statePath, JSON.stringify([...seen], null, 2) + "\n", "utf8");
