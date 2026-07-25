---
name: crosscheck
description: >
  Master-Orchestrator + 2-Worker validation pattern for verifying code execution traces,
  call chains, and logic flows against actual source code. Two independent workers trace
  the same context separately, master compares results, and re-runs workers until consensus
  is reached. Only outputs verified traces grounded in actual codebase artifacts with
  full iteration history showing the path to agreement.
---

# Crosscheck Skill: Independent Dual Verification

Use this skill whenever you need to verify a code execution trace, call chain, API flow, or logic sequence against actual source code with guaranteed independent dual-validation.

## Trigger Phrases

- `/crosscheck` — formal invocation
- "verify this call chain"
- "cross-check this execution path"
- "validate this against the actual code"
- "trace this independently"

## Workflow

```
INPUT: Context to verify + Actual source code/codebase
  ↓
[CONSENSUS LOOP - Repeats until agreement]
  ↓
  ├─→ WORKER 1: Independent trace through actual code
  │    └─ References real files, line numbers, functions
  │
  ├─→ WORKER 2: Independent trace (isolated from Worker 1)
  │    └─ References real files, line numbers, functions
  │
  └─→ MASTER ORCHESTRATOR: Compare both traces
       ├─ Do they match? YES → Output final result
       └─ Do they match? NO → Re-run both workers (Iteration N+1)
```

## Worker Responsibilities

### Worker 1: First Independent Trace

1. **Read actual source code** from provided codebase/files
2. **Trace the path** step-by-step through real functions, classes, imports
3. **Reference actual code artifacts**:
   - File paths
   - Line numbers
   - Exact function/method names
   - Actual imports and dependencies
4. **For each step, document**:
   - What function/code was called
   - What file it came from
   - What parameters were passed
   - What the return/result was
5. **When uncertain**: Say `"don't know"` or `"not found in codebase"` — never guess
6. **Output**: Structured trace with explicit line-by-line breakdown

### Worker 2: Second Independent Trace

1. **Receive ONLY the original context** (not Worker 1's result)
2. **Perform identical process** as Worker 1
3. **Trace independently** without reference to Worker 1's findings
4. **Same rigor**: line numbers, actual code, explicit references
5. **When uncertain**: Say `"don't know"` or `"not found in codebase"`
6. **Output**: Structured trace with explicit line-by-line breakdown

## Master Orchestrator Responsibilities

### Comparison Phase

1. **Align both traces** step-by-step
2. **For each step**, check:
   - Do both workers agree on the function/file?
   - Do both workers agree on the line numbers?
   - Do both workers agree on the parameters and results?
3. **Mark status**:
   - ✓ MATCH — both agree completely
   - ⚠ DIVERGE — different findings
   - ? UNKNOWN — one or both said "don't know"

### Consensus Decision

- **All steps match?** → Proceed to final output
- **Any divergence?** → Flag for re-run
- **Re-run**: Both workers trace again from scratch, still isolated from each other

### Iteration Loop

Repeat until:
- Worker 1 and Worker 2 produce **identical traces**, OR
- Both workers independently say **"don't know"** for the same steps

## Output Format

### Final Output (Master Only)

```
FINAL VERIFIED TRACE
════════════════════════════════════════════════════════════════════════

Step 1: [Function Name] → [File Path : Line Number]
  Input: [actual parameters]
  Output: [actual result]
  ✓ VERIFIED BY BOTH WORKERS

Step 2: [Function Name] → [File Path : Line Number]
  Input: [actual parameters]
  Output: [actual result]
  ✓ VERIFIED BY BOTH WORKERS

[... all steps that matched ...]

════════════════════════════════════════════════════════════════════════

ITERATION HISTORY (How We Got Here)
════════════════════════════════════════════════════════════════════════

ITERATION 1:
───────────────────────────────────────────────────────────────────────
Worker 1 Trace:
  Step 1: [finding]
  Step 2: [finding]
  
Worker 2 Trace:
  Step 1: [finding]
  Step 2: [finding]

Discrepancy Detected:
  - Step 2: Worker 1 found X, Worker 2 found Y
  
Status: DIVERGE → Re-running both workers...

ITERATION 2:
───────────────────────────────────────────────────────────────────────
Worker 1 Trace:
  Step 1: [finding]
  Step 2: [finding]
  
Worker 2 Trace:
  Step 1: [finding]
  Step 2: [finding]

Status: MATCH ✓ → Consensus reached

════════════════════════════════════════════════════════════════════════

SUMMARY
  • Converged in 2 iterations
  • All steps grounded in actual source code
  • No speculative reasoning used
```

## Key Rules

1. **Source of Truth**: Only actual code matters. No guessing, no "probably", no "likely"
2. **Worker Isolation**: Workers are never shown each other's results, even across iterations
3. **Explicit References**: Every step must cite actual file paths, line numbers, function names
4. **Honest "Don't Know"**: If code path doesn't exist or can't be verified, say so explicitly
5. **No Speculation**: Never fill gaps with assumptions. Only output what's in the codebase
6. **Iteration Transparency**: Show the actual disagreements and how consensus was reached
7. **Master Only Output**: Only the master presents the final result

## When to Use

- ✓ Verifying API call chains against real API code
- ✓ Tracing execution flow through actual codebase
- ✓ Validating middleware/decorator stacks
- ✓ Checking function call sequences
- ✓ Confirming data transformation pipelines
- ✗ Not for architecture design or "what should this do"
- ✗ Not for abstract reasoning without source code

## Example Invocation

```
/crosscheck

Context to verify:
User service → auth middleware → database connection

Codebase:
[paste actual source files or directory structure]

Run independent dual verification with consensus loop.
```

---

**Output only final verified traces that have been independently validated by both workers.**
