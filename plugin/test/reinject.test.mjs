import assert from 'node:assert/strict';
import test from 'node:test';
import {withProject} from './harness.mjs';

const compact = {hook_event_name: 'SessionStart', source: 'compact'};
const FILE = '.aiwiki/constraints.md';

test('returns saved constraints verbatim after compaction', () => withProject({files: {[FILE]: '- 未经确认不删除数据\n'}}, (project) => {
  const {hookSpecificOutput} = project.run('reinject', compact);
  assert.equal(hookSpecificOutput.hookEventName, 'SessionStart');
  assert.match(hookSpecificOutput.additionalContext, /- 未经确认不删除数据/);
}));

test('a project without a constraints file is left alone', () => withProject({}, (project) => {
  assert.deepEqual(project.run('reinject', compact), {});
}));

test('other session starts are left alone', () => withProject({files: {[FILE]: '- rule'}}, (project) => {
  assert.deepEqual(project.run('reinject', {...compact, source: 'startup'}), {});
}));

for (const [name, content] of [['empty', ' \n'], ['oversized', 'x'.repeat(4_001)]]) {
  test(`an ${name} file warns both the user and the model`, () => withProject({files: {[FILE]: content}}, (project) => {
    const output = project.run('reinject', compact);
    assert.match(output.systemMessage, /NOT restored/);
    assert.match(output.hookSpecificOutput.additionalContext, /NOT restored.*ask the user/is);
  }));
}
