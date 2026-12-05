#!/bin/zsh
# Static gate for each refactor step. usage: verify.sh  (run from anywhere)
set -e
ROOT=/Users/rheavictor/Code/apps/genesis-rpg
HERE=${0:A:h}
FILES=($ROOT/src/main.js $ROOT/src/app/**/*.js(N) $ROOT/src/world/sceneManager.js $ROOT/src/world/scene/**/*.js(N))
echo "1) node --check"; for f in $FILES; do node --check $f; done
echo "2) eslint no-undef (missed closure var after a move = error)"
npx -y eslint@8.57.0 --no-eslintrc --env browser,es2022 --parser-options=ecmaVersion:latest --parser-options=sourceType:module \
  --rule '{"no-undef":"error","no-unused-vars":["warn",{"args":"none"}]}' $FILES 2>/dev/null
echo "3) link check in Node (missing named export / wrong path / import-time error)"
node --input-type=module -e "globalThis.document={readyState:'loading',addEventListener(){}}; for (const f of process.argv.slice(1)) await import(f); console.log('linked', process.argv.length-1, 'modules')" $FILES
echo "4) sceneManager golden master"
node $HERE/scene-golden.mjs $ROOT/src/world/sceneManager.js > $HERE/golden.after.json
cmp $HERE/golden.before.json $HERE/golden.after.json && echo "golden: identical"
