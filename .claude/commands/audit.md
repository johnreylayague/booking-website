show audit findings
Before creating a new function, check if an existing function is already used elsewhere in the codebase and can be reused. If it can, recommend using the existing function instead of creating a duplicate.
Don't create wrapper functions when an existing function already does exactly what you need. Import and use the existing function directly.
Each .tsx file should contain exactly one React component.
Don't write if statements as one-liners. Always use {} braces, even when the condition has only one statement.

<!--
I understand it as:

> **Don't write `if` statements as one-liners. Always use `{}` braces, even when the condition has only one statement.**

### ❌ Avoid

```ts
if (user) return user.name;
```

### ✅ Prefer

```ts
if (user) {
  return user.name;
}
```

Also applies to other one-line conditions:

```ts
if (isLoading) {
  setLoading(true);
}
```

Basically: **Every `if` statement should use opening and closing braces.** -->
