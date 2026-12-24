import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

const HOOK = fileURLToPath(new URL('./reinject.mjs', import.meta.url));
const SETTINGS = new URL('./settings.example.json', import.meta.url);
const COMPACT_EVENT = {hook_event_name: 'SessionStart', source: 'compact'};

async function runHook({constraints, event = COMPACT_EVENT, stdin}) {
  const directory = await mkdtemp(path.join(tmpdir(), 'aiwiki-reinject-'));
  try {
    const file = path.join(directory, 'constraints.md');
    if (constraints !== undefined) await writeFile(file, constraints);
    const result = spawnSync(process.execPath, [HOOK, file], {
      input: stdin ?? JSON.stringify(event),
      encoding: 'utf8',
    });
    return {...result, output: result.status === 0 ? JSON.parse(result.stdout) : undefined};
  } finally {
    await rm(directory, {recursive: true, force: true});
  }
}

test('returns the saved constraints verbatim after compaction', async () => {
  const rule = '- Do not delete any email until I confirm.';
  const {output, stderr} = await runHook({constraints: `${rule}\n`});
  assert.equal(output.hookSpecificOutput.hookEventName, 'SessionStart');
  assert.ok(output.hookSpecificOutput.additionalContext.includes(rule));
  assert.equal(stderr, '');
});

for (const [name, constraints] of [
  ['missing file', undefined],
  ['blank file', ' \n'],
  ['file over the documented cap', 'x'.repeat(10_001)],
]) {
  test(`${name} tells both the user and the model instead of failing silently`, async () => {
    const {output} = await runHook({constraints});
    assert.match(output.systemMessage, /NOT restored/);
    assert.match(output.hookSpecificOutput.additionalContext, /NOT restored/);
    assert.match(output.hookSpecificOutput.additionalContext, /ask the user/i);
  });
}

test('the injected text, including its heading, stays within the 10,000-character cap', async () => {
  const {output} = await runHook({constraints: 'x'.repeat(9_990)});
  assert.ok(output.hookSpecificOutput.additionalContext.length <= 10_000);
});

test('stays quiet for session starts other than compaction', async () => {
  const {output} = await runHook({constraints: '- rule', event: {...COMPACT_EVENT, source: 'startup'}});
  assert.deepEqual(output, {});
});

test('malformed hook input exits nonzero', async () => {
  const {status, stderr} = await runHook({constraints: '- rule', stdin: '{'});
  assert.notEqual(status, 0);
  assert.match(stderr, /hook input/);
});

test('the example settings register the hook only for compaction', async () => {
  const settings = JSON.parse(await readFile(SETTINGS, 'utf8'));
  const [group] = settings.hooks.SessionStart;
  assert.equal(group.matcher, 'compact');
  assert.equal(group.hooks[0].type, 'command');
  assert.match(group.hooks[0].command, /reinject\.mjs/);
});
