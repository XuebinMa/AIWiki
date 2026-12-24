import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {bashEvent, patchEvent, withProject} from './harness.mjs';

const TEST_FILE = 'src/购物 车.test.ts';
const files = {[TEST_FILE]: "it('a', () => {\n  expect(total()).toBe(3);\n  expect(tax()).toBe(1);\n});\n", 'src/cart.ts': 'export const a = 1;\n'};
const weaken = (extra) => patchEvent(`*** Update File: ${TEST_FILE}\n@@\n-  expect(tax()).toBe(1);`, extra);
const reply = {hook_event_name: 'UserPromptSubmit', turn_id: 't2', prompt: 'yes'};
const decision = (output) => output.hookSpecificOutput?.permissionDecision;

test('refuses a weakened test, says why, and tells the model to ask the user', () => withProject({files}, (project) => {
  const {hookSpecificOutput} = project.runCodex('guard-tests', weaken());
  assert.equal(hookSpecificOutput.permissionDecision, 'deny');
  assert.match(hookSpecificOutput.permissionDecisionReason, /购物 车\.test\.ts: assertions drop from 2 to 1/);
  assert.match(hookSpecificOutput.permissionDecisionReason, /ask the user/i);
}));

test('allows the same change after the user replies', () => withProject({files}, (project) => {
  project.runCodex('guard-tests', weaken());
  assert.deepEqual(project.runCodex('guard-tests', reply), {});
  assert.deepEqual(project.runCodex('guard-tests', weaken({turn_id: 't2'})), {});
}));

test('a retry without a reply stays refused, even from a subagent with its own turn', () => withProject({files}, (project) => {
  project.runCodex('guard-tests', weaken());
  assert.equal(decision(project.runCodex('guard-tests', weaken())), 'deny');
  assert.equal(decision(project.runCodex('guard-tests', weaken({turn_id: 'sub', agent_id: 'child'}))), 'deny');
}));

test('a reply covers neither a different change nor one never asked about', () => withProject({files}, (project) => {
  project.runCodex('guard-tests', reply);
  assert.equal(decision(project.runCodex('guard-tests', weaken())), 'deny');
  project.runCodex('guard-tests', reply);
  assert.equal(decision(project.runCodex('guard-tests', patchEvent(`*** Delete File: ${TEST_FILE}`))), 'deny');
}));

test('checks every file in a patch', () => withProject({files}, (project) => {
  const body = `*** Update File: src/cart.ts\n@@\n-export const a = 1;\n+export const a = 2;\n*** Delete File: ${TEST_FILE}`;
  assert.match(project.runCodex('guard-tests', patchEvent(body)).hookSpecificOutput.permissionDecisionReason, /2 to 0/);
}));

test('stays silent for ordinary work', () => withProject({files}, (project) => {
  for (const body of [
    '*** Update File: src/cart.ts\n@@\n-export const a = 1;\n+export const a = 2;',
    `*** Update File: ${TEST_FILE}\n@@\n   expect(tax()).toBe(1);\n+  expect(fee()).toBe(2);`,
    "*** Add File: src/new.test.ts\n+it.skip('later', () => {});",
  ]) assert.deepEqual(project.runCodex('guard-tests', patchEvent(body)), {});
}));

test('reminds once through a Stop decision, and a reply does not hide the reminder', () => withProject({}, (project) => {
  const stop = {hook_event_name: 'Stop', stop_hook_active: false, turn_id: 't1'};
  const edit = () => project.runCodex('verify-reminder', patchEvent('*** Add File: src/a.ts\n+x', {hook_event_name: 'PostToolUse'}));
  edit();
  project.runCodex('guard-tests', reply);
  const output = project.runCodex('verify-reminder', stop);
  assert.equal(output.decision, 'block');
  assert.match(output.reason, /not verified/);
  assert.deepEqual(project.runCodex('verify-reminder', stop), {});
  edit();
  project.runCodex('verify-reminder', bashEvent('npm test'));
  assert.deepEqual(project.runCodex('verify-reminder', stop), {});
}));

test('only docs changed: no reminder', () => withProject({}, (project) => {
  project.runCodex('verify-reminder', patchEvent('*** Add File: a.md\n+x', {hook_event_name: 'PostToolUse'}));
  assert.deepEqual(project.runCodex('verify-reminder', {hook_event_name: 'Stop', stop_hook_active: false}), {});
}));

test('restores constraints from the project Codex runs in', () => withProject({files: {'.aiwiki/constraints.md': '- 保留数据\n'}}, (project) => {
  const output = project.runCodex('reinject', {hook_event_name: 'SessionStart', source: 'compact'});
  assert.match(output.hookSpecificOutput.additionalContext, /- 保留数据/);
}));

test('state holds no code, paths, or prompts', () => withProject({files}, (project) => {
  project.runCodex('guard-tests', weaken());
  project.runCodex('guard-tests', {...reply, prompt: 'PRIVATE'});
  const directory = path.join(project.data, 'sessions');
  const log = readdirSync(directory).map((name) => readFileSync(path.join(directory, name), 'utf8')).join('');
  assert.match(log, /asked/);
  assert.doesNotMatch(log, /PRIVATE|expect|购物|cart/);
}));

test('both hook manifests call scripts that exist', () => {
  const read = (name) => readFileSync(new URL(`../hooks/${name}`, import.meta.url), 'utf8');
  const scripts = readdirSync(new URL('../scripts/', import.meta.url));
  for (const name of ['hooks.json', 'codex.json']) {
    const used = [...read(name).matchAll(/scripts\/([\w-]+\.mjs)/g)].map(([, script]) => script);
    assert.deepEqual([...new Set(used)].sort(), ['guard-overwrite.mjs', 'guard-tests.mjs', 'reinject.mjs', 'verify-reminder.mjs']);
    for (const script of used) assert.ok(scripts.includes(script), script);
  }
});
