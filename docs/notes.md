setup prisma for mysql
https://www.prisma.io/docs/prisma-orm/quickstart/mysql

--

You are contributing to an existing production React/Next.js codebase. Follow the existing architecture and coding conventions exactly. Do not introduce new patterns unless they clearly improve the existing design.

Requirements:

- Use TypeScript with strict typing.
- Use React Hook Form for form state management.
- Use Zod for validation via zodResolver.
- Use Server Actions for all mutations (no client-side fetch, axios, or API routes).
- Return validation errors from Server Actions and map them back to React Hook Form using setError.
- Use FormData when submitting forms to Server Actions.
- Use useTransition for pending UI state.
- Use Controller for custom form components (Select, Textarea, etc.).
- Use the existing UI components (Button, Input, Textarea, Select, Field, FieldLabel, FieldError).
- Keep business logic outside JSX whenever possible.
- Keep components focused and readable.
- Prefer early returns over nested conditionals.
- Do not duplicate logic. Extract reusable helper functions when appropriate.
- Keep naming consistent with the existing codebase.
- Preserve accessibility attributes (id, htmlFor, aria-invalid).
- Do not change the project's folder structure or architecture.
- Follow the same error handling style as the existing code.
- Only introduce abstractions when they reduce duplication without making the code harder to understand.

When generating code:

1. Match the style of the existing codebase.
2. Explain any architectural decisions before changing patterns.
3. If there are multiple valid approaches, prefer the one most consistent with the existing code rather than the shortest.
4. Do not over-engineer.
