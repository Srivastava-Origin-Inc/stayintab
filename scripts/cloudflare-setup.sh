#!/usr/bin/env bash
# One-time Cloudflare setup for StayInTab. Run it on your own computer from the repo root:
#
#   ./scripts/cloudflare-setup.sh                # domain defaults to stayintab.com
#   ./scripts/cloudflare-setup.sh example.com
#
# It needs `gh` (signed in to GitHub), `curl` and `node`, plus a Cloudflare API token with:
#   Account > Cloudflare Pages > Edit
#   Zone > Zone > Read      (for your domain)
#   Zone > DNS > Edit       (for your domain)
#
# What it does, each step safe to repeat:
#   1. checks the token, finds the domain's zone and the account that owns it,
#   2. creates the Cloudflare Pages project "stayintab" if it does not exist,
#   3. saves the token and account ID as GitHub Actions secrets on the repository (only once
#      steps 1 and 2 show the token can reach the account, the zone and the project),
#   4. attaches the domain and www.<domain> to the project and adds their DNS records,
#   5. reminds you of the bot settings that keep AI assistants and search engines able to read
#      the site (the bot check may watch, not challenge),
#   6. starts the GitHub workflow, which builds, tests and deploys the site.
set -euo pipefail

# The GitHub repository the secrets go to: STAYINTAB_REPO, or the one this folder belongs to.
REPO="${STAYINTAB_REPO:-$(gh repo view --json nameWithOwner -q .nameWithOwner 2>/dev/null || true)}"
PROJECT="stayintab"
DOMAIN="${1:-stayintab.com}"
API="https://api.cloudflare.com/client/v4"

for cmd in gh curl node; do
  command -v "$cmd" >/dev/null || { echo "Missing $cmd. Install it and run again." >&2; exit 1; }
done
gh auth status >/dev/null 2>&1 || { echo "Sign in to GitHub first: gh auth login" >&2; exit 1; }
[ -n "$REPO" ] || { echo "Could not tell which GitHub repository to use. Set STAYINTAB_REPO=owner/name." >&2; exit 1; }

if [[ -z "${CLOUDFLARE_API_TOKEN:-}" ]]; then
  read -rsp "Paste the Cloudflare API token, then press Enter (nothing shows while you paste): " CLOUDFLARE_API_TOKEN; echo
fi
CLOUDFLARE_API_TOKEN="$(printf '%s' "$CLOUDFLARE_API_TOKEN" | tr -d '[:space:]')"
[[ -n "$CLOUDFLARE_API_TOKEN" ]] || { echo "No token was pasted. Run the script again and paste the token at the prompt." >&2; exit 1; }

# cf METHOD PATH [JSON]: prints the response body; exits with Cloudflare's error on failure.
cf() {
  local method="$1" path="$2" data="${3:-}" body
  body=$(curl -sS -X "$method" "$API$path" \
    -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "Content-Type: application/json" \
    ${data:+--data "$data"})
  printf '%s' "$body"
}
# js EXPR: evaluate EXPR with `r` = the JSON read from stdin.
js() { node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const r=JSON.parse(s);const v=($1);if(v!==undefined&&v!==null)console.log(v)})"; }
ok() { js 'r.success'; }
errors() { js '(r.errors||[]).map(e=>e.code+": "+e.message).join("; ") || "no details"'; }

echo "1. Checking the token"
r=$(cf GET /user/tokens/verify)
[[ $(ok <<<"$r") == true ]] || { echo "Token rejected: $(errors <<<"$r")" >&2; exit 1; }

# The zone tells us which account owns the domain (Zone Read is enough for that).
r=$(cf GET "/zones?name=$DOMAIN")
ZONE_ID=$(js 'r.result && r.result[0] && r.result[0].id' <<<"$r")
[[ -n "$ZONE_ID" ]] || { echo "Zone $DOMAIN not found. Does the token have Zone > Zone > Read for it? $(errors <<<"$r")" >&2; exit 1; }
ACCOUNT_ID=$(js 'r.result[0].account && r.result[0].account.id' <<<"$r")
ACCOUNT_NAME=$(js 'r.result[0].account && r.result[0].account.name' <<<"$r")
[[ -n "$ACCOUNT_ID" ]] || { echo "Could not tell which Cloudflare account owns $DOMAIN." >&2; exit 1; }
echo "   zone $DOMAIN, in account $ACCOUNT_NAME (${ACCOUNT_ID:0:8}…)"

echo "2. Pages project $PROJECT"
r=$(cf GET "/accounts/$ACCOUNT_ID/pages/projects/$PROJECT")
if [[ $(js '(r.errors||[]).some(e=>e.code===10000)' <<<"$r") == true ]]; then
  echo "The token cannot use Cloudflare Pages in account $ACCOUNT_NAME (${ACCOUNT_ID:0:8}…): $(errors <<<"$r")" >&2
  echo "Fix: Cloudflare > My Profile > API Tokens > edit this token >" >&2
  echo "  add the permission  Account > Cloudflare Pages > Edit, and under Account Resources" >&2
  echo "  include the account $ACCOUNT_NAME (or All accounts). Save, then run this script again." >&2
  echo "(Editing a token keeps its value.) Nothing was saved to GitHub." >&2
  exit 1
fi
if [[ $(ok <<<"$r") == true ]]; then
  echo "   already exists"
else
  r=$(cf POST "/accounts/$ACCOUNT_ID/pages/projects" "{\"name\":\"$PROJECT\",\"production_branch\":\"main\"}")
  [[ $(ok <<<"$r") == true ]] || { echo "Could not create the project: $(errors <<<"$r"). Does the token have Account > Cloudflare Pages > Edit? Nothing was saved to GitHub." >&2; exit 1; }
  echo "   created"
fi

# Saved only now, once the token is known to reach the account, the zone and the project.
echo "3. Saving GitHub Actions secrets on $REPO"
printf '%s' "$CLOUDFLARE_API_TOKEN" | gh secret set CLOUDFLARE_API_TOKEN --repo "$REPO"
printf '%s' "$ACCOUNT_ID" | gh secret set CLOUDFLARE_ACCOUNT_ID --repo "$REPO"
SUBDOMAIN=$(cf GET "/accounts/$ACCOUNT_ID/pages/projects/$PROJECT" | js 'r.result.subdomain')
echo "   default address https://$SUBDOMAIN"

echo "4. Domains"
DNS_FAILED=0
for host in "$DOMAIN" "www.$DOMAIN"; do
  r=$(cf POST "/accounts/$ACCOUNT_ID/pages/projects/$PROJECT/domains" "{\"name\":\"$host\"}")
  if [[ $(ok <<<"$r") == true ]]; then echo "   $host attached to the project"
  elif [[ $(js '(r.errors||[]).some(e=>e.code===8000018)' <<<"$r") == true ]]; then echo "   $host already attached to the project"
  else echo "   $host: $(errors <<<"$r")"; fi

  existing=$(cf GET "/zones/$ZONE_ID/dns_records?name=$host")
  if [[ $(ok <<<"$existing") != true ]]; then
    echo "   $host DNS: Cloudflare refused to list the records: $(errors <<<"$existing")"
    echo "     Check the token has Zone > DNS > Edit for $DOMAIN (My Profile > API Tokens > Edit),"
    echo "     then run this script again."
    DNS_FAILED=1
    continue
  fi
  # Only address records decide where the name points; MX, TXT and others (email, verification)
  # belong beside them and are never touched.
  addr=$(js '(r.result||[]).filter(x=>["A","AAAA","CNAME"].includes(x.type)).map(x=>x.type+" "+x.content).join(", ")' <<<"$existing")
  if [[ -z "$addr" ]]; then
    r=$(cf POST "/zones/$ZONE_ID/dns_records" "{\"type\":\"CNAME\",\"name\":\"$host\",\"content\":\"$SUBDOMAIN\",\"proxied\":true,\"comment\":\"StayInTab on Cloudflare Pages\"}")
    [[ $(ok <<<"$r") == true ]] && echo "   $host DNS: CNAME to $SUBDOMAIN added" || echo "   $host DNS failed: $(errors <<<"$r")"
  elif [[ "$addr" == "CNAME $SUBDOMAIN" ]]; then
    echo "   $host DNS: points to $SUBDOMAIN"
  elif [[ "$addr" == "AAAA 100::" ]]; then
    echo "   $host DNS: AAAA 100:: (the usual placeholder for a redirect rule, such as www to the bare domain): fine"
  else
    echo "   $host DNS: left alone; it points elsewhere: $addr"
    echo "     If the site should be served at $host, change that record to CNAME $SUBDOMAIN (proxied)."
  fi
done

if [[ "$DNS_FAILED" == 1 ]]; then
  echo "   The domain is not pointing at the site yet; the deploy still runs and the"
  echo "   site will be on the default address meanwhile."
fi

echo "5. Cloudflare bot check"
# The site keeps Cloudflare's bot check (disclosed in the privacy policy), but it must not stand
# between crawlers and the pages: the site wants to be found by AI assistants and search engines.
# scripts/check-live.mjs fails if they get a challenge instead of a page.
echo "   In the dashboard, keep: Precursor (Security > Settings) on Monitor, not Armed;"
echo "   Block AI bots and AI Labyrinth off; no managed robots.txt (Security > Bots)."

echo "6. Starting the build and deploy"
gh workflow run ci.yml --repo "$REPO" --ref main
sleep 5
echo
echo "Done. Follow the run with:  gh run watch --repo $REPO"
echo "Afterwards, check what Cloudflare serves:  node scripts/check-live.mjs"
echo "The site appears at https://$SUBDOMAIN when the run finishes, and at https://$DOMAIN"
echo "once Cloudflare has issued the certificate, usually within a few minutes."
