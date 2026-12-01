"""
Audit log export for the admin Logs page: builds Excel (.xlsx) and PDF files.

The builders here are plain functions. They take rows that are already filtered
and converted to Philippine time, plus a `meta` dict describing the export, and
return the file as bytes. The view in views.py handles permissions and queries.

Row dict keys:  email, role, action_type, description, local_dt (naive datetime)
Meta dict keys: date_from, date_to (date or None), filters (list of (label, value)),
                generated_by (str), generated_at (naive datetime),
                exported (int), matching (int), limit (int)
"""
from collections import Counter
from io import BytesIO
from xml.sax.saxutils import escape

INSTITUTION = 'Lyceum of the Philippines University – Cavite'
REPORT_TITLE = 'ALAM System — Audit Log Report'
COLUMNS = ['Email', 'Date', 'Time', 'User', 'Action', 'Description']

# Keep in sync with frontend/src/components/ActionBadge.jsx
ACTION_LABELS = {
    'ADD_ITEM': 'Add Item',
    'SUBMIT_REPORT': 'Submit Report',
    'APPROVE_REPORT': 'Approve Report',
    'CANCEL_REPORT': 'Cancel Report',
    'DELETE_REPORT': 'Delete Report',
    'CLAIM_ITEM': 'Claim Item',
    'UPDATE_STATUS': 'Update Status',
    'DELETE_ITEM': 'Delete Item',
    'RETURN_REPORT': 'Return to Reports',
    'RESTORE_ITEM': 'Restore Item',
    'AUTO_DELETE_REPORT': 'Auto-Deleted Report',
    'AUTO_ARCHIVE': 'Auto-Archived',
    'BULK_DELETE': 'Bulk Delete',
    'SEND_SUPPORT': 'Support Message',
    'SUBMIT_TICKET': 'Support Ticket',
    'EDIT_PROFILE': 'Edit Profile',
    'ACTIVATE_ACCOUNT': 'Account Activated',
    'RESET_PASSWORD': 'Password Reset',
    'EXPORT_LOGS': 'Export Logs',
    'EDIT_REPORT': 'Edit Report',
    'EDIT_DESCRIPTION': 'Edit Description',
}
ROLE_LABELS = {'ADMIN': 'Admin', 'STUDENT': 'Student', 'STAFF': 'Staff', 'GUEST': 'Guest', 'SYSTEM': 'System'}


def action_label(code):
    return ACTION_LABELS.get(code) or (code or '').replace('_', ' ').title()


def role_label(code):
    return ROLE_LABELS.get(code) or (code or '')


def fmt_date(dt):
    return dt.strftime('%d/%m/%Y')


def fmt_time(dt):
    return dt.strftime('%I:%M %p').lstrip('0')


def date_range_text(meta):
    start, end = meta.get('date_from'), meta.get('date_to')
    if start and end:
        return f'{start.isoformat()} to {end.isoformat()}'
    if start:
        return f'From {start.isoformat()}'
    if end:
        return f'Up to {end.isoformat()}'
    return 'All dates'


def filters_text(meta):
    parts = [f'{label}: {value}' for label, value in meta.get('filters', [])]
    return '; '.join(parts) if parts else 'None'


def exported_text(meta):
    exported, matching, limit = meta['exported'], meta['matching'], meta['limit']
    if matching > exported:
        return f'{exported} (the most recent {limit} of {matching} matching entries)'
    return f'{exported} (all matching entries)'


def build_filename(meta, extension):
    start, end = meta.get('date_from'), meta.get('date_to')
    if start and end:
        span = f'{start.isoformat()}_to_{end.isoformat()}'
    elif start:
        span = f'from_{start.isoformat()}'
    elif end:
        span = f'until_{end.isoformat()}'
    else:
        span = 'all_dates'
    return f'ALAM_Audit_Logs_{span}.{extension}'


# ---------------------------------------------------------------- Excel ----

def build_xlsx(rows, meta):
    from openpyxl import Workbook
    from openpyxl.cell.cell import ILLEGAL_CHARACTERS_RE
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter

    maroon = PatternFill('solid', fgColor='AF0000')
    header_font = Font(bold=True, color='FFFFFF')
    thin = Side(style='thin', color='D1D5DB')
    border = Border(bottom=thin)
    top_wrap = Alignment(vertical='top', wrap_text=True)
    top = Alignment(vertical='top')

    def put_text(ws, row, col, value):
        # Text cells are stored as plain text so nothing typed by a user can run as a formula.
        cell = ws.cell(row=row, column=col, value=ILLEGAL_CHARACTERS_RE.sub('', str(value or '')))
        cell.data_type = 's'
        return cell

    wb = Workbook()

    # Sheet 1: the log entries
    ws = wb.active
    ws.title = 'Logs'
    for col, title in enumerate(COLUMNS, start=1):
        cell = ws.cell(row=1, column=col, value=title)
        cell.fill, cell.font = maroon, header_font
        cell.alignment = Alignment(vertical='center')
    for r, row in enumerate(rows, start=2):
        put_text(ws, r, 1, row['email']).alignment = top
        date_cell = ws.cell(row=r, column=2, value=row['local_dt'].date())
        date_cell.number_format, date_cell.alignment = 'dd/mm/yyyy', top
        time_cell = ws.cell(row=r, column=3, value=row['local_dt'].time().replace(microsecond=0))
        time_cell.number_format, time_cell.alignment = 'h:mm AM/PM', top
        put_text(ws, r, 4, role_label(row['role'])).alignment = top
        put_text(ws, r, 5, action_label(row['action_type'])).alignment = top
        put_text(ws, r, 6, row['description']).alignment = top_wrap
        for col in range(1, len(COLUMNS) + 1):
            ws.cell(row=r, column=col).border = border
    for col, width in enumerate([34, 12, 11, 10, 22, 90], start=1):
        ws.column_dimensions[get_column_letter(col)].width = width
    ws.freeze_panes = 'A2'
    ws.auto_filter.ref = f'A1:{get_column_letter(len(COLUMNS))}{max(len(rows) + 1, 1)}'

    # Sheet 2: summary of the export
    ss = wb.create_sheet('Summary')
    ss['A1'] = REPORT_TITLE
    ss['A1'].font = Font(bold=True, size=14)
    ss['A2'] = INSTITUTION
    ss['A2'].font = Font(italic=True, color='6B7280')
    details = [
        ('Date range', date_range_text(meta)),
        ('Filters', filters_text(meta)),
        ('Entries exported', exported_text(meta)),
        ('Generated by', meta['generated_by']),
        ('Generated at', f"{fmt_date(meta['generated_at'])} {fmt_time(meta['generated_at'])} (Philippine time)"),
    ]
    r = 4
    for label, value in details:
        ss.cell(row=r, column=1, value=label).font = Font(bold=True)
        put_text(ss, r, 2, value).alignment = top_wrap
        r += 1

    def count_table(start_row, title, counter, label_fn):
        ss.cell(row=start_row, column=1, value=title).font = Font(bold=True, size=12)
        for col, heading in enumerate(['Type', 'Entries'], start=1):
            cell = ss.cell(row=start_row + 1, column=col, value=heading)
            cell.fill, cell.font = maroon, header_font
        row_no = start_row + 2
        for code, count in counter.most_common():
            put_text(ss, row_no, 1, label_fn(code))
            ss.cell(row=row_no, column=2, value=count)
            row_no += 1
        return row_no

    r = count_table(r + 1, 'Entries by action', Counter(row['action_type'] for row in rows), action_label)
    count_table(r + 1, 'Entries by user role', Counter(row['role'] for row in rows), role_label)
    ss.column_dimensions['A'].width = 24
    ss.column_dimensions['B'].width = 70

    buffer = BytesIO()
    wb.save(buffer)
    return buffer.getvalue()


# ------------------------------------------------------------------ PDF ----

def build_pdf(rows, meta):
    from reportlab.lib import colors
    from reportlab.lib.enums import TA_LEFT
    from reportlab.lib.pagesizes import A4, landscape
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.pdfgen import canvas
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    maroon = colors.HexColor('#AF0000')
    grey = colors.HexColor('#6B7280')
    page_w, page_h = landscape(A4)
    margin = 36

    footer_left = f"ALAM System · Audit Log Report · Generated {fmt_date(meta['generated_at'])} {fmt_time(meta['generated_at'])}"

    class NumberedCanvas(canvas.Canvas):
        """Draws 'Page X of Y' once the total page count is known."""
        def __init__(self, *args, **kwargs):
            super().__init__(*args, **kwargs)
            self._pages = []

        def showPage(self):
            self._pages.append(dict(self.__dict__))
            self._startPage()

        def save(self):
            total = len(self._pages)
            for state in self._pages:
                self.__dict__.update(state)
                self.setFont('Helvetica', 7.5)
                self.setFillColor(grey)
                self.drawString(margin, 22, footer_left)
                self.drawRightString(page_w - margin, 22, f'Page {self._pageNumber} of {total}')
                super().showPage()
            super().save()

    institution = ParagraphStyle('inst', fontName='Helvetica', fontSize=9, textColor=grey, leading=12)
    title = ParagraphStyle('title', fontName='Helvetica-Bold', fontSize=16, leading=20, spaceAfter=6)
    meta_label = ParagraphStyle('ml', fontName='Helvetica-Bold', fontSize=8.5, leading=11)
    meta_value = ParagraphStyle('mv', fontName='Helvetica', fontSize=8.5, leading=11)
    head = ParagraphStyle('head', fontName='Helvetica-Bold', fontSize=8, leading=10, textColor=colors.white)
    cell = ParagraphStyle('cell', fontName='Helvetica', fontSize=7.5, leading=9.5, alignment=TA_LEFT)
    cell_bold = ParagraphStyle('cellb', parent=cell, fontName='Helvetica-Bold')

    def p(text, style):
        return Paragraph(escape(str(text or '')), style)

    story = [p(INSTITUTION, institution), p(REPORT_TITLE, title)]
    details = [
        ('Date range', date_range_text(meta)),
        ('Filters', filters_text(meta)),
        ('Entries exported', exported_text(meta)),
        ('Generated by', f"{meta['generated_by']} on {fmt_date(meta['generated_at'])} at {fmt_time(meta['generated_at'])} (Philippine time)"),
    ]
    meta_table = Table([[p(k, meta_label), p(v, meta_value)] for k, v in details], colWidths=[95, page_w - 2 * margin - 95])
    meta_table.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
        ('TOPPADDING', (0, 0), (-1, -1), 1),
    ]))
    story += [meta_table, Spacer(1, 12)]

    data = [[p(c, head) for c in COLUMNS]]
    for row in rows:
        dt = row['local_dt']
        data.append([
            p(row['email'], cell),
            p(fmt_date(dt), cell),
            p(fmt_time(dt), cell),
            p(role_label(row['role']), cell),
            p(action_label(row['action_type']), cell_bold),
            p(row['description'], cell),
        ])
    usable = page_w - 2 * margin  # 770pt on A4 landscape
    widths = [150, 54, 50, 46, 88]
    widths.append(usable - sum(widths))
    table = Table(data, colWidths=widths, repeatRows=1)
    style = [
        ('BACKGROUND', (0, 0), (-1, 0), maroon),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LINEBELOW', (0, 0), (-1, -1), 0.4, colors.HexColor('#E5E7EB')),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
    ]
    for i in range(2, len(data), 2):
        style.append(('BACKGROUND', (0, i), (-1, i), colors.HexColor('#F9FAFB')))
    table.setStyle(TableStyle(style))
    story.append(table)

    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=(page_w, page_h),
        leftMargin=margin, rightMargin=margin, topMargin=margin, bottomMargin=44,
        title=REPORT_TITLE, author=meta['generated_by'], subject=INSTITUTION,
    )
    doc.build(story, canvasmaker=NumberedCanvas)
    return buffer.getvalue()
