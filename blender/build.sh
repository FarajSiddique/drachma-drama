#!/bin/sh
# Sculpt the models in Blender, compress them for the game and validate them. Needs Blender 5.3 on the PATH.
# Usage: sh blender/build.sh [hound spear cast stone craft land]. Three run at a time.
cd "$(dirname "$0")/.."
gltf() { npx --yes @gltf-transform/cli@4.5.1 "$@"; }
one() {
  log=$(blender -b --python-exit-code 1 --python "blender/$1.py" 2>&1) || { echo "$log" | tail -8; exit 1; }
  case $1 in cast) names="bow forge moon" ;; *) names=$1 ;; esac
  for name in $names; do
    out=src/client/scene/models/$name.glb
    gltf meshopt "blender/raw/$name.glb" "$out" --level high >/dev/null || exit 1
    report=$(gltf validate "$out" 2>&1) || { echo "$report"; exit 1; }
    echo "$out: $(($(wc -c <"$out") / 1024)) KB"
  done
}
if [ "$1" = "--one" ]; then one "$2"; exit; fi
[ $# -eq 0 ] && set -- hound spear cast stone craft land
printf '%s\n' "$@" | xargs -P 3 -n 1 sh blender/build.sh --one
