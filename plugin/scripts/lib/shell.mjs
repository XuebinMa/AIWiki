// Hooks see a shell command as text, not as an edit. These helpers read which
// files it replaces, or compare the working tree before and after it.
import {statSync} from 'node:fs';
import path from 'node:path';
import {splitCommands, stripPrefixes} from './commands.mjs';
import {digest, readLog, record} from './session-log.mjs';

const WORD = String.raw`(?:"[^"$\x60]*"|'[^']*'|[^\s;&|<>()"'$\x60*?])+(?=[\s;&|<>()]|$)`;
const HEREDOC = /<<-?[ \t]*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n[ \t]*\2(?=\n|$)/g;
// Quoted text comes first, so an ">" inside it is skipped.
const REDIRECT = new RegExp(String.raw`"(?:\\.|[^"\\])*"|'[^']*'|>>|>&|=>|>\|?[ \t]*(${WORD})`, 'g');
const LEADING_CD = new RegExp(String.raw`^\s*cd\s+(${WORD})\s*(?:&&|;|\n)`);

const unquote = (word) => word.replace(/["']/g, '');

function argumentsOf(command) {
  const [name, ...words] = stripPrefixes(command.trim().replace(/^sudo\s+/, '')).match(/(?:"[^"]*"|'[^']*'|[^\s"'])+/g) ?? [];
  const isReplacing = name === 'rm' || (name === 'tee' && !words.some((word) => /^(?:-\w*a|--append)/.test(word)));
  return isReplacing ? words.filter((word) => !word.startsWith('-') && new RegExp(`^${WORD}$`).test(word)) : [];
}

/** Lists the files a command overwrites with ">" or tee, or deletes with rm. Misses anything a script does. */
export function filesReplacedBy(command, cwd) {
  const code = command.replace(HEREDOC, '$3');
  const directory = path.resolve(cwd, unquote(code.match(LEADING_CD)?.[1] ?? '.'));
  const redirected = [...code.matchAll(REDIRECT)].flatMap(([, target]) => (target ? [target] : []));
  const named = splitCommands(code).flatMap(argumentsOf);
  return [...redirected, ...named].map((word) => path.resolve(directory, unquote(word)));
}

const callId = ({tool_use_id: id}) => digest(id ?? '');

/** Notes the state before a command, to compare with after it. */
export const recordStart = (input, type, state = {}) => record(input.session_id, {type, id: callId(input), ...state});

export const findStart = (input, type) =>
  readLog(input.session_id).findLast((event) => event.type === type && event.id === callId(input));

/** True if the file exists and changed at or after the given time. */
export function changedSince(file, time) {
  const changedAt = statSync(file, {throwIfNoEntry: false})?.ctimeMs;
  return changedAt !== undefined && Math.floor(changedAt) >= time;
}
