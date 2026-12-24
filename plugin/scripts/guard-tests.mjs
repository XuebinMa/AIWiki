import path from 'node:path';
import {recordReply} from './lib/confirmation.mjs';
import {pendingEdits} from './lib/edits.mjs';
import {confirm, runHook} from './lib/hook.mjs';
import {isTracked} from './lib/project.mjs';
import {findWeakening, isSnapshotFile, isTestFile} from './lib/test-weakening.mjs';

const hasInlineRustTests = (file, source) => file.endsWith('.rs') && source.includes('#[test]');

function reasonsFor({file, before, after}) {
  if (before === after) return [];
  if (isSnapshotFile(file)) return ['a snapshot is edited directly instead of being regenerated'];
  return isTestFile(file) || hasInlineRustTests(file, before) ? findWeakening(file, before, after) : [];
}

runHook('guard-tests', (input, root) => {
  if (input.hook_event_name === 'UserPromptSubmit') return void recordReply(input.session_id); // Codex only
  const findings = pendingEdits(input)
    .map((edit) => ({...edit, reasons: reasonsFor(edit)}))
    .filter(({file, reasons}) => reasons.length > 0 && isTracked(root, file));
  if (findings.length === 0) return undefined;
  const list = findings.map(({file, reasons}) => `${path.relative(root, file)}: ${reasons.join('; ')}`).join('\n');
  return confirm(
    `This change may weaken existing tests.\n${list}\nApprove only if the expected behaviour really changed.`,
    findings.map(({file, after}) => [file, after]),
  );
});
