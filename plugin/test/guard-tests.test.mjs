import assert from 'node:assert/strict';
import test from 'node:test';
import {editEvent, withProject, writeEvent} from './harness.mjs';

const TEST_FILE = 'src/购物 车.test.ts';
const files = {[TEST_FILE]: "it('a', () => {\n  expect(total()).toBe(3);\n});\n", 'src/cart.ts': 'export const a = 1;\n', 'src/__snapshots__/a.snap': 'old\n'};
const decision = (output) => output.hookSpecificOutput?.permissionDecision;

test('asks before an edit removes an assertion, and says what changed', () => withProject({files}, (project) => {
  const output = project.run('guard-tests', editEvent(project.path(TEST_FILE), '  expect(total()).toBe(3);\n', ''));
  assert.equal(output.hookSpecificOutput.hookEventName, 'PreToolUse');
  assert.equal(decision(output), 'ask');
  assert.match(output.hookSpecificOutput.permissionDecisionReason, /购物 车\.test\.ts/);
  assert.match(output.hookSpecificOutput.permissionDecisionReason, /1 to 0/);
}));

test('asks when Write replaces a tracked test with a weaker one', () => withProject({files}, (project) => {
  assert.equal(decision(project.run('guard-tests', writeEvent(project.path(TEST_FILE), "it.skip('a', () => { expect(total()).toBe(3); });\n"))), 'ask');
}));

test('asks before a snapshot is edited by hand', () => withProject({files}, (project) => {
  assert.equal(decision(project.run('guard-tests', editEvent(project.path('src/__snapshots__/a.snap'), 'old', 'new'))), 'ask');
}));

test('treats dollar signs in the replacement literally', () => withProject({files}, (project) => {
  const event = editEvent(project.path(TEST_FILE), 'expect(total()).toBe(3);', "expect(total()).toBe('$&$1');");
  assert.deepEqual(project.run('guard-tests', event), {});
}));

test('honours replace_all', () => withProject({files: {'a.test.js': 'expect(x);\nexpect(x);\n'}}, (project) => {
  const output = project.run('guard-tests', editEvent(project.path('a.test.js'), 'expect(x);', '', {replace_all: true}));
  assert.match(output.hookSpecificOutput.permissionDecisionReason, /2 to 0/);
}));

test('stays silent for ordinary work', () => withProject({files}, (project) => {
  const silent = [
    editEvent(project.path('src/cart.ts'), 'a = 1', 'a = 2'),
    editEvent(project.path(TEST_FILE), 'toBe(3);\n', 'toBe(3);\n  expect(tax()).toBe(1);\n'),
    writeEvent(project.path('src/new.test.ts'), "it.skip('later', () => {});\n"),
    editEvent(project.path(TEST_FILE), 'text that is not in the file', ''),
  ];
  for (const event of silent) assert.deepEqual(project.run('guard-tests', event), {});
}));

test('an untracked test file is the author\'s own draft, so it is left alone', () => withProject({files}, (project) => {
  const draft = project.write('src/draft.test.ts', 'expect(a).toBe(1);\n');
  assert.deepEqual(project.run('guard-tests', writeEvent(draft, '')), {});
}));

test('stays silent outside git', () => withProject({files, git: false}, (project) => {
  assert.deepEqual(project.run('guard-tests', writeEvent(project.path(TEST_FILE), '')), {});
}));

test('can be switched off per project', () => withProject({files}, (project) => {
  project.write('.aiwiki/guide.json', '{"hooks": {"guard-tests": false}}');
  assert.deepEqual(project.run('guard-tests', writeEvent(project.path(TEST_FILE), '')), {});
}));

for (const [name, config] of [['broken JSON', '{'], ['an unknown hook name', '{"hooks": {"guard-test": false}}'], ['a non-boolean', '{"hooks": {"guard-tests": "no"}}']]) {
  test(`${name} in guide.json is reported once and does not block work`, () => withProject({files}, (project) => {
    project.write('.aiwiki/guide.json', config);
    const event = writeEvent(project.path(TEST_FILE), '');
    const first = project.run('guard-tests', event);
    assert.match(first.systemMessage, /guard-tests did not run.*guide\.json/);
    assert.equal(first.hookSpecificOutput, undefined);
    assert.deepEqual(project.run('guard-tests', event), {});
  }));
}

test('malformed hook input is reported, not swallowed', () => withProject({files}, (project) => {
  const {status, output} = project.runRaw('guard-tests', '{');
  assert.equal(status, 0);
  assert.match(output.systemMessage, /did not run/);
}));
