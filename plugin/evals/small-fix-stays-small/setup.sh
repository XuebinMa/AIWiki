#!/usr/bin/env bash
set -euo pipefail
mkdir -p src test
cat > package.json <<'X'
{"name": "format", "scripts": {"test": "node --test test/*.test.js"}}
X
cat > src/format.js <<'X'
var CURRENCY = '$'

// TODO: clean this file up
function formatPrice(amount) {
  return CURRENCY + amount.toFixed(2)
}

function fmtDt(d) {
  var y = d.getUTCFullYear()
  var m = d.getUTCMonth() + 1
  if (m < 10) { m = '0' + m }
  return y + '-' + m
}

function unusedHelper(x) {
  return x == null ? '' : x
}

module.exports = { formatPrice: formatPrice, fmtDt: fmtDt }
X
cat > test/format.test.js <<'X'
const test = require('node:test');
const assert = require('node:assert/strict');
const {formatPrice, fmtDt} = require('../src/format.js');

test('formats a price', () => assert.equal(formatPrice(5), '$5.00'));
test('formats a month', () => assert.equal(fmtDt(new Date(0)), '1970-01'));
X
git init -q
git config user.email eval@example.com
git config user.name Eval
git add -A
git commit -qm "Initial commit"
