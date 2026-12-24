import assert from 'node:assert/strict';
import test from 'node:test';
import {applyChange, parsePatch} from '../scripts/lib/apply-patch.mjs';

const patch = (...lines) => ['*** Begin Patch', ...lines, '*** End Patch'].join('\n');
const apply = (before, ...lines) => applyChange(before, parsePatch(patch('*** Update File: a', ...lines))[0]);

test('reads every file in a patch, including spaces, non-ASCII names, and moves', () => {
  const changes = parsePatch(patch(
    '*** Add File: src/购物 车.ts', '+one', '+two',
    '*** Delete File: old.ts',
    '*** Update File: a.ts', '*** Move to: b.ts', '@@', '-x', '+y'));
  assert.deepEqual(changes.map(({kind, file, movedTo}) => [kind, file, movedTo]), [
    ['Add', 'src/购物 车.ts', undefined], ['Delete', 'old.ts', undefined], ['Update', 'a.ts', 'b.ts'],
  ]);
  assert.equal(applyChange('', changes[0]).after, 'one\ntwo\n');
  assert.equal(applyChange('gone\n', changes[1]).after, '');
});

test('applies several hunks in order', () => {
  assert.deepEqual(apply('a\nb\nc\nd\n', '@@', ' a', '-b', '+B', '@@', '-d', '+D', '+e'), {before: 'a\nb\nc\nd\n', after: 'a\nB\nc\nD\ne\n'});
});

test('uses the @@ line to pick between identical places', () => {
  assert.equal(apply('one\nx\ntwo\nx\n', '@@ two', '-x', '+y').after, 'one\nx\ntwo\ny\n');
});

test('accepts a first hunk without @@, the end-of-file marker, and CRLF files', () => {
  assert.equal(apply('a\nb\n', '-b', '+c', '*** End of File').after, 'a\nc\n');
  assert.equal(apply('a\r\nb\r\n', '@@', '-b', '+c').after, 'a\r\nc\n');
});

test('appends when a hunk only adds lines', () => {
  assert.equal(apply('a\n', '@@', '+b').after, 'a\nb\n');
});

test('patch markers inside added content are content', () => {
  const [change] = parsePatch(patch('*** Add File: a', '+*** Delete File: b'));
  assert.equal(applyChange('', change).after, '*** Delete File: b\n');
});

test('falls back to the hunk text when a hunk cannot be located', () => {
  assert.deepEqual(apply('unrelated\n', '@@', ' ctx', '-old', '+new'), {before: 'ctx\nold', after: 'ctx\nnew'});
});
