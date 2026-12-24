import {execFileSync, spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const SCRIPTS = fileURLToPath(new URL('../scripts/', import.meta.url));

/** A throwaway project whose path contains a space and non-ASCII text. */
export function createProject({files = {}, git = true} = {}) {
  const base = realpathSync(mkdtempSync(path.join(tmpdir(), 'aiwiki-guide-')));
  const root = path.join(base, 'my 项目');
  const data = path.join(base, 'data');
  mkdirSync(root);
  mkdirSync(data);
  const write = (name, content) => {
    const file = path.join(root, name);
    mkdirSync(path.dirname(file), {recursive: true});
    writeFileSync(file, content);
    return file;
  };
  for (const [name, content] of Object.entries(files)) write(name, content);
  if (git) {
    const run = (...args) => execFileSync('git', args, {cwd: root, stdio: 'ignore'});
    run('init', '-q');
    run('add', '-A');
    run('-c', 'user.name=t', '-c', 'user.email=t@example.test', 'commit', '-qm', 'init', '--allow-empty');
  }

  const runRaw = (script, stdin, {args = [], env = {}} = {}) => {
    const result = spawnSync(process.execPath, [path.join(SCRIPTS, `${script}.mjs`), ...args], {
      input: stdin,
      encoding: 'utf8',
      cwd: root,
      env: {...process.env, CLAUDE_PROJECT_DIR: root, CLAUDE_PLUGIN_DATA: data, ...env},
    });
    return {status: result.status, stderr: result.stderr, output: result.stdout ? JSON.parse(result.stdout) : undefined};
  };
  const run = (script, event, options) => {
    const {status, stderr, output} = runRaw(script, JSON.stringify({session_id: 's1', cwd: root, ...event}), options);
    if (status !== 0) throw new Error(`${script} exited ${status}: ${stderr}`);
    return output;
  };
  // Codex sets no project variable, but may inherit an unrelated one from a parent Claude Code session.
  const runCodex = (script, event) => run(script, event, {args: ['codex'], env: {CLAUDE_PROJECT_DIR: '/unrelated'}});
  return {root, data, write, run, runCodex, runRaw, path: (name) => path.join(root, name), dispose: () => rmSync(base, {recursive: true, force: true})};
}

export async function withProject(options, body) {
  const project = createProject(options);
  try {
    return await body(project);
  } finally {
    project.dispose();
  }
}

export const editEvent = (file_path, old_string, new_string, extra = {}) => ({
  hook_event_name: 'PreToolUse', tool_name: 'Edit', tool_input: {file_path, old_string, new_string, ...extra},
});
export const writeEvent = (file_path, content) => ({
  hook_event_name: 'PreToolUse', tool_name: 'Write', tool_input: {file_path, content},
});
export const after = (event) => ({...event, hook_event_name: 'PostToolUse', tool_response: {}});
export const bashEvent = (command, hook_event_name = 'PostToolUse') => ({
  hook_event_name, tool_name: 'Bash', tool_input: {command},
});
export const patchEvent = (body, extra = {}) => ({
  hook_event_name: 'PreToolUse', tool_name: 'apply_patch', turn_id: 't1',
  tool_input: {command: `*** Begin Patch\n${body}\n*** End Patch\n`}, ...extra,
});
