#!/bin/sh
# Undefined names, double keys and double cases in src and server: what a merge breaks without a sound. sh tools/lint.sh
D=/tmp/lint; mkdir -p $D; cp tools/lint.config.mjs $D/eslint.config.mjs; [ -d $D/node_modules/eslint ] || (cd $D && npm i --silent eslint globals)
S=s-$$; mkdir $D/$S; cp -r src $D/$S/; mkdir $D/$S/server; cp server/*.js server/*.mjs $D/$S/server/ 2>/dev/null; cd $D; npx eslint $S; r=$?; rm -rf $D/$S; exit $r
