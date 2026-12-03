# Offer check

Is a startup offer any good?
A free, single-page tool for weighing a W-2 hourly or salaried developer offer in Los Angeles.

Live at <https://offer-check.pages.dev>.

- **Your offer:** California take-home calculator (employee, agency contract, 1099), overtime rules, saved-offer comparison, market rate by company stage.
- **Market pay:** startup pay by tier, industry and tech stack for each city, what LA job postings pay by employer type, six salary sites, pay over time adjusted for LA inflation, and how LA compares with other cities after tax and cost of living.
- **Startups:** early-stage LA startups with pay listed, and startup vs. established perks.
- **Contracts and recruiters:** what a contract or agency job must pay to match a W-2 offer.
- **All LA postings:** every posting behind the numbers, each linked to the original.
- **Method and sources:** how the math works, with every source linked.

## How it is built

Plain HTML, CSS and JavaScript in `index.html`, with no build step.
The market figures live in `data/` and the page loads them with `fetch`.

- `data/index.json` lists the roles, the cities and which role and city pairs have a data file.
- `data/<role>-<city>.json` holds the figures for one role in one city, for example `data/full-stack-los-angeles.json`.
- Every figure is an object with `value`, `source` (a URL) and `collected` (a date, or a date window where the day was not recorded).

The role and city pickers on the Market pay page are built from `data/index.json`.
To add a city or a role, add its data file and list it under `datasets` in `data/index.json`.
The industry and tech stack filters appear wherever a data file has those lists.

## Run it locally

Browsers block `fetch` on pages opened straight from disk, so serve the folder:

```sh
npx serve .
```

## Checks

```sh
npm install
npx playwright install chromium
npm run check
```

This loads every page at 1280px and 390px wide and fails on horizontal scroll, a link that wraps across lines, a console error or a failed request.
On the Market pay page it repeats the checks for every city in the picker.

## Deploy

The site is a Cloudflare Pages project named `offer-check`: static, no build command, output directory `/` (the repo root).

Every push to `main` runs the checks on GitHub Actions and, if they pass, deploys the site (`.github/workflows/deploy.yml`).
Pull requests run the checks only.
The workflow needs two repository secrets: `CLOUDFLARE_API_TOKEN` (a token that can edit Cloudflare Pages) and `CLOUDFLARE_ACCOUNT_ID`.

To deploy by hand:

```sh
npx wrangler pages deploy
```

## Data

Data was collected in November and December 2026 and goes stale; each figure links to its source.
Not financial, tax or legal advice.
