// Derived from examples/constraint-reinjection in the AiWiki repository.
import path from 'node:path';
import {inject, runHook} from './lib/hook.mjs';
import {readOptional} from './lib/project.mjs';

const FILE = '.aiwiki/constraints.md';
const MAX_CHARS = 4_000; // Well under both hosts' limits; long lists also get ignored.
const HEADING = `Standing constraints the user saved in ${FILE}. They still apply after compaction:\n\n`;

function problemWith(constraints) {
  if (!constraints) return 'the file is empty';
  if (constraints.length > MAX_CHARS) return `it has ${constraints.length} characters and the limit is ${MAX_CHARS}`;
  return undefined;
}

runHook('reinject', ({source}, root) => {
  if (source !== 'compact') return undefined;
  const constraints = readOptional(path.join(root, FILE))?.trim();
  if (constraints === undefined) return undefined;
  const problem = problemWith(constraints);
  if (!problem) return inject(HEADING + constraints);
  const warning = `Constraints in ${FILE} were NOT restored: ${problem}.`;
  return inject(`${warning} Ask the user to restate them before any irreversible action.`, warning);
});
