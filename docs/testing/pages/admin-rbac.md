# Admin RBAC

**URL:** `/admin/rbac`

**Purpose:** Manage roles, permissions, groups, and users.

## Tabs

| Tab | Default | URL Param |
|-----|---------|-----------|
| Roles | Yes | (none — default) |
| Permissions | No | `?tab=permissions` |
| Groups | No | `?tab=groups` |
| Users | No | `?tab=users` |

## Tab Elements

### Roles Tab

| Element | Selector |
|---------|----------|
| Tab active | `page.getByRole('tab', { name: 'Roles' })` |
| Heading | `h1:has-text(/roles & permissions/i)` |
| System roles | `text=Administrator`, `text=Customer` |
| Add Role button | `page.getByRole('button', { name: /add role/i })` |

### Permissions Tab

| Element | Selector |
|---------|----------|
| Tab | `page.getByRole('tab', { name: 'Permissions' })` |
| Permission entries | `text=users.view` (example) |
| Add Permission button | `page.getByRole('button', { name: /add permission/i })` |

### Groups Tab

| Element | Selector |
|---------|----------|
| Tab | `page.getByRole('tab', { name: 'Groups' })` |
| System groups | `text=Administrators`, `text=Customers` |
| Add Group button | `page.getByRole('button', { name: /add group/i })` |

### Users Tab

| Element | Selector |
|---------|----------|
| Tab | `page.getByRole('tab', { name: 'Users' })` |
| User list | Table with users |
| Add User button | `page.getByRole('button', { name: /add user/i })` |

## Available Actions

1. **Switch tabs** — click tab, verify URL updates
2. **Create role** — Add Role form, submit, verify in table
3. **Create permission** — Add Permission form, submit, verify in table
4. **Create group** — Add Group form, submit, verify in table
5. **View users** — list of users with assignments

## Navigation

- **From:** Sidebar navigation

## Expected

- Default tab (Roles) active on load
- Tab switch updates URL
- System roles/groups visible
- Create dialogs open and close
- System entries not deletable

## Validation Checklist

- [ ] Page loads with Roles tab active
- [ ] Heading visible
- [ ] System roles visible (Administrator, Customer)
- [ ] Tab switch to Permissions works, URL updates
- [ ] Tab switch to Groups works, URL updates
- [ ] Tab switch to Users works, URL updates
- [ ] Invalid tab falls back to Roles
- [ ] No console errors
