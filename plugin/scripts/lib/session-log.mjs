// Append-only log per session. Appending keeps parallel hooks from overwriting
// each other. It stores event names, times, and hashes only: no code, commands, or paths.
import {createHash} from 'node:crypto';
import {appendFileSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const directory = () =>
  path.join(process.env.CLAUDE_PLUGIN_DATA ?? process.env.PLUGIN_DATA ?? path.join(tmpdir(), 'aiwiki-guide'), 'sessions');

export const digest = (text) => createHash('sha256').update(text).digest('hex').slice(0, 24);

const logFile = (sessionId) => path.join(directory(), `${digest(sessionId)}.jsonl`);

export function record(sessionId, event) {
  mkdirSync(directory(), {recursive: true});
  appendFileSync(logFile(sessionId), `${JSON.stringify({...event, at: Date.now()})}\n`);
}

export function readLog(sessionId) {
  try {
    return readFileSync(logFile(sessionId), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

export function removeOldLogs(now = Date.now()) {
  mkdirSync(directory(), {recursive: true});
  for (const name of readdirSync(directory())) {
    const file = path.join(directory(), name);
    if (now - statSync(file).mtimeMs > MAX_AGE_MS) rmSync(file, {force: true});
  }
}
