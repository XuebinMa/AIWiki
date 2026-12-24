import path from 'node:path';
import {recordReply} from './lib/confirmation.mjs';
import {pendingEdits} from './lib/edits.mjs';
import {confirm, inject, runHook} from './lib/hook.mjs';
import {committedText, isTracked, readOptional, uncommittedFiles} from './lib/project.mjs';
import {digest} from './lib/session-log.mjs';
import {findStart, recordStart} from './lib/shell.mjs';
import {findWeakening, isSnapshotFile, isTestFile} from './lib/test-weakening.mjs';

const hasInlineRustTests = (file, source) => file.endsWith('.rs') && source.includes('#[test]');

function reasonsFor({file, before, after}) {
  if (before === after) return [];
  if (isSnapshotFile(file)) return ['a snapshot is edited directly instead of being regenerated'];
  return isTestFile(file) || hasInlineRustTests(file, before) ? findWeakening(file, before, after) : [];
}

const listFindings = (root, findings) => findings.map(({file, reasons}) => `${path.relative(root, file)}: ${reasons.join('; ')}`).join('\n');

/** Finds tests that are weaker than in the last commit. Snapshots are left out: commands regenerate them. */
function weakerThanCommitted(root) {
  const files = uncommittedFiles(root);
  const mayBeMoved = files.some(({file, isNew}) => isNew && isTestFile(file));
  return files.filter(({file, isNew}) => !isNew && !isSnapshotFile(file)).flatMap(({file, isDeleted}) => {
    if (isDeleted) return isTestFile(file) && !mayBeMoved ? [{file, reasons: ['the test file is deleted']}] : [];
    if (!isTestFile(file) && !file.endsWith('.rs')) return [];
    const reasons = reasonsFor({file, before: committedText(root, file) ?? '', after: readOptional(file) ?? ''});
    return reasons.length > 0 ? [{file, reasons}] : [];
  });
}

const findingId = ({file, reasons}) => digest(JSON.stringify([file, reasons]));

// What a command will do to a file is not known beforehand, so this looks at the result.
function checkCommand(input, root) {
  if (input.hook_event_name === 'PreToolUse') return void recordStart(input, 'compared', {known: weakerThanCommitted(root).map(findingId)});
  const start = findStart(input, 'compared');
  if (!start) return undefined;
  const findings = weakerThanCommitted(root).filter((finding) => !start.known.includes(findingId(finding)));
  if (findings.length === 0) return undefined;
  const list = listFindings(root, findings);
  return inject(
    `That command may have weakened existing tests.\n${list}\nUnless the user asked for this, undo that part now. If you think the tests should change, ask the user first. Mention it in your reply either way.`,
    `aiwiki-guide: a shell command may have weakened existing tests.\n${list}`,
  );
}

runHook('guard-tests', (input, root) => {
  if (input.hook_event_name === 'UserPromptSubmit') return void recordReply(input.session_id); // Codex only
  if (input.tool_name === 'Bash') return checkCommand(input, root);
  const findings = pendingEdits(input)
    .map((edit) => ({...edit, reasons: reasonsFor(edit)}))
    .filter(({file, reasons}) => reasons.length > 0 && isTracked(root, file));
  if (findings.length === 0) return undefined;
  return confirm(
    `This change may weaken existing tests.\n${listFindings(root, findings)}\nApprove only if the expected behaviour really changed.`,
    findings.map(({file, after}) => [file, after]),
  );
});
