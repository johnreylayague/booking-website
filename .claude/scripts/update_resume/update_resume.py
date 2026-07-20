"""
Resume Update Script - 2026-06-27
Adds Junior Programmer position to Johnrey Layaque.docx
"""

from docx import Document
from docx.shared import Pt
from docx.oxml.ns import qn
from docx.oxml import OxmlElement


def make_pPr_indented():
    """Create paragraph properties with left indentation (720 twips) - for company/date"""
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


def make_pPr_bullet():
    """Create bullet paragraph properties (numId=4, 1080 twips indent) - for descriptions"""
    pPr = OxmlElement('w:pPr')
    numPr = OxmlElement('w:numPr')
    ilvl = OxmlElement('w:ilvl')
    ilvl.set(qn('w:val'), '0')
    numId_elem = OxmlElement('w:numId')
    numId_elem.set(qn('w:val'), '4')  # Description bullets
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


def make_pPr_title_bullet():
    """Create job title bullet properties (numId=5, bold) - for position titles"""
    pPr = OxmlElement('w:pPr')
    numPr = OxmlElement('w:numPr')
    ilvl = OxmlElement('w:ilvl')
    ilvl.set(qn('w:val'), '0')
    numId_elem = OxmlElement('w:numId')
    numId_elem.set(qn('w:val'), '5')  # Title bullets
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


def update_resume():
    doc = Document('Johnrey Layaque.docx')

    # Find positions
    positions = {}
    for i, para in enumerate(doc.paragraphs):
        text = para.text.strip()
        if "WORK EXPERIENCE" in text:
            positions['work_exp'] = i
        if "Freelance Web Developer" in text:
            positions['freelance'] = i

    # Remove existing entries between WORK EXPERIENCE and Freelance
    start = positions['work_exp'] + 1
    end = positions['freelance']
    indices_to_remove = list(range(start, end))
    indices_to_remove.reverse()
    for idx in indices_to_remove:
        try:
            para = doc.paragraphs[idx]
            para._element.getparent().remove(para._element)
        except:
            pass

    doc.save('Johnrey Layaque.docx')
    doc = Document('Johnrey Layaque.docx')

    # Find Freelance paragraph and its position in body
    freelance_idx = None
    for i, para in enumerate(doc.paragraphs):
        if "Freelance Web Developer" in para.text:
            freelance_idx = i
            break

    freelance_para = doc.paragraphs[freelance_idx]
    body = freelance_para._element.getparent()
    insert_pos = list(body).index(freelance_para._element)

    # Job descriptions to add
    new_items = [
        "Develop and maintain applications using PHP and MySQL",
        "Support and improve existing business systems (quotations, sales, deliveries, purchasing)",
        "Fix bugs and resolve issues to ensure system stability",
        "Implement new features based on provided tasks",
        "Use GitHub for code management and version control",
        "Test work to ensure system stability and reliability",
        "Coordinate with manager on daily tasks and priorities",
        "Code frontend using HTML, CSS, JavaScript, JQuery, and Tailwind CSS",
        "Implement frontend designs based on designer layouts and mockups",
        "Develop and maintain responsive web interfaces",
        "Willing to learn new technologies and study outside work hours",
        "Good problem-solving skills with strong attention to detail",
        "Experienced in working on existing systems (not only new projects)",
    ]

    # Create title paragraph
    title_p = OxmlElement('w:p')
    title_pPr = make_pPr_title_bullet()
    title_p.insert(0, title_pPr)
    title_r = OxmlElement('w:r')
    title_t = OxmlElement('w:t')
    title_t.text = "Junior Programmer"
    title_r.append(title_t)
    title_p.append(title_r)

    # Create company paragraph
    company_p = OxmlElement('w:p')
    company_pPr = make_pPr_indented()
    company_p.insert(0, company_pPr)
    company_r = OxmlElement('w:r')
    company_t = OxmlElement('w:t')
    company_t.text = "Crown Regency Hotels & Resorts"
    company_r.append(company_t)
    company_p.append(company_r)

    # Create date paragraph
    date_p = OxmlElement('w:p')
    date_pPr = make_pPr_indented()
    date_p.insert(0, date_pPr)
    date_r = OxmlElement('w:r')
    date_t = OxmlElement('w:t')
    date_t.text = "Feb 2025 - Current"
    date_r.append(date_t)
    date_p.append(date_r)

    # Create empty paragraph
    empty_p = OxmlElement('w:p')
    empty_r = OxmlElement('w:r')
    empty_t = OxmlElement('w:t')
    empty_t.text = ""
    empty_r.append(empty_t)
    empty_p.append(empty_r)

    # Create description paragraphs
    desc_paragraphs = []
    for text in new_items:
        desc_p = OxmlElement('w:p')
        desc_pPr = make_pPr_bullet()
        desc_p.insert(0, desc_pPr)
        desc_r = OxmlElement('w:r')
        desc_t = OxmlElement('w:t')
        desc_t.text = text
        desc_r.append(desc_t)
        desc_p.append(desc_r)
        desc_paragraphs.append(desc_p)

    # Insert in correct order using body.insert()
    # Order: Title, Company, Date, Empty, Desc1, Desc2, ..., DescN
    # Insert at same position - each insert shifts previous ones
    insert_pos = insert_pos  # Insert before Freelance

    # Insert descriptions first (in normal order - first desc closest to Freelance)
    for desc_p in desc_paragraphs:
        body.insert(insert_pos, desc_p)

    # Insert empty, date, company, title (each inserted shifts others)
    body.insert(insert_pos, empty_p)
    body.insert(insert_pos, date_p)
    body.insert(insert_pos, company_p)
    body.insert(insert_pos, title_p)

    doc.save('Johnrey Layaque.docx')
    print("Resume updated successfully!")


if __name__ == "__main__":
    update_resume()
