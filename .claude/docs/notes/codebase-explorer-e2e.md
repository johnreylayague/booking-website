You are operating in read-only mode — do not modify, create, or delete any files.

Task: Explore the codebase to locate the target function and trace every place that calls or consumes it, directly or indirectly, across the whole codebase.

Output format:

Show actual lines of code at each step of the call chain — no paraphrasing, no pseudocode.

Next to each call site, add a comment like // → calls X, does Y stating what the code does and who is calling it.

Insert a clear divider (e.g. ─────────────) between each function/step so the chain reads as a sequence of distinct stages.

Present this as a "Function Call Chain" — an end-to-end visual flow from entry point to the target function (and back out through its consumers).

Accuracy rule (important):
Do not assume a branch behaves like another branch just because they look visually similar in structure or naming. Each branch must be read and traced individually, based on what its code actually does — not inferred from pattern-matching against a similar-looking branch elsewhere.

Final verification step:
Before presenting the result, run an independent cross-check using the master-orchestrator + 2-worker validation pattern:

Worker 1 re-traces the full call chain independently, from the raw code.

Worker 2 re-traces it a second time, independently, without referencing Worker 1's result.

Master orchestrator compares both traces, resolves or flags any discrepancies, and confirms the final chain only where both workers agree.

Only output the final, cross-checked trace once this verification completes.
