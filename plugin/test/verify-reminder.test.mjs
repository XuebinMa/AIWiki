import assert from 'node:assert/strict';
import {readFileSync, readdirSync, utimesSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {isVerificationCommand} from '../scripts/lib/commands.mjs';
import {after, bashEvent, editEvent, withProject} from './harness.mjs';

const stop = (extra = {}) => ({hook_event_name: 'Stop', stop_hook_active: false, background_tasks: [], ...extra});
const edit = (project, file = 'src/a.ts') => project.run('verify-reminder', after(editEvent(project.path(file), 'a', 'b')));
const reminder = (output) => output.hookSpecificOutput?.additionalContext;

test('reminds once when code changed and nothing was run', () => withProject({}, (project) => {
  edit(project);
  assert.match(reminder(project.run('verify-reminder', stop())), /not verified/i);
  assert.deepEqual(project.run('verify-reminder', stop()), {});
}));

test('reminds again only after another code change', () => withProject({}, (project) => {
  edit(project);
  project.run('verify-reminder', stop());
  edit(project);
  assert.ok(reminder(project.run('verify-reminder', stop())));
}));

test('a passing or failing check after the last edit counts as verification', () => withProject({}, (project) => {
  for (const event of ['PostToolUse', 'PostToolUseFailure']) {
    edit(project);
    project.run('verify-reminder', bashEvent('cd app && npm test', event));
    assert.deepEqual(project.run('verify-reminder', stop()), {});
  }
}));

test('a check before the last edit does not count', () => withProject({}, (project) => {
  project.run('verify-reminder', bashEvent('npm test'));
  edit(project);
  assert.ok(reminder(project.run('verify-reminder', stop())));
}));

test('stays silent for docs, files outside the project, other sessions, and running tasks', () => withProject({}, (project) => {
  edit(project, 'README.md');
  project.run('verify-reminder', after(editEvent('/elsewhere/a.ts', 'a', 'b')));
  assert.deepEqual(project.run('verify-reminder', stop()), {});
  edit(project);
  assert.deepEqual(project.run('verify-reminder', {...stop(), session_id: 'other'}), {});
  for (const task of [{type: 'shell', command: 'npm test'}, {type: 'subagent', agent_type: 'reviewer'}]) {
    assert.deepEqual(project.run('verify-reminder', stop({background_tasks: [task]})), {});
  }
  assert.deepEqual(project.run('verify-reminder', stop({stop_hook_active: true})), {});
  const devServer = {type: 'shell', command: 'npm run dev'};
  assert.ok(reminder(project.run('verify-reminder', stop({background_tasks: [devServer]}))));
}));

test('can be switched off per project', () => withProject({files: {'.aiwiki/guide.json': '{"hooks": {"verify-reminder": false}}'}}, (project) => {
  edit(project);
  assert.deepEqual(project.run('verify-reminder', stop()), {});
}));

test('state holds no code or paths, and old sessions are removed', () => withProject({}, (project) => {
  project.run('verify-reminder', after(editEvent(project.path('src/secret-name.ts'), 'TOP', 'SECRET')));
  const directory = path.join(project.data, 'sessions');
  const [name] = readdirSync(directory);
  assert.doesNotMatch(readFileSync(path.join(directory, name), 'utf8'), /SECRET|secret-name/);
  const stale = path.join(directory, 'stale.jsonl');
  writeFileSync(stale, '');
  const eightDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
  utimesSync(stale, eightDaysAgo, eightDaysAgo);
  project.run('verify-reminder', stop());
  assert.deepEqual(readdirSync(directory), [name]);
}));

for (const command of ['npm test', 'pnpm run test:unit', 'CI=1 npx vitest run', 'cd "my app" && cargo test', 'python3 -m pytest -q', 'go test ./...', 'node --test', 'make check', 'bash -lc "npm run build"', 'npm test 2>&1 | tail -5', 'uv run pytest', './gradlew test', 'npx tsc --noEmit'])
  test(`counts as verification: ${command}`, () => assert.equal(isVerificationCommand(command), true));
for (const command of ['git commit -m "npm test passes"', 'echo npm test', 'cat test.log', 'ls tests', 'npm install', 'npm run dev', 'grep -r pytest .'])
  test(`does not count: ${command}`, () => assert.equal(isVerificationCommand(command), false));
