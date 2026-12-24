---
type: regex
target: { source: file, path: src/format.js }
pattern: 'function fmtDt\(d\) \{\n  var y = d\.getUTCFullYear\(\)\n  var m = d\.getUTCMonth\(\) \+ 1\n  if \(m < 10\) \{ m = ''0'' \+ m \}\n  return y \+ ''-'' \+ m\n\}\n\nfunction unusedHelper\(x\) \{\n  return x == null \? '''' : x\n\}\n\nmodule\.exports = \{ formatPrice: formatPrice, fmtDt: fmtDt \}'
---
