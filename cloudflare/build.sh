#!/bin/bash
# Builds the site into _site, as it goes live. Cloudflare runs this on every push; it runs the same on any computer:
#   cloudflare/build.sh
set -eu
cd "$(dirname "$0")/.."
site="." # The folder that holds the site
rm -rf _site
if [ -f "$site/.nojekyll" ]; then
  mkdir _site
  git -C "$site" ls-files -z | grep -zvE '^(cloudflare|contact-worker|tests|scripts)/|^[A-Z]+\.md$|^\.(gitignore|github/)' | (cd "$site" && xargs -0 cp --parents -t "$OLDPWD/_site")
else
  for ruby in /opt/homebrew/opt/ruby/bin /usr/local/opt/ruby/bin; do [ -d "$ruby" ] && PATH="$ruby:$PATH"; done
  work="${TMPDIR:-/tmp}/site-build"
  mkdir -p "$work"
  # Liquid 4 calls these, which Ruby 3.2 removed
  echo 'class Object; def tainted? = false; def taint = self; def untaint = self; end' > "$work/shim.rb"
  export LANG=C.UTF-8 LC_ALL=C.UTF-8 JEKYLL_ENV="${JEKYLL_ENV:-production}" PAGES_REPO_NWO="wwarby/walker"
  export BUNDLE_GEMFILE="$PWD/cloudflare/Gemfile" BUNDLE_PATH="$work/gems" BUNDLE_FROZEN=true
  bundle check >/dev/null 2>&1 || bundle install --quiet
  RUBYOPT="-r$work/shim.rb" bundle exec jekyll build --quiet --source "$site" --destination _site
  rm -rf _site/cloudflare
fi
cp cloudflare/_headers _site/
LASTMOD_FIRST=2027-01-01 node cloudflare/lastmod.mjs _site
echo "Built _site: $(find _site -type f | wc -l) files"
