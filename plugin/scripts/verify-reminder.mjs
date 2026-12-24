import {isVerificationCommand} from './lib/commands.mjs';
import {editedPaths} from './lib/edits.mjs';
import {keepGoing, runHook} from './lib/hook.mjs';
import {isInside} from './lib/project.mjs';
import {readLog, record, removeOldLogs} from './lib/session-log.mjs';

const NOT_CODE = /\.(?:md|mdx|markdown|txt|rst|adoc|svg|png|jpe?g|gif|webp|pdf|csv|log)$/i;
const PROGRESS = ['edited', 'verified', 'reminded'];
const REMINDER =
  'Code changed after the last test, build, or type check, so the latest version is not verified. ' +
  'Run the check that covers this change now. If none exists or it cannot run here, tell the user plainly what is not verified and why.';

function recordToolUse(input, root) {
  if (input.tool_name === 'Bash') {
    if (isVerificationCommand(input.tool_input.command)) record(input.session_id, {type: 'verified'});
    return;
  }
  const changedCode = editedPaths(input).some((file) => isInside(root, file) && !NOT_CODE.test(file));
  if (changedCode) record(input.session_id, {type: 'edited'});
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

runHook('verify-reminder', (input, root) =>
  input.hook_event_name === 'Stop' ? remindOnStop(input) : recordToolUse(input, root));
