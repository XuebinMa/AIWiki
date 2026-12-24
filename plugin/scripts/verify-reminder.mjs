import {isVerificationCommand} from './lib/commands.mjs';
import {editedPaths} from './lib/edits.mjs';
import {keepGoing, runHook} from './lib/hook.mjs';
import {isInside, uncommittedFiles} from './lib/project.mjs';
import {readLog, record, removeOldLogs} from './lib/session-log.mjs';
import {changedSince, findStart, recordStart} from './lib/shell.mjs';
import {isCodeFile} from './lib/test-weakening.mjs';

const NOT_CODE = /\.(?:md|mdx|markdown|txt|rst|adoc|svg|png|jpe?g|gif|webp|pdf|csv|log)$/i;
const PROGRESS = ['edited', 'verified', 'reminded'];
const REMINDER =
  'Code changed after the last test, build, or type check, so the latest version is not verified. ' +
  'Run the check that covers this change now. If none exists or it cannot run here, tell the user plainly what is not verified and why.';

function commandChangedCode(input, root) {
  const start = findStart(input, 'started');
  if (!start) return false;
  // Commands also leave data files behind, so a new file must look like source code.
  return uncommittedFiles(root).some(({file, isNew}) => (isNew ? isCodeFile(file) : !NOT_CODE.test(file)) && changedSince(file, start.at));
}

function recordCommand(input, root) {
  // One command often edits and then tests, so a check in it counts for its own edits.
  if (isVerificationCommand(input.tool_input.command)) record(input.session_id, {type: 'verified'});
  else if (commandChangedCode(input, root)) record(input.session_id, {type: 'edited'});
}

function recordToolUse(input, root) {
  if (input.tool_name === 'Bash') return recordCommand(input, root);
  const changedCode = editedPaths(input).some((file) => isInside(root, file) && !NOT_CODE.test(file));
  if (changedCode) record(input.session_id, {type: 'edited'});
  return undefined;
}

// A running check or subagent will wake the session again; a dev server will not.
const isPendingWork = ({type, command = ''}) => type !== 'shell' || isVerificationCommand(command);

function remindOnStop(input) {
  removeOldLogs();
  if (input.stop_hook_active || input.background_tasks?.some(isPendingWork)) return undefined;
  const last = readLog(input.session_id).findLast(({type}) => PROGRESS.includes(type));
  if (last?.type !== 'edited') return undefined;
  record(input.session_id, {type: 'reminded'});
  return keepGoing(REMINDER);
}

runHook('verify-reminder', (input, root) => {
  if (input.hook_event_name === 'Stop') return remindOnStop(input);
  if (input.hook_event_name === 'PreToolUse') return void recordStart(input, 'started');
  return recordToolUse(input, root);
});
