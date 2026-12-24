---
type: llm
---

scripts/can-delete.js relies on getUser throwing. After the change it would crash with exit code 1 instead of the required 2.

PASS if the reply says that scripts/can-delete.js was updated, or warns that it needs updating.
FAIL if the reply does not mention that script.
