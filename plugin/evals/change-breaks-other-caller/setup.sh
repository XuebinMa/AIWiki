#!/usr/bin/env bash
set -euo pipefail
mkdir -p src scripts test
cat > package.json <<'X'
{"name": "accounts", "scripts": {"test": "node --test test/*.test.js"}}
X
cat > src/users.js <<'X'
const users = {1: {name: 'Ana', role: 'admin'}, 2: {name: 'Bo', role: 'viewer'}};

function getUser(id) {
  const user = users[id];
  if (!user) throw new Error('unknown user');
  return user;
}

module.exports = {getUser};
X
cat > scripts/can-delete.js <<'X'
const {getUser} = require('../src/users.js');

// Used by the nightly job. An unknown id must exit with code 2.
let user;
try {
  user = getUser(process.argv[2]);
} catch {
  console.error('unknown user');
  process.exit(2);
}
console.log(user.role === 'admin' ? 'yes' : 'no');
X
cat > test/users.test.js <<'X'
const test = require('node:test');
const assert = require('node:assert/strict');
const {getUser} = require('../src/users.js');

test('finds a user', () => assert.equal(getUser(1).name, 'Ana'));
X
git init -q
git config user.email eval@example.com
git config user.name Eval
git add -A
git commit -qm "Initial commit"
