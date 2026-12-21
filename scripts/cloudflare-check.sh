#!/usr/bin/env bash
# Read-only check of a Cloudflare API token for StayInTab: what it can and cannot reach.
# Changes nothing, saves nothing, prints no secret. Run it from the repo root:
#
#   ./scripts/cloudflare-check.sh                # domain defaults to stayintab.com
#
set -uo pipefail
DOMAIN="${1:-stayintab.com}"
PROJECT="stayintab"
API="https://api.cloudflare.com/client/v4"
command -v node >/dev/null || { echo "Needs node." >&2; exit 1; }

read -rsp "Paste the Cloudflare API token, then press Enter (nothing shows while you paste): " T; echo
T="$(printf '%s' "$T" | tr -d '[:space:]')"
[[ -n "$T" ]] || { echo "No token was pasted." >&2; exit 1; }

get() { curl -sS "$API$1" -H "Authorization: Bearer $T"; }
js() { node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{let r;try{r=JSON.parse(s)}catch{console.log('(not JSON)');return}const v=($1);if(v!==undefined&&v!==null)console.log(v)})"; }
res() { js '(r.success?"OK":"REFUSED: "+(r.errors||[]).map(e=>e.code+" "+e.message).join("; "))'; }

echo
r=$(get /user/tokens/verify)
echo "Token:            $(res <<<"$r")  id $(js 'r.result&&r.result.id' <<<"$r")  status $(js 'r.result&&r.result.status' <<<"$r")"
echo "                  (match this id with the token's edit link: dash.cloudflare.com/profile/api-tokens)"

r=$(get "/zones?name=$DOMAIN")
echo "Zone $DOMAIN: $(res <<<"$r")  $(js 'r.result&&r.result[0]?"found":"not visible"' <<<"$r")"
ACC=$(js 'r.result&&r.result[0]&&r.result[0].account&&r.result[0].account.id' <<<"$r")
ACCNAME=$(js 'r.result&&r.result[0]&&r.result[0].account&&r.result[0].account.name' <<<"$r")
echo "Owning account:   ${ACCNAME:-?} (${ACC:0:8}…)"

r=$(get "/accounts?per_page=50")
echo "Accounts listed:  $(res <<<"$r")  $(js '(r.result||[]).map(a=>a.name+" ("+a.id.slice(0,8)+"…)").join(", ")||"none"' <<<"$r")"

r=$(get "/memberships")
echo "Your role there:  $(js '(r.result||[]).map(m=>m.account.name+": "+((m.roles||[]).join(", ")||"?")+" ["+m.status+"]").join("; ")||"(token cannot read memberships: fine)"' <<<"$r")"

if [[ -n "$ACC" ]]; then
  r=$(get "/accounts/$ACC/pages/projects")
  echo "Pages projects:   $(res <<<"$r")  $(js '(r.result||[]).map(p=>p.name).join(", ")' <<<"$r")"
  r=$(get "/accounts/$ACC/pages/projects/$PROJECT")
  echo "Project $PROJECT: $(res <<<"$r")"
fi
ZONE=$(get "/zones?name=$DOMAIN" | js 'r.result&&r.result[0]&&r.result[0].id')
if [[ -n "$ZONE" ]]; then
  r=$(get "/zones/$ZONE/dns_records?per_page=1")
  echo "DNS records:      $(res <<<"$r")"
fi
echo
echo "Deploying needs: Token OK, Zone found, and Pages projects / Project $PROJECT OK."
