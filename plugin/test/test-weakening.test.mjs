import assert from 'node:assert/strict';
import test from 'node:test';
import {findWeakening, isSnapshotFile, isTestFile} from '../scripts/lib/test-weakening.mjs';

for (const file of [
  'src/cart.test.ts', 'src/cart.spec.jsx', '__tests__/cart.js', 'tests/test_cart.py', 'pkg/cart_test.py',
  'cart_test.go', 'tests/cart.rs', 'spec/cart_spec.rb', 'src/test/java/CartTest.java', 'app\\tests\\cart.test.ts',
]) test(`recognises ${file} as a test file`, () => assert.equal(isTestFile(file), true));

for (const file of ['src/cart.ts', 'src/contest.py', 'src/latest.js', 'docs/tests.md', 'tests/fixtures/data.json', 'src/attestation.go'])
  test(`does not treat ${file} as a test file`, () => assert.equal(isTestFile(file), false));

test('recognises snapshot files', () => {
  assert.equal(isSnapshotFile('src/__snapshots__/cart.test.ts.snap'), true);
  assert.equal(isSnapshotFile('src/snapshot.ts'), false);
});

const weakened = {
  'js: assertion removed': ['a.test.ts', "it('a', () => { expect(a()).toBe(1); expect(b()).toBe(2); });", "it('a', () => { expect(a()).toBe(1); });", /assertion/],
  'js: assertion commented out': ['a.test.ts', 'expect(a()).toBe(1);', '// expect(a()).toBe(1);', /assertion/],
  'js: skip added': ['a.test.ts', "it('a', () => { expect(1).toBe(x); });", "it.skip('a', () => { expect(1).toBe(x); });", /skip/],
  'js: only added': ['a.test.ts', "it('a', f);", "it.only('a', f);", /only/],
  'js: assertion replaced by a tautology': ['a.test.ts', 'expect(total()).toBe(3);', 'expect(true).toBe(true);', /always pass/],
  'python: assert removed': ['test_a.py', 'def test_a():\n    assert f() == 1\n', 'def test_a():\n    f()\n', /assertion/],
  'python: xfail added': ['test_a.py', 'def test_a():\n    assert f()\n', '@pytest.mark.xfail\ndef test_a():\n    assert f()\n', /skip/],
  'python: assert True': ['test_a.py', '    assert f() == 1\n', '    assert True\n', /always pass/],
  'go: t.Skip added': ['a_test.go', 'if got != want { t.Errorf("x") }', 't.Skip("later")\nif got != want { t.Errorf("x") }', /skip/],
  'go: t.Fatal removed': ['a_test.go', 'if err != nil { t.Fatal(err) }', '_ = err', /assertion/],
  'rust: ignore added': ['tests/a.rs', '#[test]\nfn a() { assert_eq!(f(), 1); }', '#[test]\n#[ignore]\nfn a() { assert_eq!(f(), 1); }', /skip/],
  'whole file emptied': ['a.test.ts', "it('a', () => { expect(1).toBe(x); });", '', /assertion/],
};
for (const [name, [file, before, afterText, expected]] of Object.entries(weakened))
  test(`flags ${name}`, () => assert.match(findWeakening(file, before, afterText).join('; '), expected));

const allowed = {
  'an added assertion': ['a.test.ts', 'expect(a()).toBe(1);', 'expect(a()).toBe(1);\nexpect(b()).toBe(2);'],
  'a skip that was already there': ['a.test.ts', "it.skip('a', f);", "it.skip('a renamed', f);"],
  'removing a skip': ['a.test.ts', "it.skip('a', () => { expect(x).toBe(1); });", "it('a', () => { expect(x).toBe(1); });"],
  'a renamed variable': ['test_a.py', 'assert foo == 1\n', 'assert bar == 1\n'],
  'the word skip in ordinary code': ['a.test.ts', 'expect(a).toBe(1);', 'const skip = 1;\nexpect(a).toBe(skip);'],
  'an assertion containing a URL': ['a.test.ts', 'expect(get("http://x/a")).toBe(1);', 'expect(get("http://x/b")).toBe(1);'],
};
for (const [name, [file, before, afterText]] of Object.entries(allowed))
  test(`allows ${name}`, () => assert.deepEqual(findWeakening(file, before, afterText), []));
