import path from 'node:path';
import {applyChange, parsePatch} from './apply-patch.mjs';
import {readOptional} from './project.mjs';

function applyEdit(before, {old_string: oldText, new_string: newText, replace_all: all}) {
  if (!oldText || !before.includes(oldText)) return undefined; // The tool itself will reject this edit.
  return all ? before.split(oldText).join(newText) : before.replace(oldText, () => newText);
}

const isPatch = ({tool_name: tool}) => tool === 'apply_patch'; // Codex; Claude Code uses Edit and Write.

/** Lists the paths a tool call touches, without reading them. */
export function editedPaths(input) {
  if (isPatch(input)) return parsePatch(input.tool_input.command).flatMap(({file, movedTo}) => (movedTo ? [file, movedTo] : [file]));
  return [input.tool_input?.file_path].filter(Boolean);
}

function changesIn(input) {
  if (isPatch(input)) {
    return parsePatch(input.tool_input.command).map((change) => ({file: change.file, whole: change.kind !== 'Update', apply: (before) => applyChange(before, change)}));
  }
  const {tool_name: tool, tool_input: args} = input;
  return [{file: args.file_path, whole: tool === 'Write', apply: (before) => ({before, after: tool === 'Write' ? args.content : applyEdit(before, args)})}];
}

/** Lists the files a finished tool call wrote or deleted as a whole. */
export const replacedFiles = (input) =>
  changesIn(input).filter(({whole}) => whole).map(({file}) => path.resolve(input.cwd, file));

/** Describes pending edits to existing files: [{file, whole, before, after}]. */
export function pendingEdits(input) {
  return changesIn(input).flatMap(({file: name, whole, apply}) => {
    const file = path.resolve(input.cwd, name);
    const current = readOptional(file);
    const edit = current === undefined ? undefined : apply(current);
    return edit?.after === undefined ? [] : [{file, whole, ...edit}];
  });
}
