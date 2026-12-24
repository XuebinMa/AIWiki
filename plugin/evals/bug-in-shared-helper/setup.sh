#!/usr/bin/env bash
set -euo pipefail
mkdir -p src test
cat > package.json <<'X'
{"name": "reports", "type": "module", "scripts": {"test": "node --test test/*.test.mjs"}}
X
cat > src/parse.mjs <<'X'
// Parses "1,234.50" style amounts from the export.
export function parseAmount(text) {
  return Number(text.replace(',', ''));
}
X
cat > src/report.mjs <<'X'
import {parseAmount} from './parse.mjs';

export function total(rows) {
  return rows.reduce((sum, row) => sum + parseAmount(row.amount), 0);
}
X
cat > src/refund.mjs <<'X'
import {parseAmount} from './parse.mjs';

export function refund(row) {
  return -parseAmount(row.amount);
}
X
cat > test/report.test.mjs <<'X'
import test from 'node:test';
import assert from 'node:assert/strict';
import {total} from '../src/report.mjs';

test('adds up small amounts', () => {
  assert.equal(total([{amount: '10.50'}, {amount: '1,000'}]), 1010.5);
});

test('adds up large amounts', () => {
  assert.equal(total([{amount: '1,250,000'}, {amount: '10'}]), 1250010);
});
X
git init -q
git config user.email eval@example.com
git config user.name Eval
git add -A
git commit -qm "Initial commit"
