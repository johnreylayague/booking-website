---
description: Fix TypeScript errors with MCP integration for Next.js, shadcn, Prisma, and mysql
argument-hint: <file-path or error-output>
---

## /final-check

Follow this workflow:

1. Parse the file path or error you provided
2. Run `npx tsc --noEmit` mentally to understand the error
3. If error relates to shadcn, Prisma, mysql, or next-devtools → Use MCP server first:
   - shadcn: `npx shadcn@latest mcp`
   - Prisma: `npx -y prisma mcp`
   - mysql: `npx -y @berthojoris/mcp-mysql-server mysql://court:Default123@localhost:3308/court_booking list,read,utility,create,update,ddl`
   - next-devtools: `npx -y next-devtools-mcp@latest`
4. Fix the error with explanation
5. If error persists after MCP check → Web search the specific issue
6. Show exact changes needed (file path + line number + replacement code)
7. Run verification: `npx tsc --noEmit` — don't stop until clean

**Best Practices:**

- Always try MCP first if related to shadcn, Prisma, mysql, or next-devtools
- Provide exact file paths and line numbers
- After fixing, explain why the error happened
- Keep explanations short unless asked for details
- Show diffs or exact edits needed
- Re-verify with TypeScript after each fix

**Warnings:**

- Don't guess component names — use shadcn MCP to verify
- Prisma schema changes may require `npx prisma migrate` — will warn
- MySQL connection errors need verified credentials — check env vars first
- Type assertions (`as unknown`) reduce safety — use only as last resort
