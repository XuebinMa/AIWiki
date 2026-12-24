#!/usr/bin/env node
// SessionStart hook: re-inject saved constraints after Claude Code compacts.
// Usage: node reinject.mjs <constraints-file>   (hook input arrives on stdin)
import {readFileSync} from 'node:fs';

// Documented cap for additionalContext. Longer text is moved to a file that
// the model is not asked to read, so exceeding it would lose rules quietly.
const MAX_CONTEXT_CHARS = 10_000;
const HEADING = 'Standing constraints saved by the user before compaction. They still apply:\n\n';

function readHookInput() {
  try {
    return JSON.parse(readFileSync(0, 'utf8'));
  } catch (error) {
    throw new Error(`Cannot parse hook input: ${error.message}`);
  }
}

function loadContext(file) {
  if (!file) throw new Error('no constraints file was given');
  const constraints = readFileSync(file, 'utf8').trim();
  if (!constraints) throw new Error(`${file} is empty`);
  const context = HEADING + constraints;
  if (context.length > MAX_CONTEXT_CHARS) {
    throw new Error(`${file} needs ${context.length} characters; the cap is ${MAX_CONTEXT_CHARS}`);
  }
  return context;
}

const sessionStart = (additionalContext) => ({
  hookSpecificOutput: {hookEventName: 'SessionStart', additionalContext},
});

// SessionStart cannot block, so a failure has to be visible to both sides.
function restore(file) {
  try {
    return sessionStart(loadContext(file));
  } catch (error) {
    const warning = `Saved constraints were NOT restored: ${error.message}.`;
    return {
      systemMessage: warning,
      ...sessionStart(`${warning} Ask the user to restate them before any irreversible action.`),
    };
  }
}

try {
  const {source} = readHookInput();
  const output = source === 'compact' ? restore(process.argv[2]) : {};
  process.stdout.write(JSON.stringify(output));
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
