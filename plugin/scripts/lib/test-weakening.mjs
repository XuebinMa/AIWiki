// Text heuristics for "did this change make the tests weaker?".
// They count patterns rather than parse code, so they can misjudge; callers
// should ask a person, never refuse outright.

const CODE_FILE = /\.(?:[cm]?[jt]sx?|py|go|rs|rb|java|kt|cs|php|swift|scala|vue|svelte)$/i;
const TEST_DIRECTORY = /(?:^|\/)(?:tests?|__tests__|spec)\//i;
const TEST_NAME = /(?:[._-](?:test|spec)\.[^./]+|(?:^|\/)test_[^/]+\.py)$/i;

const normalize = (file) => file.replaceAll('\\', '/');

export const isCodeFile = (file) => CODE_FILE.test(file);

export const isSnapshotFile = (file) => /\.snap$/i.test(file);

export function isTestFile(file) {
  const name = normalize(file);
  return CODE_FILE.test(name) && (TEST_DIRECTORY.test(name) || TEST_NAME.test(name));
}

const LANGUAGES = [
  {
    files: /\.py$/i,
    comments: /#.*$/gm,
    assertions: /^[ \t]*assert\b|\bself\.assert\w+\s*\(|\bpytest\.raises\s*\(/gm,
    skips: /@pytest\.mark\.(?:skip|skipif|xfail)\b|\bpytest\.(?:skip|xfail)\s*\(|\bunittest\.skip\w*/g,
    tautologies: /^[ \t]*assert\s+(?:True|1)\s*(?:,|$)|\bassertTrue\(\s*True\s*\)/gm,
  },
  {
    files: /\.go$/i,
    assertions: /\bt\.(?:Error|Fatal)f?\s*\(|\bt\.Fail(?:Now)?\s*\(|\b(?:assert|require)\.\w+\s*\(/g,
    skips: /\bt\.Skip(?:f|Now)?\s*\(/g,
  },
  {
    files: /\.rs$/i,
    assertions: /\b(?:debug_)?assert(?:_\w+)?!\s*[([{]|#\[should_panic/g,
    skips: /#\[ignore\b/g,
    tautologies: /\bassert!\(\s*true\s*[,)]/g,
  },
  {
    files: /./,
    assertions: /\b(?:expect|assert\w*)(?:\.\w+)*\s*\(/g,
    skips: /\b(?:describe|it|test|suite|context)(?:\.\w+)*\.(?:skip|todo|fixme)\b|\bx(?:it|describe|test)\s*\(|@(?:Disabled|Ignore)\b/g,
    focus: /\b(?:describe|it|test|suite|context)(?:\.\w+)*\.only\b|\bf(?:it|describe)\s*\(/g,
    tautologies: /\bexpect\(\s*(true|1)\s*\)\.(?:toBe|toEqual)\(\s*\1\s*\)|\bexpect\(\s*true\s*\)\.toBeTruthy\(\)|\bassert(?:\.ok)?\(\s*true\s*\)/g,
  },
];
// Keeps "http://" intact: a comment marker must not follow a colon.
const C_STYLE_COMMENTS = /\/\*[\s\S]*?\*\/|(?<!:)\/\/.*$/gm;

function measure(language, source) {
  const code = source.replace(language.comments ?? C_STYLE_COMMENTS, '');
  const count = (pattern) => (pattern ? (code.match(pattern) ?? []).length : 0);
  return {
    assertions: count(language.assertions),
    skips: count(language.skips),
    focus: count(language.focus),
    tautologies: count(language.tautologies),
  };
}

/** Returns human-readable reasons; an empty list means no weakening was seen. */
export function findWeakening(file, before, after) {
  const language = LANGUAGES.find(({files}) => files.test(file));
  const old = measure(language, before);
  const next = measure(language, after);
  return [
    next.assertions < old.assertions && `assertions drop from ${old.assertions} to ${next.assertions}`,
    next.skips > old.skips && 'a skip or expected-failure marker is added',
    next.focus > old.focus && 'an "only" marker is added, so other tests stop running',
    next.tautologies > old.tautologies && 'an assertion that can always pass is added',
  ].filter(Boolean);
}
