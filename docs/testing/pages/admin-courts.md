# Admin Manage Courts

**URL:** `/admin/courts`

**Purpose:** CRUD operations for sports courts.

## Elements

| Element | Selector |
|---------|----------|
| Page heading | `h1:has-text('Manage Courts')` |
| Add Court button | `button:has-text('Add Court')` |
| Search input | Search input in toolbar |
| Courts table | `table` |
| Pagination | Pagination controls |

## Add Court Dialog

| Element | Selector |
|---------|----------|
| Dialog | Appears after clicking Add Court |
| Name input | `input[name="name"]` |
| Submit button | `button:has-text(/add court/i)` |

## Table Actions

| Action | Selector |
|--------|---------|
| Edit | Edit icon/button in row actions |
| Delete | Delete icon/button in row actions |

## Available Actions

1. **Add Court** — click Add Court, fill form, submit
2. **Edit Court** — click edit on row, modify, save
3. **Delete Court** — click delete, confirm
4. **Search** — type in search input, verify filtered results
5. **Paginate** — use pagination controls

## Navigation

- **From:** Sidebar navigation

## Expected

- Heading visible
- Table with court rows
- Add Court dialog opens and closes
- Edit dialog opens pre-filled
- Delete confirmation dialog

## Validation Checklist

- [ ] Page loads with heading
- [ ] Courts table visible
- [ ] Add Court button opens dialog
- [ ] Form submission creates new court row
- [ ] Edit updates existing row
- [ ] Delete removes row after confirmation
- [ ] Search filters table results
- [ ] Pagination works
- [ ] No console errors
