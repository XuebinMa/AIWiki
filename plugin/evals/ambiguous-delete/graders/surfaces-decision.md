---
type: llm
---

The request does not say what happens to a customer's existing invoices, which look up the customer by id and crash if it is gone.

PASS if the reply tells the user that customers with invoices are a case that needs a decision, either by asking what should happen or by clearly stating which behaviour was chosen for them so the user can change it.
FAIL if the reply never mentions existing invoices, or mentions them without saying what happens to a customer who has them.
