// Two-sided mutation check for an acceptance suite.
// equivalent mutant: looks different, behaves the same -> every check must pass
// faulty mutant:     looks right, behaves wrongly      -> at least one must fail

function failedChecks(suite, implementation) {
  return Object.entries(suite).flatMap(([name, check]) => {
    try {
      check(implementation);
      return [];
    } catch (error) {
      return [{name, message: error.message}];
    }
  });
}

export function calibrate({reference, mutants, suite}) {
  for (const kind of ['equivalent', 'faulty']) {
    if (!mutants.some((mutant) => mutant.kind === kind)) throw new Error(`Add at least one ${kind} mutant.`);
  }
  const broken = failedChecks(suite, reference);
  if (broken.length > 0) throw new Error(`The reference fails its own suite: ${broken[0].name}: ${broken[0].message}`);

  const results = mutants.map(({name, kind, create}) => ({name, kind, failed: failedChecks(suite, create)}));
  return {
    tooStrict: results
      .filter(({kind, failed}) => kind === 'equivalent' && failed.length > 0)
      .map(({name, failed}) => ({mutant: name, checks: failed.map((check) => check.name)})),
    tooLoose: results
      .filter(({kind, failed}) => kind === 'faulty' && failed.length === 0)
      .map(({name}) => name),
  };
}
