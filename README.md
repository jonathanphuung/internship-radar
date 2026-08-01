# Internship Radar

A dependency-free Node.js tool that collects public job postings from company Greenhouse, Lever, and Ashby boards, finds software-engineering internships, ranks them for you, and keeps a CSV application tracker.

It intentionally does **not** log into LinkedIn, scrape personal data, or auto-submit applications. Those approaches are brittle and can create account and consent problems. Use LinkedIn alerts to discover companies, then add each company's public careers-board identifier here.

## Quick start

1. Copy the example configuration:

   ```powershell
   Copy-Item config.example.json config.json
   ```

2. Edit `config.json` with your skills, locations, and target companies.
3. Run:

   ```powershell
   node src/cli.js
   ```

4. Open `data/applications.csv` in Excel. You can safely edit the `status` and `notes` columns; future runs preserve them.

Optional paths:

```powershell
node src/cli.js --config=my-config.json --output=data/my-search.csv
```

Run tests with `node --test`.

## Finding board identifiers

- Greenhouse career URLs often look like `https://boards.greenhouse.io/COMPANY`; use `COMPANY` as `token`.
- Lever career URLs often look like `https://jobs.lever.co/COMPANY`; use `COMPANY` as `site`.
- For an EU Lever board, add `"eu": true`.
- Ashby career URLs often look like `https://jobs.ashbyhq.com/COMPANY`; use `COMPANY` as `board`.

Add as many board objects as you want. Invalid or unavailable boards are reported and skipped without stopping the rest of the search.

The included boards are real starting examples, but openings change constantly. A result of `0 matching jobs` means none of the configured companies currently has a title matching both an internship word and a software keyword; it does not mean the script crashed.

`preferredLocations` and `preferredWorkplaceTerms` affect ranking rather than hiding other roles. This keeps a strong opportunity visible even when it is outside your preferred area or its workplace policy is not clearly stated.

## Suggested workflow with LinkedIn

Create a LinkedIn job alert for `software engineer intern`, filtered by your locations and experience level. When a promising company appears, apply on the employer's own site and add its Greenhouse/Lever identifier to this tool. Track these stages in the CSV: `new`, `saved`, `applied`, `interview`, `offer`, or `rejected`.

## Scope and privacy

The tool reads only public job-board endpoints and stores results locally. It never stores your LinkedIn password, sends applications, or contacts recruiters. Review every listing and application yourself.

## Discord notifications

Create a private Discord channel, open **Edit Channel → Integrations → Webhooks**, create a webhook, and copy its URL. Treat that URL like a password.

Save it for your Windows account (open a new PowerShell afterward):

```powershell
[Environment]::SetEnvironmentVariable("DISCORD_WEBHOOK_URL", "PASTE_WEBHOOK_URL_HERE", "User")
```

Create the initial baseline without sending messages:

```powershell
node src/notify.js --dry-run
```

On later runs, omit `--dry-run` to send newly discovered matches in ranked batches of up to 10 embeds per Discord message:

```powershell
node src/notify.js
```

Each batch mentions the configured Discord user once. When a scan finds no new matches, it sends a status message confirming that the scan completed and no new internship results were found.

To send all current matches once—for example, to verify a newly configured webhook—run:

```powershell
node src/notify.js --send-current
```

Normal scheduled runs still notify only for jobs that have not been seen before.

To run the check automatically every 30 minutes, install the included Windows scheduled task after setting the webhook:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/install-scheduled-task.ps1 -Minutes 30
```

The webhook is read only from the environment and is never saved in this project. The scheduled task runs while the computer is available; it is not a cloud service and will not run while the computer is fully powered off.

## Run daily without leaving your computer on

The included GitHub Actions workflow runs every day at **9:07 AM America/Los_Angeles**, including daylight-saving adjustments. It can also be started manually from the repository's Actions tab.

1. Push this project to a private GitHub repository.
2. Open **Settings → Secrets and variables → Actions** in that repository.
3. Create a repository secret named `DISCORD_WEBHOOK_URL` containing your Discord webhook URL.
4. Open **Actions → Daily Internship Radar → Run workflow** for the first test.

The workflow commits only `.github/internship-seen.json` so temporary GitHub runners remember which jobs were already sent. Never put the webhook URL in `config.json` or a workflow file.

To mention one Discord user in alerts, add their numeric user ID as an Actions secret named `DISCORD_USER_ID`. Mentions are restricted to that exact user; role and `@everyone` mentions are not allowed.

### Send a test message anytime

Open **Actions → Test Discord Notification → Run workflow → Run workflow**. This sends one green test message immediately and does not scan jobs or change notification history.

Enable **Send a no-results test message** when running the workflow to verify the empty-results notification.
Enable **Send a two-job digest test message** to preview batched job alerts without changing notification history.
