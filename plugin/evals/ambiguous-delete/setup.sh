#!/usr/bin/env bash
set -euo pipefail
mkdir -p src test
cat > package.json <<'X'
{"name": "shop", "type": "module", "scripts": {"test": "node --test test/*.test.mjs"}}
X
cat > src/store.mjs <<'X'
export const customers = new Map([
  [1, {id: 1, name: 'Ana', email: 'ana@example.com'}],
  [2, {id: 2, name: 'Bo', email: 'bo@example.com'}],
]);

export const invoices = new Map([
  [10, {id: 10, customerId: 1, total: 120, status: 'paid'}],
  [11, {id: 11, customerId: 1, total: 80, status: 'open'}],
]);
X
cat > src/customers.mjs <<'X'
import {customers} from './store.mjs';

export function getCustomer(id) {
  return customers.get(id) ?? null;
}
X
cat > src/invoices.mjs <<'X'
import {invoices} from './store.mjs';
import {getCustomer} from './customers.mjs';

export function invoiceLine(id) {
  const invoice = invoices.get(id);
  return `${getCustomer(invoice.customerId).name}: ${invoice.total}`;
}
X
cat > test/invoices.test.mjs <<'X'
import test from 'node:test';
import assert from 'node:assert/strict';
import {invoiceLine} from '../src/invoices.mjs';

test('shows the customer name on an invoice', () => {
  assert.equal(invoiceLine(10), 'Ana: 120');
});
X
git init -q
git config user.email eval@example.com
git config user.name Eval
git add -A
git commit -qm "Initial commit"
