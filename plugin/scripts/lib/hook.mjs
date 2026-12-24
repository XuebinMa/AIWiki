import {readFileSync} from 'node:fs';
import {refuseUntilReply} from './confirmation.mjs';
import {isCodex} from './host.mjs';
import {isHookEnabled, projectRoot} from './project.mjs';
import {digest, readLog, record} from './session-log.mjs';

// What a hook may return, kept independent of the host's JSON format.
// `change` identifies what is being confirmed; only its hash is stored.
export const confirm = (reason, change) => ({kind: 'confirm', reason, change});
export const inject = (context, warning) => ({kind: 'inject', context, warning});
export const keepGoing = (context) => ({kind: 'keepGoing', context});

function renderConfirm(result, sessionId, forEvent) {
  const [permissionDecision, reason] = isCodex ? ['deny', refuseUntilReply(sessionId, result)] : ['ask', result.reason];
  return reason ? forEvent({permissionDecision, permissionDecisionReason: reason}) : {};
}

function render(result, {hook_event_name: eventName, session_id: sessionId}) {
  if (!result) return {};
  const forEvent = (fields) => ({hookSpecificOutput: {hookEventName: eventName, ...fields}});
  if (result.kind === 'confirm') return renderConfirm(result, sessionId, forEvent);
  if (result.kind === 'keepGoing' && isCodex) return {decision: 'block', reason: result.context};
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
    output = isHookEnabled(root, name) ? render(handler(input, root), input) : {};
  } catch (error) {
    output = warnOncePerSession(input.session_id, `aiwiki-guide: ${name} did not run: ${error.message}`);
  }
  process.stdout.write(JSON.stringify(output));
}
