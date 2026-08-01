function mentionFields(discordUserId) {
  return discordUserId ? {
    content: `<@${discordUserId}>`,
    allowed_mentions: { users: [discordUserId] }
  } : {};
}

export function createJobPayload(job, discordUserId) {
  return {
    username: "Internship Radar",
    ...mentionFields(discordUserId),
    embeds: [{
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
    }]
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
