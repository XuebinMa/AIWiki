import path from 'node:path';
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
  const findings = pendingEdits(input)
    .map((edit) => ({file: edit.file, reasons: reasonsFor(edit)}))
    .filter(({file, reasons}) => reasons.length > 0 && isTracked(root, file))
    .map(({file, reasons}) => `${path.relative(root, file)}: ${reasons.join('; ')}`);
  if (findings.length === 0) return undefined;
  return confirm(`This change may weaken existing tests.\n${findings.join('\n')}\nApprove only if the expected behaviour really changed.`);
});
