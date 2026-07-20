# Profile UI Simplify Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Simplify the Profile page by removing the read-only "Personal Information" Table section and renaming "Edit Profile" to "Personal Information" with the status badge displayed inline.

**Architecture:** Single task — modify `app/(main)/profile/page.tsx` to remove the Table card and move the status badge into the form card header.

**Tech Stack:** Next.js, shadcn/ui Badge

---

## Task 1: Simplify Profile Page UI

**Files:**
- Modify: `app/(main)/profile/page.tsx`

- [ ] **Step 1: Write the simplified page**

Replace the entire page content with:

```tsx
import { getProfile } from '@/lib/queries/profile';
import { ProfileForm } from './_components/profile-form';

export default async function ProfilePage() {
  const profile = await getProfile();
  const isActive = profile?.profileStatus?.name === 'active';

  return (
    <div className="container py-8">
      <h1 className="font-heading text-2xl font-bold">Profile</h1>

      <div className="mt-8 rounded-lg border bg-card p-6">
        <div className="flex items-center gap-3">
          <h2 className="font-heading text-lg font-semibold">Personal Information</h2>
          <span
            className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${
              isActive
                ? 'bg-green-100 text-green-800'
                : 'bg-red-100 text-red-800'
            }`}
          >
            {isActive ? 'Active' : 'Inactive'}
          </span>
        </div>
        <div className="mt-4">
          <ProfileForm initialData={profile} />
        </div>
      </div>
    </div>
  );
}
```

**Changes:**
- Remove Table, TableHeader, TableBody, TableRow, TableCell, TableHead imports
- Remove first card (lines 20-59 of original — the Table card)
- Remove second card wrapper div, keep h2 but rename "Edit Profile" → "Personal Information"
- Add `isActive` variable computed from `profile?.profileStatus?.name === 'active'`
- Add status badge next to the h2 title, inline with flex layout
- Remove `mt-6` on second card since it's now the first/only card

- [ ] **Step 2: Run TypeScript check**

```bash
npx tsc --noEmit --skipLibCheck app/\(main\)/profile/page.tsx
```
Expected: Module resolution errors only (single-file check), no actual type errors

- [ ] **Step 3: Verify build**

```bash
npm run build 2>&1 | tail -20
```
Expected: Build succeeds with no errors on the profile page

- [ ] **Step 4: Commit**

```bash
git add app/\(main\)/profile/page.tsx
git commit -m "$(cat <<'EOF'
refactor(profile): remove Table section, merge into single card with inline status

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>
EOF
)"
```

---

## Self-Review Checklist

- [ ] Spec coverage: Table removed, "Edit Profile" renamed to "Personal Information", status badge shown inline
- [ ] No placeholders: All code is concrete
- [ ] Type consistency: `profile?.profileStatus?.name` matches the query return type
- [ ] No unused imports remain after removing Table components
