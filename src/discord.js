function mentionFields(discordUserId) {
  return discordUserId ? {
    content: `<@${discordUserId}>`,
    allowed_mentions: { users: [discordUserId] }
  } : {};
}

export const JOBS_PER_DISCORD_MESSAGE = 10;

export function createJobBatches(jobs, size = JOBS_PER_DISCORD_MESSAGE) {
  const batches = [];
  for (let index = 0; index < jobs.length; index += size) {
    batches.push(jobs.slice(index, index + size));
  }
  return batches;
}

export function createJobDigestPayload(jobs, options = {}) {
  if (jobs.length === 0 || jobs.length > JOBS_PER_DISCORD_MESSAGE) {
    throw new Error(`A Discord digest must contain 1-${JOBS_PER_DISCORD_MESSAGE} jobs.`);
  }
  const { discordUserId, totalJobs = jobs.length, batchNumber = 1, batchCount = 1 } = options;
  const batchLabel = batchCount > 1 ? ` — batch ${batchNumber} of ${batchCount}` : "";
  const summary = `**${totalJobs} new internship result(s) found${batchLabel}.**`;
  const mention = mentionFields(discordUserId);
  return {
    username: "Internship Radar",
    ...mention,
    content: mention.content ? `${mention.content}\n${summary}` : summary,
    embeds: jobs.map((job) => ({
      title: `${job.company} — ${job.title}`.slice(0, 256),
      url: job.url,
      color: 0x5865F2,
      fields: [
        { name: "Location", value: job.location || "Not listed", inline: true },
        { name: "Match score", value: String(job.score), inline: true },
        { name: "Matched skills", value: job.matchedSkills.join(", ") || "None listed" }
      ],
      footer: { text: "Review the listing before applying." },
      timestamp: new Date().toISOString()
    }))
  };
}

export function createNoResultsPayload(matchCount, discordUserId) {
  const hasCurrentMatches = matchCount > 0;
  return {
    username: "Internship Radar",
    ...mentionFields(discordUserId),
    embeds: [{
      title: hasCurrentMatches ? "No new internship results found" : "No internship results found",
      description: hasCurrentMatches
        ? `The scan completed successfully. ${matchCount} matching posting(s) were found, but all were already reported.`
        : "The scan completed successfully, but no current postings matched your filters.",
      color: 0x99AAB5,
      timestamp: new Date().toISOString()
    }]
  };
}

export async function postDiscord(webhookUrl, payload, fetchImpl = fetch) {
  const response = await fetchImpl(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!response.ok) throw new Error(`Discord returned ${response.status} ${response.statusText}`);
}
