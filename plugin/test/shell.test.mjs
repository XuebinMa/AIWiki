import assert from 'node:assert/strict';
import {execFileSync, execSync} from 'node:child_process';
import {rmSync} from 'node:fs';
import test from 'node:test';
import {filesReplacedBy} from '../scripts/lib/shell.mjs';
import {bashEvent, editEvent, withProject} from './harness.mjs';

const TEST_FILE = 'src/购物 车.test.js';
const files = {
  [TEST_FILE]: "it('a', () => {\n  expect(total()).toBe(3);\n});\n",
  'src/cart.js': 'export const a = 1;\n',
  'src/a.snap': 'old\n',
  'notes.md': 'hello\n',
};
let calls = 0;
const pause = () => new Promise((resolve) => setTimeout(resolve, 15)); // Lets file times move past the log's.

/** Runs a command for real, with the hook called before and after it, as a host would. */
async function shell(project, hook, command, {event = 'PostToolUse', run = 'run'} = {}) {
  const id = {tool_use_id: `t${calls += 1}`};
  const before = project[run](hook, {...bashEvent(command, 'PreToolUse'), ...id});
  await pause();
  execSync(command, {cwd: project.root, stdio: 'ignore', shell: '/bin/bash'});
  return {before, after: project[run](hook, {...bashEvent(command, event), ...id})};
}
const stop = {hook_event_name: 'Stop', stop_hook_active: false, background_tasks: []};
const isReminded = (project) => Boolean(project.run('verify-reminder', stop).hookSpecificOutput);
const write = (text, target) => `cat > '${target}' <<'EOF'\n${text}\nEOF`;

// verify-reminder
for (const [name, command] of [
  ['a rewritten file', write('export const a = 2;', 'src/cart.js')],
  ['an in-place edit', "perl -pi -e 's/1/2/' src/cart.js"],
  ['a new source file', write('export {};', 'src/new.js')],
]) {
  test(`verify-reminder notices ${name} from the shell`, () => withProject({files}, async (project) => {
    await shell(project, 'verify-reminder', command);
    assert.equal(isReminded(project), true);
  }));
}

for (const [name, command] of [
  ['a command that only reads', 'cat src/cart.js'],
  ['a docs change', 'echo more >> notes.md'],
  ['a new data file', 'echo x > dev.db'],
  ['a file outside the project', 'echo x > "${TMPDIR:-/tmp}/aiwiki-guide-outside.js"'],
]) {
  test(`verify-reminder ignores ${name}`, () => withProject({files}, async (project) => {
    await shell(project, 'verify-reminder', command);
    assert.equal(isReminded(project), false);
  }));
}

test('verify-reminder accepts a command that edits and then tests', () => withProject({files}, async (project) => {
  const command = "perl -pi -e 's/1/2/' src/cart.js; node --test nothing-here || true";
  await shell(project, 'verify-reminder', command);
  assert.equal(isReminded(project), false);
}));

test('verify-reminder does not blame a command for earlier changes or for a commit', () => withProject({files}, async (project) => {
  project.write('src/cart.js', 'export const a = 5;\n');
  await pause();
  await shell(project, 'verify-reminder', 'ls');
  await shell(project, 'verify-reminder', 'git add -A && git -c user.name=t -c user.email=t@example.test commit -qm x');
  assert.equal(isReminded(project), false);
}));

// guard-tests
const context = (output) => output.hookSpecificOutput?.additionalContext;

for (const run of ['run', 'runCodex']) {
  test(`guard-tests reports a test weakened from the shell, to the AI and the user (${run})`, () => withProject({files}, async (project) => {
    const {before, after} = await shell(project, 'guard-tests', `perl -ni -e 'print unless /expect/' '${TEST_FILE}'`, {run});
    assert.deepEqual(before, {});
    assert.match(context(after), /购物 车\.test\.js: assertions drop from 1 to 0/);
    assert.match(after.systemMessage, /购物 车\.test\.js/);
  }));
}

test('guard-tests reports it when the command failed, and when the test was deleted', () => withProject({files}, async (project) => {
  const failed = await shell(project, 'guard-tests', `perl -pi -e 's/it\\(/it.skip(/' '${TEST_FILE}'`, {event: 'PostToolUseFailure'});
  assert.match(context(failed.after), /skip/);
  const deleted = await shell(project, 'guard-tests', `rm '${TEST_FILE}'`);
  assert.match(context(deleted.after), /deleted/);
}));

test('guard-tests reports each weakening once', () => withProject({files}, async (project) => {
  await shell(project, 'guard-tests', `perl -ni -e 'print unless /expect/' '${TEST_FILE}'`);
  assert.deepEqual((await shell(project, 'guard-tests', 'ls')).after, {});
}));

test('guard-tests stays silent about ordinary shell work', () => withProject({files}, async (project) => {
  for (const command of [
    `perl -pi -e 's/toBe\\(3\\);/toBe(3); expect(b).toBe(1);/' '${TEST_FILE}'`,
    'echo new > src/a.snap',
    `mv '${TEST_FILE}' src/renamed.test.js`,
  ]) assert.deepEqual((await shell(project, 'guard-tests', command)).after, {}, command);
}));

test('guard-tests stays silent without git or without the event before the command', async () => {
  const command = `rm '${TEST_FILE}'`;
  await withProject({files, git: false}, async (project) => assert.deepEqual((await shell(project, 'guard-tests', command)).after, {}));
  await withProject({files}, (project) => {
    rmSync(project.path(TEST_FILE));
    assert.deepEqual(project.run('guard-tests', bashEvent(command)), {});
  });
});

test('works when the project is a folder inside a larger repository', () => withProject({files: {'app/a.test.js': 'expect(a);\n', 'app/b.js': '1\n'}}, async (project) => {
  const env = {env: {CLAUDE_PROJECT_DIR: project.path('app')}};
  const run = (hook, event) => project.run(hook, event, env);
  await shell({...project, run}, 'guard-tests', 'true > app/a.test.js').then(({after}) => assert.match(context(after), /a\.test\.js/));
  await shell({...project, run}, 'verify-reminder', 'echo 2 > app/b.js');
  assert.ok(run('verify-reminder', stop).hookSpecificOutput);
}));

// guard-overwrite
const reply = {hook_event_name: 'UserPromptSubmit', prompt: 'go'};
const decision = (output) => output.hookSpecificOutput?.permissionDecision;
async function withUserWork(body) {
  await withProject({files}, async (project) => {
    for (const run of ['run', 'runCodex']) {
      project[run]('guard-overwrite', {...reply, session_id: run});
      project[run]('guard-overwrite', {hook_event_name: 'Stop', session_id: run});
    }
    await pause();
    project.write('src/cart.js', 'export const a = 1;\nexport const mine = 2;\n');
    await pause();
    for (const run of ['run', 'runCodex']) project[run]('guard-overwrite', {...reply, session_id: run});
    await body(project, (command, run = 'run') => project[run]('guard-overwrite', {...bashEvent(command, 'PreToolUse'), session_id: run}));
  });
}

test('guard-overwrite asks before the shell replaces or deletes the user\'s uncommitted lines', () => withUserWork((project, check) => {
  for (const command of [write('export const a = 3;', 'src/cart.js'), 'rm -f src/cart.js', 'cd src && echo 1 | tee cart.js', `echo 1 > "${project.path('src/cart.js')}"`]) {
    const output = check(command);
    assert.equal(decision(output), 'ask', command);
    assert.match(output.hookSpecificOutput.permissionDecisionReason, /src\/cart\.js: 1 uncommitted line/);
  }
}));

test('guard-overwrite refuses the command in Codex until the user replies', () => withUserWork((project, check) => {
  assert.equal(decision(check('rm src/cart.js', 'runCodex')), 'deny');
  project.runCodex('guard-overwrite', {...reply, session_id: 'runCodex'});
  assert.deepEqual(check('rm src/cart.js', 'runCodex'), {});
}));

test('guard-overwrite lets other shell commands through', () => withUserWork((project, check) => {
  for (const command of [
    write('export const a = 1;\nexport const mine = 2;\nexport const more = 3;', 'src/cart.js'),
    'echo x >> src/cart.js', 'cat src/cart.js > /dev/null', 'rm -rf src', 'node a.js 2>&1', 'echo "> src/cart.js"', 'rm missing.js',
  ]) assert.deepEqual(check(command), {}, command);
}));

test('finds the files a command replaces', () => {
  const found = (command) => filesReplacedBy(command, '/p');
  assert.deepEqual(found("cat > a.js <<'EOF'\nconst f = () => x > y;\nrm b.js\nEOF\necho done > c.txt"), ['/p/a.js', '/p/c.txt']);
  assert.deepEqual(found('cat <<EOF > "my file.js"\nx\nEOF'), ['/p/my file.js']);
  assert.deepEqual(found('cmd >| a; cmd 2>&1; tee -a b; sudo rm -f c d'), ['/p/a', '/p/c', '/p/d']);
  assert.deepEqual(found('rm *.js $HOME/x'), []);
});

test('an edit outside the shell still works alongside', () => withProject({files}, (project) => {
  execFileSync('git', ['status'], {cwd: project.root, stdio: 'ignore'});
  assert.equal(decision(project.run('guard-tests', editEvent(project.path(TEST_FILE), '  expect(total()).toBe(3);\n', ''))), 'ask');
}));
