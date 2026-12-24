import path from 'node:path';
import {readOptional} from './project.mjs';

function applyEdit(before, {old_string: oldText, new_string: newText, replace_all: all}) {
  if (!oldText || !before.includes(oldText)) return undefined; // The tool itself will reject this edit.
  return all ? before.split(oldText).join(newText) : before.replace(oldText, () => newText);
}

/** Lists the paths a tool call touches, without reading them. */
export const editedPaths = ({tool_input: input}) => [input?.file_path].filter(Boolean);

/** Describes a pending edit as whole-file contents: [{file, before, after}]. */
export function pendingEdits({tool_name: tool, tool_input: input, cwd}) {
  const file = path.resolve(cwd, input.file_path);
  const before = readOptional(file);
  if (before === undefined) return [];
  const after = tool === 'Write' ? input.content : applyEdit(before, input);
  return after === undefined ? [] : [{file, before, after}];
}
