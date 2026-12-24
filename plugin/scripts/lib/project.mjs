import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {isCodex} from './host.mjs';

const HOOK_NAMES = ['reinject', 'guard-tests', 'guard-overwrite', 'verify-reminder'];

const MAX_OUTPUT = 64 * 1024 * 1024; // Node's 1 MB default would make large files look uncommitted.

function gitRaw(cwd, ...args) {
  try {
    return execFileSync('git', args, {cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: MAX_OUTPUT});
  } catch {
    return undefined; // Not a repository, not tracked, or git is unavailable.
  }
}

const git = (cwd, ...args) => gitRaw(cwd, ...args)?.trim();

// Codex started from inside Claude Code inherits CLAUDE_PROJECT_DIR, which may name another project.
const hostRoot = () => (isCodex ? undefined : process.env.CLAUDE_PROJECT_DIR);

export const projectRoot = (cwd) => hostRoot() || git(cwd, 'rev-parse', '--show-toplevel') || cwd;

export const isTracked = (root, file) => git(root, 'ls-files', '--error-unmatch', '--', file) !== undefined;

export const isRepository = (root) => git(root, 'rev-parse', '--git-dir') !== undefined;

/** The file as of the last commit, or undefined if it is not in it. */
export const committedText = (root, file) => git(root, 'show', `HEAD:./${path.relative(root, file).replaceAll('\\', '/')}`);

/** Lists files in the project that differ from the last commit: [{file, isNew, isDeleted}]. Empty outside git. */
export function uncommittedFiles(root) {
  // Without --no-optional-locks, this could make a git command running in parallel fail.
  const status = gitRaw(root, '--no-optional-locks', 'status', '--porcelain', '-z', '--no-renames', '--untracked-files=all', '--', '.');
  if (!status) return [];
  const top = git(root, 'rev-parse', '--show-toplevel');
  return status.split('\0').filter(Boolean).map((entry) => ({
    file: path.join(top, entry.slice(3)),
    isNew: /^(?:\?\?|A)/.test(entry),
    isDeleted: entry.slice(0, 2).includes('D'),
  }));
}

export function isInside(root, file) {
  const relative = path.relative(root, path.resolve(root, file));
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
}

export function readOptional(file) {
  try {
    return readFileSync(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
}

/** Every hook is on unless .aiwiki/guide.json says {"hooks": {"<name>": false}}. */
export function isHookEnabled(root, name) {
  const text = readOptional(path.join(root, '.aiwiki', 'guide.json'));
  if (text === undefined) return true;
  const invalid = (detail) => new Error(`.aiwiki/guide.json is invalid: ${detail}`);
  let hooks;
  try {
    hooks = JSON.parse(text).hooks ?? {};
  } catch (error) {
    throw invalid(error.message);
  }
  for (const [key, value] of Object.entries(hooks)) {
    if (!HOOK_NAMES.includes(key)) throw invalid(`unknown hook "${key}"; use ${HOOK_NAMES.join(', ')}`);
    if (typeof value !== 'boolean') throw invalid(`"${key}" must be true or false`);
  }
  return hooks[name] ?? true;
}
