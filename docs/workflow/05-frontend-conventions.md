# Frontend Conventions

## Forms

See `03-developer-guide.md` for full form patterns.

### Quick Reference

- Use `Controller` from react-hook-form, NOT `form.register()`
- Wrap fields in shadcn `Field` component with `data-invalid={fieldState.invalid}`
- Use `aria-invalid={fieldState.invalid}` on inputs
- Error display: `{fieldState.invalid && <FieldError errors={[fieldState.error]} />}`

### Component File Location

- Feature forms: `app/(main)/[feature]/_components/[name]-form.tsx`
- Admin forms: `app/admin/[feature]/_components/[name]-form.tsx`

## Styling

- Tailwind CSS 4 for all styling
- Use `cn()` utility from `@/lib/utils` to merge classes
- No inline styles
- Mobile-first approach
- Use design tokens from `04-design-system.md`

## Accessibility

- All form inputs have associated labels
- Use semantic HTML (button for actions, anchor for links)
- Focus states visible: `focus-visible:ring-2`
- Color contrast meets WCAG AA
