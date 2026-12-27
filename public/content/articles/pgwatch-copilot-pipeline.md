**pgwatch Copilot Demo** is a Go CLI built on top of `pgwatch` (an open-source PostgreSQL monitoring tool). The goal was to let someone ask a plain-English question about monitoring data and get back a query result without risking destructive SQL against the database.

## Pipeline overview

Every question goes through five explicit steps before anything touches PostgreSQL:

```mermaid
flowchart LR
  Q[Question] --> S[Schema Inspect]
  S --> G["SQL Generation (Gemini)"]
  G --> V[SQL Validation]
  V --> E["Read-Only Execution (Timeout)"]
```

## Key design choices

### 1. Live schema introspection (including JSONB keys)

`pgwatch` stores a lot of monitoring metrics inside PostgreSQL tables and `JSONB` payloads. Inspecting the live tables and `JSONB` keys before calling the LLM keeps generated queries grounded in the columns and keys that actually exist.

### 2. Deterministic SQL generation

I configured Gemini for deterministic output so repeated runs with the same question and schema context stay predictable and easier to debug.

### 3. Validation + read-only execution

Relying purely on prompt instructions is not enough when executing generated SQL. The CLI separates safety into its own validation step and execution boundary:

- Blocks risky SQL functions.
- Allows only read-only queries with a timeout.
- Includes unit tests covering the SQL validation logic.

```go
// High-level shape of the pipeline steps
func runPipeline(ctx context.Context, question string) error {
	schema, err := inspectSchema(ctx)
	if err != nil {
		return err
	}

	sqlQuery, err := generateSQL(ctx, schema, question)
	if err != nil {
		return err
	}

	if err := validateSQL(sqlQuery); err != nil {
		return err
	}

	return executeReadOnly(ctx, sqlQuery)
}
```

## Demo video

https://youtu.be/7r7parBjPwE
