// Recognises commands that run tests, a build, or a type check.

const TASK = String.raw`(?:test|tests|check|build|typecheck|type-check|tsc|verify|e2e)(?:[:\-]\S+)?`;
const RUNNER = String.raw`(?:vitest|jest|mocha|ava|playwright|cypress|tsc|pytest|tox|nox|rspec|phpunit|mypy|pyright)`;
const VERIFICATION = [
  String.raw`(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?${TASK}`,
  String.raw`npm\s+t`,
  String.raw`(?:(?:npx|bunx|uvx)|(?:pnpm|yarn|npm)\s+exec|(?:uv|poetry|pipenv|hatch)\s+run|bundle\s+exec)\s+(?:--?\S+\s+)*(?:python3?\s+-m\s+)?${RUNNER}`,
  RUNNER,
  String.raw`(?:node|deno|bun)\s+(?:--)?test`,
  String.raw`python3?\s+-m\s+(?:pytest|unittest|mypy)`,
  String.raw`cargo\s+(?:test|t|check|build|clippy|nextest)`,
  String.raw`go\s+(?:test|build|vet)`,
  String.raw`(?:swift|dotnet|mix|flutter|dart|zig|bazel)\s+(?:test|build)`,
  String.raw`(?:make|just|task|rake)\s+(?:\S+\s+)*?${TASK}`,
  String.raw`(?:\./)?(?:gradlew?|mvnw?)\s+(?:\S+\s+)*?(?:test|check|build|verify|package)`,
  'xcodebuild',
].map((pattern) => new RegExp(String.raw`^(?:${pattern})(?=\s|$)`));

const PREFIX = /^(?:\w+=\S*|time|env|nice|command|exec)\s+/;
const SHELL_WRAPPER = /^(?:\S*\/)?(?:ba|z|da)?sh\s+-\w*c\s+(['"])([\s\S]*)\1$/;

// Splits on shell operators outside quotes, so quoted text is never a command.
export const splitCommands = (line) => line.match(/(?:"(?:\\.|[^"\\])*"|'[^']*'|\\.|[^;&|\n"'\\])+/g) ?? [];

export function stripPrefixes(command) {
  const stripped = command.replace(PREFIX, '');
  return stripped === command ? command : stripPrefixes(stripped);
}

export function isVerificationCommand(line) {
  return splitCommands(line).some((part) => {
    const command = stripPrefixes(part.trim().replace(/^[({]\s*/, ''));
    const wrapped = command.match(SHELL_WRAPPER);
    return wrapped ? isVerificationCommand(wrapped[2]) : VERIFICATION.some((pattern) => pattern.test(command));
  });
}
