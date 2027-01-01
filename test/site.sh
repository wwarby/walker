#!/usr/bin/env bash
# Every test of the website (walker.unreasonablypopular.com), on this computer or in a cloud container:
#   test/site.sh                     builds the site, then all of it (a few minutes)
#   test/site.sh unit                no browsers: strings, links, HTML, the contact Worker (seconds)
#   test/site.sh browser [options]   the browser tests; options go to Playwright, e.g. --project=iphone -g "menu"
#   test/site.sh live                the live site itself, as a new visitor finds it
# What each part covers: test/site/README.md
set -euo pipefail
cd "$(dirname "$0")/.."

what="${1:-all}"
[ $# -gt 0 ] && shift
case "$what" in all|unit|browser|live) ;; *) sed -n '2,7p' "$0"; exit 2 ;; esac

for ruby in /opt/homebrew/opt/ruby/bin /usr/local/opt/ruby/bin; do [ -d "$ruby" ] && PATH="$ruby:$PATH"; done
[ -d test/site/node_modules ] || (cd test/site && npm ci --no-fund --no-audit --silent)

if [ "$what" != live ]; then
  # The Jekyll that GitHub Pages runs, and the gems newer Rubies no longer bring with them
  jekyll _3.10.0_ -v >/dev/null 2>&1 || gem install --silent --no-document jekyll:3.10.0 kramdown-parser-gfm webrick csv base64 bigdecimal logger ostruct
  export PATH="$(ruby -e 'print Gem.bindir'):$PATH" LANG=C.UTF-8 JEKYLL_ENV=production
  jekyll _3.10.0_ build --quiet -d _site
fi

if [ "$what" != unit ]; then
  # Cloud containers come with one older Chromium: keep this suite's own browsers beside it
  if [ "${PLAYWRIGHT_BROWSERS_PATH:-}" = /opt/pw-browsers ]; then export PLAYWRIGHT_BROWSERS_PATH="$HOME/pw-browsers"; fi
  deps=""
  [ "$(uname)" = Linux ] && [ "$(id -u)" = 0 ] && deps="--with-deps"
  log="$(mktemp)"
  # shellcheck disable=SC2086
  if [ ! -f test/site/node_modules/.browsers-ready ] || [ ! -d "${PLAYWRIGHT_BROWSERS_PATH:-$HOME}" ]; then
    (cd test/site && npx playwright install $deps chromium firefox webkit) >"$log" 2>&1 || { tail -20 "$log"; exit 1; }
    touch test/site/node_modules/.browsers-ready
  fi
  rm -f "$log"
fi

case "$what" in all|unit) (cd test/site && npm run --silent unit -- --test-reporter=dot) ;; esac
case "$what" in all|browser) (cd test/site && npm run --silent browser -- "$@") ;; esac
if [ "$what" = live ]; then (cd test/site && npm run --silent live -- "$@"); fi
