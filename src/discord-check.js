const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
const discordUserId = process.env.DISCORD_USER_ID;

if (!webhookUrl) {
  console.error("Missing DISCORD_WEBHOOK_URL.");
  process.exit(1);
}

const payload = {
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

const response = await fetch(webhookUrl, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(payload)
});

if (!response.ok) {
  console.error(`Discord returned ${response.status} ${response.statusText}`);
  process.exit(1);
}

console.log("Discord test notification sent successfully.");
