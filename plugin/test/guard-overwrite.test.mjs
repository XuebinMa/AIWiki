import assert from 'node:assert/strict';
import {rmSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
import test from 'node:test';
import {after, editEvent, patchEvent, withProject, writeEvent} from './harness.mjs';

const files = {'src/购物 车.ts': 'export const a = 1;\n'};
const FILE = 'src/购物 车.ts';
const TICK = 15; // Keeps file times and logged times apart.
const prompt = {hook_event_name: 'UserPromptSubmit', prompt: 'go'};
const stop = {hook_event_name: 'Stop', stop_hook_active: false};
const decision = (output) => output.hookSpecificOutput?.permissionDecision;

/** Drives one session; every step is separated in time, as real ones are. */
function session(project, host = 'run') {
  const step = async (action) => {
    await sleep(TICK);
    const result = action();
    await sleep(TICK);
    return result;
  };
  const hook = (event) => step(() => project[host]('guard-overwrite', event));
  return {
    prompt: () => hook(prompt),
    stop: () => hook(stop),
    hook,
    change: (content, name = FILE) => step(() => project.write(name, content)), // Someone or something edits the file.
    overwrite: (content, name = FILE) => hook(writeEvent(project.path(name), content)),
  };
}
const scenario = (name, body) => test(name, () => withProject({files}, (project) => body(session(project), project)));

scenario('asks before replacing lines the user wrote before this turn', async (s) => {
  await s.change('export const a = 1;\nexport const mine = 2;\n');
  await s.prompt();
  const output = await s.overwrite('export const b = 1;\n');
  assert.equal(decision(output), 'ask');
  assert.match(output.hookSpecificOutput.permissionDecisionReason, /购物 车\.ts: 1 uncommitted line/);
});

scenario('asks again after the user edits a file the AI wrote earlier', async (s) => {
  await s.prompt();
  await s.change('ai version\n');
  await s.stop();
  await s.change('ai version\nuser line\n');
  await s.prompt();
  assert.equal(decision(await s.overwrite('ai version 2\n')), 'ask');
});

scenario('an untracked file the user made is protected too', async (s) => {
  await s.change('notes\n', 'draft.ts');
  await s.prompt();
  assert.equal(decision(await s.overwrite('', 'draft.ts')), 'ask');
});

scenario('a small edit on top of the user\'s lines does not make them the AI\'s', async (s, project) => {
  await s.change('mine\nother\n');
  await s.prompt();
  assert.deepEqual(await s.hook(editEvent(project.path(FILE), 'other', 'better')), {});
  await s.change('mine\nbetter\n');
  assert.equal(decision(await s.overwrite('new\n')), 'ask');
});

scenario('stops asking once an approved replacement went through', async (s, project) => {
  await s.change('mine\nother\n');
  await s.prompt();
  await s.hook(editEvent(project.path(FILE), 'other', 'better'));
  await s.change('mine\nbetter\n');
  assert.equal(decision(await s.overwrite('new\n')), 'ask');
  await s.change('new\n');
  await s.hook(after(writeEvent(project.path(FILE), 'new\n')));
  assert.deepEqual(await s.overwrite('newer\n'), {});
});

scenario('stays silent when nothing of the user\'s is lost', async (s) => {
  await s.change('export const a = 1;\nexport const mine = 2;\n');
  await s.prompt();
  assert.deepEqual(await s.overwrite('// header\nexport const a = 1;\n  export const mine = 2;\nexport const b = 3;\n'), {});
  assert.deepEqual(await s.overwrite('x\n', 'src/brand-new.ts'), {});
});

scenario('stays silent for a committed file', async (s) => {
  await s.prompt();
  assert.deepEqual(await s.overwrite('all new\n'), {});
});

scenario('stays silent for files the AI, a scaffold, or a formatter changed during a turn', async (s) => {
  await s.prompt();
  await s.change('generated\n', 'App.tsx');
  assert.deepEqual(await s.overwrite('mine now\n', 'App.tsx'), {});
  await s.stop();
  await s.prompt();
  assert.deepEqual(await s.overwrite('again\n', 'App.tsx'), {});
});

scenario('an interrupted turn, which sends no Stop, causes no false alarm', async (s) => {
  await s.prompt();
  await s.change('half done\n');
  await s.prompt();
  assert.deepEqual(await s.overwrite('done\n'), {});
});

scenario('work that continues after a Stop still counts as the AI\'s', async (s) => {
  await s.prompt();
  await s.stop();
  await s.overwrite('x\n', 'first.ts');
  await s.change('continued\n');
  assert.deepEqual(await s.overwrite('more\n'), {});
});

scenario('stays silent when it never saw a prompt, so it cannot tell who changed what', async (s) => {
  await s.change('mine\n');
  assert.deepEqual(await s.overwrite('x\n'), {});
});

test('stays silent outside git, and when switched off', async () => {
  await withProject({files, git: false}, async (project) => {
    const s = session(project);
    await s.change('mine\n');
    await s.prompt();
    assert.deepEqual(await s.overwrite('x\n'), {});
  });
  await withProject({files: {...files, '.aiwiki/guide.json': '{"hooks": {"guard-overwrite": false}}'}}, async (project) => {
    const s = session(project);
    await s.change('mine\n');
    await s.prompt();
    assert.deepEqual(await s.overwrite('x\n'), {});
  });
});

test('Codex: refuses to delete or replace the user\'s work until the user replies', () => withProject({files}, async (project) => {
  const s = session(project, 'runCodex');
  await s.change('mine\n');
  await s.prompt();
  const remove = patchEvent(`*** Delete File: ${FILE}`);
  const refusal = await s.hook(remove);
  assert.equal(decision(refusal), 'deny');
  assert.match(refusal.hookSpecificOutput.permissionDecisionReason, /1 uncommitted line/);
  assert.equal(decision(await s.hook(patchEvent(`*** Add File: ${FILE}\n+new`))), 'deny');
  await s.prompt();
  assert.deepEqual(await s.hook(remove), {});
  rmSync(project.path(FILE));
  assert.deepEqual(await s.hook({...remove, hook_event_name: 'PostToolUse'}), {});
}));
