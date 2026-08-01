import { createNoResultsPayload, postDiscord } from "./discord.js";

const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
const discordUserId = process.env.DISCORD_USER_ID;
const noResults = process.argv.includes("--no-results");

if (!webhookUrl) {
  console.error("Missing DISCORD_WEBHOOK_URL.");
  process.exit(1);
}

const payload = noResults ? createNoResultsPayload(0, discordUserId) : {
  username: "Internship Radar",
  ...(discordUserId ? {
    content: `<@${discordUserId}>`,
    allowed_mentions: { users: [discordUserId] }
  } : {}),
  embeds: [{
    title: "Internship Radar test successful",
    description: "Your Discord webhook and GitHub Actions connection are working.",
    color: 0x57F287,
    footer: { text: "This test does not change job notification history." },
    timestamp: new Date().toISOString()
  }]
};

try {
  await postDiscord(webhookUrl, payload);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

console.log(noResults
  ? "Discord no-results test notification sent successfully."
  : "Discord test notification sent successfully.");
