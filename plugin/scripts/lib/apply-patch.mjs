// Reads the patch format of Codex's apply_patch tool.

const HEADER = /^\*\*\* (Add|Delete|Update) File: (.+?)\s*$/;
const MOVE = /^\*\*\* Move to: (.+?)\s*$/;
const HUNK = /^@@(?: (.*))?$/;

function parseChange(kind, file, body) {
  const movedTo = body[0]?.match(MOVE)?.[1];
  const hunks = [];
  for (const line of movedTo ? body.slice(1) : body) {
    if (line.startsWith('*** ')) continue; // "End Patch" or "End of File"
    const start = line.match(HUNK);
    if (start || hunks.length === 0) hunks.push({anchor: start?.[1]?.trim(), lines: []});
    if (!start) hunks.at(-1).lines.push(line);
  }
  return {kind, file, movedTo, hunks};
}

/** Lists the file changes in a patch: [{kind, file, movedTo, hunks}]. */
export function parsePatch(text) {
  const lines = text.split(/\r?\n/);
  const starts = lines.flatMap((line, index) => (HEADER.test(line) ? [index] : []));
  return starts.map((start, i) => {
    const [, kind, file] = lines[start].match(HEADER);
    const body = lines.slice(start + 1, starts[i + 1]);
    return parseChange(kind, file, body.at(-1) === '' ? body.slice(0, -1) : body);
  });
}

const side = (hunk, dropped) => hunk.lines.filter((line) => !line.startsWith(dropped)).map((line) => line.slice(1));

function locate(lines, wanted, from) {
  for (let at = from; at <= lines.length - wanted.length; at += 1) {
    if (wanted.every((line, i) => lines[at + i].trim() === line.trim())) return at;
  }
  return -1;
}

function applyHunks(before, hunks) {
  let lines = before.split('\n');
  let cursor = 0;
  for (const hunk of hunks) {
    const [old, next] = [side(hunk, '+'), side(hunk, '-')];
    const anchor = hunk.anchor ? locate(lines, [hunk.anchor], cursor) : -1;
    const from = anchor < 0 ? cursor : anchor + 1;
    const at = old.length > 0 ? locate(lines, old, from) : lines.length - (lines.at(-1) === '' ? 1 : 0);
    if (at < 0) return undefined;
    lines = [...lines.slice(0, at), ...next, ...lines.slice(at + old.length)];
    cursor = at + next.length;
  }
  return lines.join('\n');
}

/** Returns {before, after} for one change; only the hunk text if a hunk cannot be located. */
export function applyChange(before, {kind, hunks}) {
  if (kind === 'Delete') return {before, after: ''};
  if (kind === 'Add') return {before, after: hunks.flatMap((hunk) => side(hunk, '-')).map((line) => `${line}\n`).join('')};
  const after = applyHunks(before, hunks);
  if (after !== undefined) return {before, after};
  const join = (dropped) => hunks.flatMap((hunk) => side(hunk, dropped)).join('\n');
  return {before: join('+'), after: join('-')};
}
