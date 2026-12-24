// Codex hooks cannot prompt the user. Instead a change is refused until the
// user has sent a message after being asked. That proves the user replied, not
// that they agreed. turn_id is no substitute: subagents get their own.
import {digest, readLog, record} from './session-log.mjs';

const HOW_TO_ASK =
  'Not applied yet. Tell the user which test would become weaker and why, ask the user whether to go ahead, and end your turn. ' +
  'Do not reach the same result another way. If they agree, submit exactly the same change again.';

export const recordReply = (sessionId) => record(sessionId, {type: 'replied'});

/** Returns the refusal to show, or undefined once the user has replied. */
export function refuseUntilReply(sessionId, {reason, change}) {
  const id = digest(JSON.stringify(change));
  const log = readLog(sessionId);
  const asked = log.findIndex((event) => event.type === 'asked' && event.id === id);
  if (asked >= 0 && log.slice(asked).some(({type}) => type === 'replied')) return undefined;
  if (asked < 0) record(sessionId, {type: 'asked', id});
  return `${reason}\n${HOW_TO_ASK}`;
}
