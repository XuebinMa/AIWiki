import {statSync} from 'node:fs';
import path from 'node:path';
import {recordReply} from './lib/confirmation.mjs';
import {pendingEdits, replacedFiles} from './lib/edits.mjs';
import {confirm, runHook} from './lib/hook.mjs';
import {committedText, isInside, isRepository, readOptional} from './lib/project.mjs';
import {digest, readLog, record} from './lib/session-log.mjs';
import {filesReplacedBy} from './lib/shell.mjs';
import {changedBetweenTurns, resumeTurn} from './lib/turns.mjs';

const linesOf = (text) => text.split('\n').map((line) => line.trim()).filter(Boolean);

function lostLines(root, {file, before, after}) {
  const kept = new Set([...linesOf(after), ...linesOf(committedText(root, file) ?? '')]);
  return linesOf(before).filter((line) => !kept.has(line)).length;
}

function holdsUserWork(sessionId, file) {
  const id = digest(file);
  const marker = readLog(sessionId).findLast((event) => event.id === id && ['mixed', 'replaced'].includes(event.type));
  return marker?.type === 'mixed' || changedBetweenTurns(sessionId, file);
}

const isFile = (file) => statSync(file, {throwIfNoEntry: false})?.isFile() ?? false;

const targetsOf = (input) =>
  input.tool_name === 'Bash' ? filesReplacedBy(input.tool_input.command, input.cwd) : replacedFiles(input);

// The new content is only known when it is in the command, as in a heredoc. So a line counts as kept if the command has it.
const pendingCommand = (input, root) =>
  targetsOf(input).filter((file) => isInside(root, file) && isFile(file))
    .map((file) => ({file, whole: true, before: readOptional(file) ?? '', after: input.tool_input.command}));

function check(input, root) {
  if (!isRepository(root)) return undefined;
  const sessionId = input.session_id;
  const pending = input.tool_name === 'Bash' ? pendingCommand(input, root) : pendingEdits(input);
  const atRisk = pending.filter(({file}) => holdsUserWork(sessionId, file));
  resumeTurn(sessionId);
  // After a partial edit the file's time points to the AI, so remember whose lines are in it.
  for (const {file, whole} of atRisk) if (!whole) record(sessionId, {type: 'mixed', id: digest(file)});
  const findings = atRisk.filter(({whole}) => whole).map((edit) => ({...edit, lost: lostLines(root, edit)})).filter(({lost}) => lost > 0);
  if (findings.length === 0) return undefined;
  const list = findings.map(({file, lost}) => `${path.relative(root, file)}: ${lost} uncommitted ${lost === 1 ? 'line' : 'lines'}`).join('\n');
  return confirm(
    `This replaces or deletes a whole file that has changes the user made and git cannot restore.\n${list}\nLook at the diff first; a smaller edit may keep them.`,
    findings.map(({file, after}) => [file, after]),
  );
}

runHook('guard-overwrite', (input, root) => {
  const {hook_event_name: event, session_id: sessionId} = input;
  if (event === 'UserPromptSubmit') return void recordReply(sessionId);
  if (event === 'Stop') return void record(sessionId, {type: 'stopped'});
  if (event === 'PreToolUse') return check(input, root);
  for (const file of targetsOf(input)) record(sessionId, {type: 'replaced', id: digest(file)});
  return undefined;
});
