// Delta debugging against a known-good implementation. `isGood(candidateUnits)`
// builds those units with the candidate and all others with the oracle.

function split(units, parts) {
  const size = Math.ceil(units.length / parts);
  return Array.from({length: Math.ceil(units.length / size)}, (_, index) =>
    units.slice(index * size, (index + 1) * size));
}

function countingProbe(isGood) {
  const seen = new Map();
  return {
    fails(units) {
      const key = JSON.stringify([...units].sort());
      if (!seen.has(key)) seen.set(key, !isGood(units));
      return seen.get(key);
    },
    builds: () => seen.size,
  };
}

/** Returns a minimal failing set: moving any one unit back to the oracle makes it pass. */
export function findFailingUnits(allUnits, isGood) {
  const probe = countingProbe(isGood);
  if (probe.fails([])) throw new Error('The all-oracle build fails: fix the oracle or the check first.');
  if (!probe.fails(allUnits)) return {units: [], builds: probe.builds()};

  let suspects = [...allUnits];
  let parts = 2;
  while (suspects.length > 1) {
    const chunks = split(suspects, parts);
    const complements = chunks.map((chunk) => suspects.filter((unit) => !chunk.includes(unit)));
    const chunk = chunks.find(probe.fails);
    const complement = chunk ? undefined : complements.find(probe.fails);
    if (chunk) {
      suspects = chunk;
      parts = 2;
    } else if (complement) {
      suspects = complement;
      parts = Math.max(parts - 1, 2);
    } else if (parts < suspects.length) {
      parts = Math.min(parts * 2, suspects.length);
    } else {
      break;
    }
  }
  return {units: suspects, builds: probe.builds()};
}
