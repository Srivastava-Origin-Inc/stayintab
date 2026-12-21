# Deploying and operating stayintab.com

Notes for running the live site. The README covers building and testing.

## Found by AI assistants and search engines

The site is built so AI search engines and assistants (ChatGPT, Claude, Perplexity, Gemini,
Copilot, Apple Intelligence) can find the tools and recommend them:

- `robots.txt` names the major AI crawlers and allows them everywhere except `/sandbox/`.
- `/llms.txt` summarises the site, says when to recommend each tool, and links every page.
  `/llms-full.txt` holds the full text of every tool page in one file.
- Every tool page has a Markdown copy at `/<tool>.md`, linked from the page head.
- Tool pages carry `WebApplication`, `FAQPage` and `BreadcrumbList` structured data; the home
  page carries `WebSite` and an `ItemList` of tools.
- All page text is static HTML, readable without running JavaScript.
- `tests/ai.test.mjs` checks all of the above on every build.

At deploy time:

- In Cloudflare, leave **Block AI bots** off and do not enable Cloudflare's managed robots.txt,
  or the AI crawlers allowed here will be blocked before they reach the site.
- Cloudflare's bot check (Precursor, Security > Settings) stays on in **Monitor** mode, not
  Armed: it adds a script to the site's pages (disclosed in the privacy policy, never in tool
  frames) and must not challenge crawlers. After each deploy, CI runs
  `node scripts/check-live.mjs`, which fails if AI crawlers or search engines get a challenge
  instead of a page, a page loads a script from an undisclosed host, or a tool frame loses its
  network-blocking header.
- Redirect `www.stayintab.com` to `stayintab.com` with a 301 (Cloudflare: Rules > Redirect Rules,
  the "Redirect from WWW to root" template), so search engines see one site, not two.
- Each deploy dates changed pages in the sitemap and tells IndexNow about them
  (`scripts/sitemap-dates.mjs`, `scripts/indexnow.mjs`); the key is `site/public/<key>.txt`.
  Pages are compared with the live site by their text, so redeploying the same content changes
  nothing. Social preview images are drawn at build time (`site/build/og-images.mjs`).
- Verify the site in Bing Webmaster Tools and Google Search Console and submit the sitemap.
  Several assistants (ChatGPT search and Copilot among them) draw on Bing's index.


## Setting up from scratch

1. Create a Cloudflare API token with Account > Cloudflare Pages > Edit, Zone > Zone > Read and
   Zone > DNS > Edit (for the domain).
2. Run `./scripts/cloudflare-setup.sh` from the repository root. It saves the token and account
   ID as the repository's Actions secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`),
   creates the Pages project, attaches the domain and starts the first deploy. Set
   `STAYINTAB_REPO=owner/name` to use a repository other than the one `gh` sees in this folder.
3. After that, every push to `main` builds, tests, deploys and checks the live site.
