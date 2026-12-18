#!/bin/sh
# Serve the app on http://localhost:8309 so it can be installed as an app (PWA).
# Keep the same port every time: the installed app belongs to this exact address.
# (Each project gets its own port, so two installed apps never share an address.)
cd "$(dirname "$(readlink -f "$0")")" || exit 1  # works when started through a link too
node tools/build-site.mjs >/dev/null || exit 1     # the web app is built into site/
cd site || exit 1
echo "lpx64: open http://localhost:8309 in Chrome (Ctrl+C to stop)"
exec python3 -m http.server 8309 --bind 127.0.0.1
