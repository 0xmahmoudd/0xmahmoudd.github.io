In **MockAPIs**, one of the resource list endpoints became slow as soon as I tested it with a realistic dataset (`10,000` records).

## What went wrong

Pagination was originally happening in memory: the API fetched all rows from PostgreSQL first, then sliced the requested page inside .NET.

```csharp
// Before: loads every row into memory before slicing
var allRows = await db.Resources
    .AsNoTracking()
    .ToListAsync();

var pageItems = allRows
    .Skip((page - 1) * pageSize)
    .Take(pageSize)
    .ToList();
```

That meant every request pulled the entire table over the wire just to return a single page.

## Moving pagination to PostgreSQL

The fix was pushing `OrderBy`, `Skip`, and `Take` down to the database query before materializing the list:

```mermaid
flowchart LR
  A[HTTP Request] --> B[EF Core Queryable]
  B --> C["PostgreSQL (ORDER BY / LIMIT / OFFSET)"]
  C --> D[Single Page]
  D --> E[JSON Response]
```

```csharp
// After: PostgreSQL slices the page before sending rows back
var pageItems = await db.Resources
    .AsNoTracking()
    .OrderBy(r => r.Id)
    .Skip((page - 1) * pageSize)
    .Take(pageSize)
    .ToListAsync();
```

When using `Skip` and `Take` with EF Core, keeping `.AsNoTracking()` on read-only endpoints avoids unnecessary change-tracker overhead, and pairing it with an explicit `.OrderBy(...)` keeps page ordering deterministic.

## What changed in k6

Testing against `10K` records with `50` concurrent users in `k6`:

- **Latency:** dropped from `859ms` to `13.5ms` (**98.4%** lower).
- **Throughput:** increased by roughly **80%**.

The main takeaway is simple: always confirm that pagination and filtering execute in SQL instead of slipping into in-memory evaluation.
