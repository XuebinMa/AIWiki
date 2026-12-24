import {readFileSync} from 'node:fs';
import {isHookEnabled, projectRoot} from './project.mjs';
import {digest, readLog, record} from './session-log.mjs';

// What a hook may return, kept independent of the host's JSON format.
export const confirm = (reason) => ({kind: 'confirm', reason});
export const inject = (context, warning) => ({kind: 'inject', context, warning});
export const keepGoing = (context) => ({kind: 'keepGoing', context});

function render(result, eventName) {
  if (!result) return {};
  const forEvent = (fields) => ({hookSpecificOutput: {hookEventName: eventName, ...fields}});
  if (result.kind === 'confirm') {
    return forEvent({permissionDecision: 'ask', permissionDecisionReason: result.reason});
  }
  return {
    ...(result.warning && {systemMessage: result.warning}),
    ...forEvent({additionalContext: result.context}),
  };
}

function warnOncePerSession(sessionId, message) {
  const event = {type: 'warned', id: digest(message)};
  if (sessionId) {
    if (readLog(sessionId).some(({type, id}) => type === event.type && id === event.id)) return {};
    record(sessionId, event);
  }
  return {systemMessage: message};
}

/** Runs a hook. A failure never blocks the user's work, and is never silent. */
export function runHook(name, handler) {
  let input = {};
  let output;
  try {
    input = JSON.parse(readFileSync(0, 'utf8'));
    const root = projectRoot(input.cwd);
    output = isHookEnabled(root, name) ? render(handler(input, root), input.hook_event_name) : {};
  } catch (error) {
    output = warnOncePerSession(input.session_id, `aiwiki-guide: ${name} did not run: ${error.message}`);
  }
  process.stdout.write(JSON.stringify(output));
}
