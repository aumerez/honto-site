# Search engines

How honto.ai is registered with Google and Bing, how changes are announced, and where the credentials live.

## IndexNow

IndexNow tells Bing and the other participating search engines that a page changed. Google does not take part.

- **Key:** `public/a83241dd419091d265e05c2d6f3c7f33.txt`. It is public by design: search engines read it at `https://honto.ai/a83241dd419091d265e05c2d6f3c7f33.txt` to confirm that a notice comes from this site. Replacing it means a new file and the same value in `scripts/indexnow.mjs`.
- **When:** `.github/workflows/indexnow.yml` runs when Vercel reports a successful **Production** deployment of a revision on `main`. Previews, failed deployments and revisions not on `main` send nothing.
- **What:** the workflow builds the deployed revision and the previous production revision, reads each one's sitemap, and compares every page's title, description, canonical, robots tag, social-card tags, structured data, visible text, link targets and image descriptions. It sends the pages that were added, changed or removed. A deployment that changes none of them sends nothing. If no earlier successful production deployment can be found, nothing is sent either.
- **Never sent:** anything outside the sitemap, so no preview, `/admin`, `/api/` or `/book?lang=…` address.
- **Failures:** a refused or failed notice marks the workflow run as failed and is shown in its summary. It does not touch the deployment. Nothing is retried; re-run the failed run to send it again.
- **Once per deployment of a revision:** when a run of this workflow already finished successfully for the revision that is live, it is not announced again. Redeploying it in Vercel, a repeated deployment event and re-running a successful run all send nothing. A failed run can be re-run. The next revision is compared and announced as usual, and so is a return to an older revision.
- **By hand:** Actions → IndexNow → Run workflow. `dry-run` prints what would be sent, `changed` sends the difference between the latest production deployment and the one before, unless that revision was already announced, `all` sends every sitemap page of the latest production deployment.

## Google Search Console and Bing Webmaster Tools

`scripts/search.mjs` uses the official APIs: Google's Site Verification and Search Console APIs, and the Bing Webmaster API. It does not use Google's Indexing API, which is not meant for ordinary pages.

```sh
node scripts/search.mjs submit   # submit https://honto.ai/sitemap.xml to both
node scripts/search.mjs status   # sitemap state, indexing of each page, clicks and impressions
```

### Credentials

Kept in `~/.honto-site/search` on the maintainer's machine, readable only by that account. Never in the repository, in Vercel or in CI.

| File | What it is | Rights | Renew or revoke |
|---|---|---|---|
| `google.json` | Key of a Google service account used only for this website | Owner of the Search Console property; each command asks for the narrowest scope it needs | Google Cloud console → IAM → Service accounts → Keys. Removing the account in Search Console → Settings → Users ends its access |
| `bing.json` | API key of the Bing Webmaster account | Everything that account can do in Bing Webmaster Tools, for every site in it | Bing Webmaster Tools → Settings → API access |
| `property` | Name of the Search Console property | Not a secret | — |

### First-time setup

1. Create a service account with no role in a Google Cloud project that has the Search Console API and the Site Verification API enabled, and download a JSON key. `node scripts/search.mjs store-google <file>`, then delete the download.
2. `node scripts/search.mjs google-token` prints a TXT value. Add it as a TXT record on `honto.ai` (name `@`) beside the existing ones, then `node scripts/search.mjs google-verify`. To verify with a file on the website instead of DNS, use `google-token file` and `google-verify file`; that covers `https://honto.ai/` only.
3. In Bing Webmaster Tools, import the site from Search Console, create an API key, and pipe it to `node scripts/search.mjs store-bing`.
4. `node scripts/search.mjs submit`, then `status`.
