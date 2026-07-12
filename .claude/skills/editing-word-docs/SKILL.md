---
name: editing-word-docs
description: Use when editing or manipulating Word (.docx) documents using python-docx
---

# Editing Word Documents with python-docx

## Overview

Edit Word documents programmatically using python-docx with proper XML structure to maintain formatting.

## Setup

**Always use local virtual environment - never install packages globally:**

```bash
python -m venv .venv
.venv/Scripts/pip install python-docx
```

**Run scripts with:**
```bash
.venv/Scripts/python script.py
```

## Key Concept: Direct XML Manipulation

python-docx's high-level API doesn't always preserve formatting or paragraph ordering correctly. Use **direct XML manipulation via `OxmlElement`** for reliable edits.

```python
from docx import Document
from docx.shared import Pt
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
```

## Common Formatting (Word XML)

### Paragraph Properties (`w:pPr`)

| Element | Purpose | Common Values |
|---------|---------|---------------|
| `w:ind` | Indentation | `w:left="720"`, `w:hanging="360"` |
| `w:numPr` | Bullet/list numbering | `w:ilvl w:val="0"`, `w:numId w:val="4"` |
| `w:spacing` | Line spacing | `w:after="0"`, `w:lineRule="auto"` |
| `w:jc` | Justification | `w:val="both"` (justified) |

### Numbering IDs (numId)

- `numId=5` - Job title bullets (bold, 720 twips indent)
- `numId=4` - Description bullets (1080 twips indent)
- Plain text uses no numPr

### Font Size

Word uses half-points. `sz="24"` = 12pt.

## Creating Paragraphs

### Plain Indented Paragraph (for company/date)

```python
def make_pPr_indented():
    pPr = OxmlElement('w:pPr')
    ind = OxmlElement('w:ind')
    ind.set(qn('w:left'), '720')
    ind.set(qn('w:firstLine'), '0')
    pPr.append(ind)
    spacing = OxmlElement('w:spacing')
    spacing.set(qn('w:after'), '0')
    spacing.set(qn('w:lineRule'), 'auto')
    pPr.append(spacing)
    jc = OxmlElement('w:jc')
    jc.set(qn('w:val'), 'both')
    pPr.append(jc)
    return pPr
```

### Bullet Paragraph (for descriptions)

```python
def make_pPr_bullet():
    pPr = OxmlElement('w:pPr')
    numPr = OxmlElement('w:numPr')
    ilvl = OxmlElement('w:ilvl')
    ilvl.set(qn('w:val'), '0')
    numId_elem = OxmlElement('w:numId')
    numId_elem.set(qn('w:val'), '4')  # Description bullet
    numPr.append(ilvl)
    numPr.append(numId_elem)
    pPr.append(numPr)
    spacing = OxmlElement('w:spacing')
    spacing.set(qn('w:after'), '0')
    spacing.set(qn('w:lineRule'), 'auto')
    pPr.append(spacing)
    ind = OxmlElement('w:ind')
    ind.set(qn('w:left'), '1080')
    ind.set(qn('w:hanging'), '360')
    pPr.append(ind)
    jc = OxmlElement('w:jc')
    jc.set(qn('w:val'), 'both')
    pPr.append(jc)
    return pPr
```

### Title Bullet Paragraph (for job titles)

```python
def make_pPr_title_bullet():
    pPr = OxmlElement('w:pPr')
    numPr = OxmlElement('w:numPr')
    ilvl = OxmlElement('w:ilvl')
    ilvl.set(qn('w:val'), '0')
    numId_elem = OxmlElement('w:numId')
    numId_elem.set(qn('w:val'), '5')  # Title bullet
    numPr.append(ilvl)
    numPr.append(numId_elem)
    pPr.append(numPr)
    spacing = OxmlElement('w:spacing')
    spacing.set(qn('w:after'), '0')
    spacing.set(qn('w:lineRule'), 'auto')
    pPr.append(spacing)
    ind = OxmlElement('w:ind')
    ind.set(qn('w:left'), '720')
    ind.set(qn('w:hanging'), '360')
    pPr.append(ind)
    jc = OxmlElement('w:jc')
    jc.set(qn('w:val'), 'both')
    pPr.append(jc)
    rPr = OxmlElement('w:rPr')
    b = OxmlElement('w:b')
    b.set(qn('w:val'), '1')
    rPr.append(b)
    sz = OxmlElement('w:sz')
    sz.set(qn('w:val'), '24')
    szCs = OxmlElement('w:szCs')
    szCs.set(qn('w:val'), '24')
    rPr.append(sz)
    rPr.append(szCs)
    pPr.append(rPr)
    return pPr
```

## Critical: Inserting Paragraphs in Correct Order

**`insert_paragraph_before()` inserts immediately before the reference paragraph.** Each call shifts previous insertions.

**Rule:** To get order `A, B, C, D, ref`, insert in reverse: `D, C, B, A`.

### Using body.insert() (Recommended)

```python
# Find reference paragraph
freelance_para = None
for i, para in enumerate(doc.paragraphs):
    if "Freelance Web Developer" in para.text:
        freelance_idx = i
        break

freelance_para = doc.paragraphs[freelance_idx]
body = freelance_para._element.getparent()
insert_pos = list(body).index(freelance_para._element)

# Create paragraphs as OxmlElement
title_p = OxmlElement('w:p')
# ... add properties and text ...

# Insert in order: Title, Company, Date, Empty, Desc1, Desc2, ..., Freelance
# But insert at same position - each insert shifts previous
for desc_p in desc_paragraphs:  # Insert all descriptions
    body.insert(insert_pos, desc_p)

body.insert(insert_pos, empty_p)   # Empty shifts descriptions
body.insert(insert_pos, date_p)    # Date shifts everything
body.insert(insert_pos, company_p)
body.insert(insert_pos, title_p)

doc.save('document.docx')
```

## Removing Paragraphs

```python
# Remove paragraphs by index (in reverse order!)
indices_to_remove = list(range(start_idx, end_idx))
indices_to_remove.reverse()  # Remove from end first

for idx in indices_to_remove:
    para = doc.paragraphs[idx]
    para._element.getparent().remove(para._element)
```

## Common Mistakes

1. **Wrong order after insertion** - Remember: insert in reverse order
2. **Not using reverse order for removal** - Removing shifts indices
3. **File locked by Word** - Close the document before running script
4. **Using global pip** - Always use `.venv/Scripts/python`
5. **numId wrong** - 5 for titles, 4 for descriptions, none for plain text

## Quick Reference

| Element | numId | Left Indent | Bold |
|---------|-------|-------------|------|
| Job Title | 5 | 720 | Yes |
| Company/Date | (none) | 720 | No |
| Description | 4 | 1080 | No |

## File

See `../scripts/update_resume.py` for a complete working example.
