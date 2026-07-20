---
name: mcp-mysql
description: Use when working with MySQL databases, tables, schemas, or any database operations
---

# MCP MySQL

## Overview

Use MCP MySQL tools for all database operations. Always connect first before querying.

## Quick Reference

| Operation | Tool |
|-----------|------|
| Test connection | `mcp__mysql__test_connection` |
| List databases | `mcp__mysql__list_databases` |
| List tables | `mcp__mysql__list_tables` |
| Read schema | `mcp__mysql__read_table_schema` |
| Read records | `mcp__mysql__read_records` |
| Run SELECT | `mcp__mysql__run_select_query` |
| Insert record | `mcp__mysql__create_record` |
| Update records | `mcp__mysql__update_record` |
| Delete records | (use `run_select_query` with DELETE) |
| Create table | `mcp__mysql__create_table` |
| Alter table | `mcp__mysql__alter_table` |
| Drop table | `mcp__mysql__drop_table` |
| Get DB summary | `mcp__mysql__get_database_summary` |
| Find tables | `mcp__mysql__find_tables_by_keyword` |
| Analyze query | `mcp__mysql__analyze_query` |

## Workflow

1. **Connect** - Tools auto-connect using configured host/port/user
2. **Discover** - Use `list_tables`, `get_database_summary`, or `find_tables_by_keyword`
3. **Inspect** - Use `read_table_schema` or `describe_connection` to verify target
4. **Query** - Use appropriate tool for the operation

## Common Patterns

**Inspect before modifying:**
```javascript
// Always check current state first
mcp__mysql__read_table_schema({ table_name: "users" })
mcp__mysql__describe_connection()
```

**Safe queries:**
```javascript
// Use analyze_query before running expensive queries
mcp__mysql__analyze_query({ query: "SELECT * FROM large_table WHERE..." })

// Use dry_run for write operations
mcp__mysql__run_select_query({ query: "...", dry_run: true })
```

**Filtering reads:**
```javascript
mcp__mysql__read_records({
  table_name: "users",
  filters: [{ field: "active", operator: "eq", value: true }],
  pagination: { page: 1, limit: 50 },
  sorting: { field: "created_at", direction: "desc" }
})
```
