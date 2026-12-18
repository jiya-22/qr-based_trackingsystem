"""Generate clean, standalone 4ARKS screen-reference SVGs (standard library only)."""

from html import escape
from pathlib import Path


OUT = Path(__file__).parent
W, H = 1440, 1000
NAVY = "#101D35"
PRIMARY = "#1D3557"
BLUE = "#2563EB"
BLUE50 = "#EFF6FF"
CANVAS = "#F5F7FA"
WHITE = "#FFFFFF"
BORDER = "#E4E9F0"
TEXT = "#172033"
MUTED = "#697586"
GREEN = "#16825D"
AMBER = "#B7791F"
RED = "#C2414B"


class Artboard:
    def __init__(self, title, description):
        self.title = title
        self.description = description
        self.parts = []

    def raw(self, markup):
        self.parts.append(markup)

    def rect(self, x, y, w, h, fill=WHITE, radius=0, stroke="none", sw=1):
        self.raw(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{radius}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>')

    def line(self, x1, y1, x2, y2, color=BORDER, sw=1):
        self.raw(f'<path d="M{x1} {y1}H{x2}" stroke="{color}" stroke-width="{sw}"/>')

    def hline(self, x1, y, x2, color=BORDER, sw=1):
        self.line(x1, y, x2, y, color, sw)

    def circle(self, cx, cy, r, fill, stroke="none", sw=1):
        self.raw(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>')

    def text(self, x, y, value, size=14, color=TEXT, weight=400, anchor="start", letter=None):
        spacing = f' letter-spacing="{letter}"' if letter is not None else ""
        self.raw(f'<text x="{x}" y="{y}" font-family="Inter, Arial, sans-serif" font-size="{size}px" font-weight="{weight}" fill="{color}" text-anchor="{anchor}"{spacing}>{escape(str(value))}</text>')

    def group_start(self, name):
        self.raw(f'<g id="{escape(name)}">')

    def group_end(self):
        self.raw("</g>")

    def finish(self, filename):
        title = escape(self.title)
        desc = escape(self.description)
        content = "\n  ".join(self.parts)
        svg = f'''<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img" aria-labelledby="title desc">
  <title id="title">{title}</title>
  <desc id="desc">{desc}</desc>
  <g id="screen-artwork">
  {content}
  </g>
</svg>
'''
        (OUT / filename).write_text(svg, encoding="utf-8")


NAV_ITEMS = [
    ("Overview", "◫"), ("Assets", "▦"), ("QR labels", "▧"),
    ("Allotments", "⇄"), ("Transfers", "⇢"), ("History", "◷"),
    ("Departments", "⌂"), ("Users", "♙"), ("Reports", "▤"),
]


def shell(a, active="Overview", role="System administrator", person="Jordan Lee", staff=False):
    a.rect(0, 0, W, H, CANVAS)
    a.group_start("app-shell-sidebar")
    a.rect(0, 0, 240, H, NAVY)
    a.rect(22, 22, 36, 36, WHITE, 10)
    a.text(40, 46, "4A", 14, PRIMARY, 700, "middle")
    a.text(70, 39, "4ARKS FS-D", 15, WHITE, 650)
    a.text(70, 55, "Asset tracking", 11, "#A8B5C8")
    a.text(24, 93, "WORKSPACE", 10, "#8D9BB0", 600, letter="1.3")
    items = [("My assets", "▦"), ("Scan QR", "▧"), ("My history", "◷")] if staff else NAV_ITEMS
    for i, (label, icon) in enumerate(items):
        y = 108 + i * 42
        if label == active:
            a.rect(12, y, 216, 36, "#FFFFFF1A", 8)
        a.text(29, y + 24, icon, 16, WHITE if label == active else "#BFCBDC", 600)
        a.text(58, y + 23, label, 13, WHITE if label == active else "#C6D0DF", 550 if label == active else 400)
    a.line(18, 914, 222, 914, "#FFFFFF26")
    initials = "PS" if staff else "JL" if person.startswith("Jordan") else "DM"
    a.circle(39, 948, 16, "#DBEAFE")
    a.text(39, 952, initials, 10, PRIMARY, 700, "middle")
    a.text(65, 945, person, 12, WHITE, 600)
    a.text(65, 962, role, 10, "#A8B5C8")
    a.group_end()
    a.group_start("app-shell-topbar")
    a.rect(240, 0, 1200, 68, WHITE)
    a.line(240, 67, 1440, 67)
    a.text(274, 41, "Workspace", 12, MUTED)
    a.text(343, 41, "/", 12, "#B0B9C6")
    a.text(360, 41, active, 12, TEXT, 600)
    a.rect(1082, 17, 184, 34, "#FFFFFF", 8, BORDER)
    a.text(1098, 39, "⌕  Search", 12, MUTED)
    a.circle(1305, 34, 16, "#F5F7FA")
    a.text(1305, 39, "♧", 14, MUTED, 600, "middle")
    a.circle(1361, 34, 17, "#DBEAFE")
    a.text(1361, 38, initials, 10, PRIMARY, 700, "middle")
    a.group_end()


def heading(a, title, subtitle, action=None, action2=None):
    a.text(274, 119, title, 25, NAVY, 650)
    a.text(274, 147, subtitle, 13, MUTED)
    if action:
        button(a, 1404 - (120 if action2 else 0) - 138, 100, 138, 40, action, PRIMARY)
    if action2:
        button(a, 1268, 100, 120, 40, action2, WHITE, BORDER, TEXT)


def button(a, x, y, w, h, label, fill=PRIMARY, stroke="none", color=WHITE, size=12):
    a.rect(x, y, w, h, fill, 8, stroke)
    a.text(x + w / 2, y + h / 2 + 4, label, size, color, 600, "middle")


def card(a, x, y, w, h, title=None, subtitle=None):
    a.rect(x, y, w, h, WHITE, 12, BORDER)
    if title:
        a.text(x + 20, y + 29, title, 15, NAVY, 600)
    if subtitle:
        a.text(x + 20, y + 49, subtitle, 11, MUTED)


def kpi(a, x, y, w, label, value, note, accent=BLUE):
    card(a, x, y, w, 105)
    a.circle(x + 25, y + 27, 4, accent)
    a.text(x + 38, y + 31, label, 12, MUTED, 500)
    a.text(x + 20, y + 70, value, 28, NAVY, 650)
    a.text(x + 20, y + 91, note, 10, GREEN if "↑" in note else MUTED, 500)


def badge(a, x, y, label, kind="blue"):
    colors = {"green": ("#E9F6F0", GREEN), "blue": (BLUE50, PRIMARY), "amber": ("#FFF4E5", AMBER), "gray": ("#F0F2F5", MUTED), "red": ("#FDECEE", RED)}
    bg, fg = colors[kind]
    width = max(64, 13 + len(label) * 6.4)
    a.rect(x, y, width, 23, bg, 12)
    a.text(x + width / 2, y + 15, label, 10, fg, 600, "middle")


def table(a, x, y, w, headers, rows, widths=None, row_h=51, status_col=None, card_title=None, card_subtitle=None):
    head_h = 48
    top_extra = 60 if card_title else 0
    total_h = top_extra + head_h + len(rows) * row_h + 1
    card(a, x, y, w, total_h, card_title, card_subtitle)
    start_y = y + top_extra
    a.rect(x + 1, start_y, w - 2, head_h, "#FAFBFD", 0)
    if not widths:
        widths = [1 / len(headers)] * len(headers)
    col_x = [x + 18]
    for share in widths[:-1]:
        col_x.append(col_x[-1] + (w - 36) * share)
    for i, name in enumerate(headers):
        a.text(col_x[i], start_y + 29, name.upper(), 9, MUTED, 600, letter=".5")
    a.hline(x + 16, start_y + head_h, x + w - 16)
    for r, values in enumerate(rows):
        ry = start_y + head_h + r * row_h
        for i, value in enumerate(values):
            if i == status_col and isinstance(value, tuple):
                badge(a, col_x[i], ry + 14, value[0], value[1])
            else:
                color = PRIMARY if i == 0 and str(value).startswith(("AST-", "COMP-", "SCI-")) else TEXT
                weight = 600 if i == 0 else 400
                a.text(col_x[i], ry + 31, value, 11, color, weight)
        a.hline(x + 16, ry + row_h, x + w - 16)
    return total_h


def field(a, x, y, w, label, value, hint=None, required=False):
    a.text(x, y, label + (" *" if required else ""), 11, TEXT, 550)
    a.rect(x, y + 10, w, 40, WHITE, 7, "#D8DEE8")
    a.text(x + 12, y + 35, value, 11, MUTED if value.startswith("Select") or value.startswith("Enter") else TEXT)
    if hint:
        a.text(x, y + 67, hint, 9, MUTED)


def timeline_item(a, x, y, title, meta, detail, color=BLUE):
    a.line(x + 5, y + 7, x + 5, y + 66, "#D9E5F5", 2)
    a.circle(x + 5, y + 8, 5, color)
    a.text(x + 22, y + 12, title, 12, NAVY, 600)
    a.text(x + 22, y + 31, meta, 10, MUTED)
    a.text(x + 22, y + 50, detail, 10, TEXT)


def make_foundations():
    a = Artboard("4ARKS foundations & components", "Design tokens, typography, spacing and reusable control references for the 4ARKS visual language.")
    a.rect(0, 0, W, H, CANVAS)
    a.rect(0, 0, W, 108, WHITE)
    a.hline(0, 108, W)
    a.rect(48, 34, 40, 40, PRIMARY, 11)
    a.text(68, 60, "4A", 15, WHITE, 700, "middle")
    a.text(102, 54, "4ARKS design foundations", 25, NAVY, 650)
    a.text(102, 78, "Color variables, type styles, spacing and reusable control references for the asset tracking workspace.", 12, MUTED)

    # 01 — Color variables
    card(a, 48, 132, 652, 352, "01 / Color variables", "Tokens are referenced by name in Figma variables")
    swatches = [
        ("Navy 950", NAVY), ("Navy 800", PRIMARY), ("Blue 600", BLUE),
        ("Blue 50", BLUE50), ("Canvas", CANVAS), ("Surface", WHITE),
        ("Border", BORDER), ("Text", TEXT), ("Muted", MUTED),
    ]
    for i, (name, color) in enumerate(swatches):
        sx, sy = 68 + (i % 3) * 205, 200 + (i // 3) * 90
        a.rect(sx, sy, 188, 42, color, 8, BORDER)
        a.text(sx, sy + 60, name, 11, NAVY, 600)
        a.text(sx + 188, sy + 60, color.upper(), 10, MUTED, 500, "end")
    a.text(68, 464, "Status: In use #16825D · Under repair #B7791F · Retired #697586 · Danger #C2414B", 9, MUTED)

    # 02 — Typography
    card(a, 48, 500, 652, 258, "02 / Typography", "Inter · tabular numerals for dates and quantities")
    type_rows = [
        ("Asset overview", 24, NAVY, 650, "Page title 24/32 · 650"),
        ("Assets by department", 16, NAVY, 600, "Section 16/24 · 600"),
        ("Manage and track institutional assets.", 14, TEXT, 400, "Body 14/20 · 400"),
        ("COMP-PC-014 · Updated 18 Dec 2026", 12, MUTED, 400, "Meta 12/16 · 400"),
        ("1,284", 26, NAVY, 650, "KPI 28/36 · 650"),
    ]
    for i, (sample, size, color, weight, spec) in enumerate(type_rows):
        yy = 584 + i * 34
        a.text(68, yy, sample, size, color, weight)
        a.text(680, yy, spec, 10, MUTED, 500, "end")

    # 03 — Spacing & radius
    card(a, 48, 774, 652, 180, "03 / Spacing, radius & elevation")
    a.text(68, 838, "8 px base scale", 10, MUTED, 600)
    xx = 68
    for step in (8, 12, 16, 24, 32):
        a.rect(xx, 868 - step, step, step, BLUE50, 3, "#BBD4FF")
        a.text(xx + step / 2, 884, step, 9, MUTED, 500, "middle")
        xx += step + 18
    a.text(368, 838, "Radius samples", 10, MUTED, 600)
    for i, (label, radius) in enumerate((("Control · 8", 8), ("Card · 12", 12), ("Pill · 999", 20))):
        rx = 368 + i * 100
        a.rect(rx, 845, 84, 38, WHITE, radius, "#C9D2DF")
        a.text(rx + 42, 868, label, 9, MUTED, 500, "middle")
    a.text(68, 918, "1 px border · restraint shadow 0 2px 8px rgba(16,29,53,.05) · 8 px spacing between related controls", 9, MUTED)

    # 04 — Actions and form controls
    card(a, 724, 132, 668, 336, "04 / Actions & form controls", "Consistent heights, clear labels and visible focus")
    a.text(748, 206, "BUTTONS", 9, MUTED, 600, letter=".7")
    button(a, 748, 218, 120, 40, "Save asset")
    button(a, 880, 218, 86, 40, "Cancel", WHITE, "#C9D2DF", TEXT)
    button(a, 978, 218, 92, 40, "Delete", "#FDECEE", "#F2C4C9", RED)
    a.text(1086, 243, "Primary · secondary · danger", 9, MUTED)
    a.text(748, 290, "DEFAULT FIELD", 9, MUTED, 600, letter=".7")
    a.text(980, 290, "FOCUSED FIELD", 9, MUTED, 600, letter=".7")
    a.text(748, 302, "Department *", 10, TEXT, 550)
    a.text(980, 302, "Asset name *", 10, TEXT, 550)
    a.rect(748, 311, 212, 40, WHITE, 7, "#D8DEE8")
    a.text(762, 336, "Department of Computing", 10, TEXT)
    a.rect(980, 311, 212, 40, WHITE, 7, BLUE, 2)
    a.text(994, 336, "Staff laptop", 10, TEXT)
    a.text(1204, 336, "Focus ring", 9, BLUE, 500)
    a.text(748, 382, "ERROR FIELD", 9, MUTED, 600, letter=".7")
    a.text(980, 382, "HELPER TEXT", 9, MUTED, 600, letter=".7")
    a.text(748, 394, "Category *", 10, TEXT, 550)
    a.text(980, 394, "Purchase date", 10, TEXT, 550)
    a.rect(748, 403, 212, 40, WHITE, 7, RED)
    a.text(762, 428, "Select a category", 10, MUTED)
    a.text(748, 458, "Category is required.", 9, RED, 500)
    a.rect(980, 403, 212, 40, WHITE, 7, "#D8DEE8")
    a.text(994, 428, "2026-12-18", 10, TEXT)
    a.text(980, 458, "ISO date format · YYYY-MM-DD", 9, MUTED)

    # 05 — Badges, KPI and states
    card(a, 724, 484, 668, 470, "05 / Badges, feedback & states", "Keep status legible without relying on color alone")
    a.text(748, 558, "STATUS BADGES", 9, MUTED, 600, letter=".7")
    badge(a, 748, 568, "In use", "green")
    badge(a, 824, 568, "In store", "blue")
    badge(a, 900, 568, "Under repair", "amber")
    badge(a, 996, 568, "Retired", "gray")
    kpi(a, 748, 612, 202, "Total assets", "1,284", "↑ 8.2%  vs last month", BLUE)
    a.rect(968, 612, 400, 105, "#FAFBFD", 12, "#D8DEE8")
    a.text(1168, 650, "No assets found", 12, NAVY, 600, "middle")
    a.text(1168, 670, "Try changing filters or add a new asset.", 10, MUTED, 400, "middle")
    a.text(1168, 696, "Clear filters", 10, BLUE, 600, "middle")
    a.rect(748, 737, 292, 150, WHITE, 12, "#C9D2DF")
    a.text(766, 766, "Return asset to store?", 13, NAVY, 600)
    a.text(766, 788, "This closes the active allotment and records a", 10, MUTED)
    a.text(766, 803, "return. The history entry cannot be removed.", 10, MUTED)
    button(a, 856, 843, 78, 32, "Cancel", WHITE, "#C9D2DF", TEXT, 10)
    button(a, 940, 843, 90, 32, "Return", PRIMARY, size=10)
    a.rect(1058, 737, 310, 38, "#E9F6F0", 8)
    a.text(1070, 761, "✓  Asset allotted successfully.", 10, GREEN, 600)
    a.rect(1058, 785, 310, 38, "#FDECEE", 8)
    a.text(1070, 809, "!  Could not verify this asset. Try again.", 10, RED, 600)
    a.text(1058, 846, "Load states", 9, MUTED, 600, letter=".7")
    for i in range(3):
        a.rect(1058 + i * 103, 858, 94, 8, "#E8EDF4", 4)
    a.text(1058, 886, "Show loading, empty, error and permission-denied states close to the action.", 9, MUTED)
    a.finish("00-foundations.svg")


def make_login():
    a = Artboard("4ARKS · Login", "Sign-in design reference with demo roles. This SVG is not a live login page.")
    a.rect(0, 0, W, H, CANVAS)
    a.circle(718, 335, 310, "#EFF4FB")
    a.rect(506, 158, 428, 674, WHITE, 18, BORDER)
    a.rect(542, 193, 42, 42, PRIMARY, 11)
    a.text(563, 220, "4A", 16, WHITE, 700, "middle")
    a.text(598, 207, "4ARKS FS-D", 16, NAVY, 650)
    a.text(598, 226, "ASSET TRACKING SYSTEM", 9, MUTED, 600, letter="1")
    a.text(550, 286, "Welcome back", 26, NAVY, 650)
    a.text(550, 312, "Sign in to manage your institution's assets.", 12, MUTED)
    a.rect(542, 337, 356, 144, BLUE50, 10, "#D9E8FF")
    a.text(560, 362, "Try a demo account", 12, NAVY, 600)
    a.text(560, 382, "Select a role, then enter its configured password.", 10, MUTED)
    for i, label in enumerate(("Admin", "Dept. Head", "Staff")):
        xx = 558 + i * 109
        a.rect(xx, 410, 101, 36, WHITE, 7, "#D8DEE8")
        a.text(xx + 50, 433, label, 10, PRIMARY, 600, "middle")
    a.text(550, 515, "Email address", 11, TEXT, 550)
    a.rect(550, 525, 348, 43, WHITE, 7, "#D8DEE8")
    a.text(564, 552, "you@institution.edu", 11, "#98A2B3")
    a.text(550, 600, "Password", 11, TEXT, 550)
    a.text(898, 600, "Forgot password?", 10, BLUE, 550, "end")
    a.rect(550, 610, 348, 43, WHITE, 7, "#D8DEE8")
    a.text(564, 638, "••••••••••••", 12, "#98A2B3")
    a.rect(550, 676, 14, 14, WHITE, 3, "#B9C3D0")
    a.text(572, 688, "Remember this device", 10, MUTED)
    button(a, 550, 713, 348, 46, "Sign in", PRIMARY, size=13)
    a.text(720, 794, "No public registration · Access is provisioned by your administrator", 9, MUTED, 400, "middle")
    a.finish("01-login.svg")


def make_admin_dashboard():
    a = Artboard("Admin dashboard", "Illustrative all-institution dashboard with sample data; not a live application screenshot.")
    shell(a, "Overview")
    heading(a, "Good morning, Jordan", "A clear view of your institution's assets and recent activity.", "＋ Add asset")
    for i, item in enumerate([
        ("Total assets", "1,284", "↑ 8.2%  vs last month", BLUE),
        ("In use", "846", "↑ 4.6%  vs last month", GREEN),
        ("In store", "312", "Available to assign", BLUE),
        ("Under repair", "94", "Needs attention", AMBER),
        ("Retired", "32", "Review disposal records", MUTED),
    ]):
        kpi(a, 272 + i * 229, 174, 213, *item)
    card(a, 272, 296, 551, 306, "Assets by department", "Current registered inventory")
    a.text(785, 326, "View report →", 10, BLUE, 600, "end")
    chart_rows = [("Computing", 442, BLUE), ("Applied Sciences", 342, "#5286E8"), ("Administration", 286, "#7AA1EA"), ("Library", 224, "#A8C0EF"), ("Media Studies", 173, "#C8D6F3")]
    for i, (name, val, color) in enumerate(chart_rows):
        y = 365 + i * 42
        a.text(292, y + 5, name, 10, TEXT)
        a.rect(425, y - 7, 320, 11, "#EEF1F5", 6)
        a.rect(425, y - 7, val * .62, 11, color, 6)
        a.text(775, y + 5, str(val), 10, MUTED, 500, "end")
    card(a, 839, 296, 567, 306, "Recent activity", "Latest recorded actions")
    events = [
        ("Asset COMP-PC-014 allotted to Maya Patel", "Jordan Lee · 12 min ago", GREEN),
        ("New asset registered · Digital microscope", "Jordan Lee · 48 min ago", BLUE),
        ("Maintenance completed · SCI-BAL-002", "A. Morgan · 2 hours ago", AMBER),
        ("Asset returned to department store", "Maya Patel · Yesterday", MUTED),
    ]
    for i, (title, meta, color) in enumerate(events):
        y = 359 + i * 53
        a.circle(861, y + 2, 5, color)
        a.text(878, y + 1, title, 11, TEXT, 550)
        a.text(878, y + 20, meta, 9, MUTED)
        if i < len(events) - 1:
            a.line(878, y + 36, 1380, y + 36)
    table(a, 272, 620, 1134, ["Asset tag", "Asset name", "Department", "Location", "Status", "Updated"], [
        ["COMP-PC-014", "Workstation computer", "Computing", "Computing Lab 1", ("In use", "green"), "Today"],
        ["SCI-MIC-001", "Digital microscope", "Applied Sciences", "Science Lab 1", ("In store", "blue"), "Today"],
        ["SCI-BAL-002", "Precision balance", "Applied Sciences", "Science Lab 2", ("Under repair", "amber"), "Yesterday"],
    ], [.17, .25, .2, .18, .13, .07], row_h=48, status_col=4, card_title="Recently updated assets")
    a.finish("02-admin-dashboard.svg")


def make_department_dashboard():
    a = Artboard("Department Head dashboard", "Illustrative department-scoped dashboard; sample assets are limited to one department.")
    shell(a, "Overview", "Department Head", "Dana Morgan")
    heading(a, "Department overview", "Department of Computing · Your inventory and assignments.", "＋ Add asset")
    for i, item in enumerate([
        ("Department assets", "246", "Current inventory", BLUE),
        ("In use", "172", "Assigned to staff", GREEN),
        ("In store", "56", "Available to assign", BLUE),
        ("Under repair", "18", "Review open items", AMBER),
    ]):
        kpi(a, 272 + i * 286, 174, 268, *item)
    card(a, 272, 296, 545, 252, "Assets needing attention", "Your department only")
    for i, (code, name, room) in enumerate([
        ("COMP-NET-008", "Network switch", "Server room"),
        ("COMP-PC-023", "Lab workstation", "Computing Lab 2"),
        ("COMP-PRN-004", "Laser printer", "Admin office"),
    ]):
        y = 386 + i * 55
        a.text(292, y, code, 10, PRIMARY, 650)
        a.text(292, y + 18, name, 11, TEXT, 550)
        a.text(292, y + 37, room, 9, MUTED)
        badge(a, 704, y - 3, "Under repair" if i < 2 else "In store", "amber" if i < 2 else "blue")
        if i < 2:
            a.line(292, y + 45, 795, y + 45)
    card(a, 833, 296, 573, 252, "Recent department activity", "Recent actions by your team")
    for i, (t, m) in enumerate([
        ("COMP-PC-014 allotted to Maya Patel", "Dana Morgan · 12 min ago"),
        ("Room updated · COMP-CHR-031", "A. Morgan · 2 hours ago"),
        ("Asset returned to department store", "Maya Patel · Yesterday"),
    ]):
        y = 360 + i * 56
        a.circle(855, y - 3, 5, BLUE if i != 1 else AMBER)
        a.text(871, y, t, 11, TEXT, 550)
        a.text(871, y + 20, m, 9, MUTED)
        if i < 2:
            a.line(871, y + 36, 1380, y + 36)
    table(a, 272, 566, 1134, ["Asset tag", "Asset", "Category", "Location", "Status", "Custodian"], [
        ["COMP-PC-014", "Workstation computer", "Computer", "Computing Lab 1", ("In use", "green"), "Maya Patel"],
        ["COMP-LTP-022", "Staff laptop", "Computer", "Computing Office", ("In use", "green"), "Maya Patel"],
        ["COMP-CHR-031", "Ergonomic lab chair", "Furniture", "Computing Lab 2", ("In store", "blue"), "—"],
        ["COMP-NET-008", "Network switch", "Networking", "Server room", ("Under repair", "amber"), "—"],
    ], [.16, .2, .16, .18, .15, .15], row_h=51, status_col=4, card_title="Department assets")
    a.finish("03-department-head-dashboard.svg")


def make_staff_dashboard():
    a = Artboard("Staff dashboard", "Illustrative Staff view showing only currently allotted assets and personal history.")
    shell(a, "My assets", "Staff member", "Priya Shah", staff=True)
    heading(a, "Welcome, Priya", "Here are the assets currently assigned to you.", "Scan QR")
    kpi(a, 272, 174, 260, "My allotted assets", "2", "Currently in your custody", BLUE)
    kpi(a, 546, 174, 260, "Latest assignment", "12 Feb 2025", "Custody started", GREEN)
    card(a, 272, 300, 1134, 286, "My allotted assets", "Only records assigned to your account")
    rows = [
        ("COMP-PC-014", "Workstation computer", "Computing Lab 1", "Good", "12 Feb 2025"),
        ("COMP-LTP-022", "Staff laptop", "Computing Office", "Good", "12 Feb 2025"),
    ]
    for i, row in enumerate(rows):
        y = 374 + i * 84
        a.rect(294, y - 20, 42, 42, BLUE50, 9)
        a.text(315, y + 7, "▦", 17, PRIMARY, 600, "middle")
        a.text(352, y - 3, row[1], 12, NAVY, 600)
        a.text(352, y + 17, row[0], 10, PRIMARY, 600)
        a.text(710, y + 4, row[2], 11, TEXT)
        badge(a, 970, y - 10, row[3], "green")
        a.text(1154, y + 3, row[4], 10, MUTED)
        button(a, 1300, y - 15, 82, 32, "View", WHITE, BORDER, PRIMARY, 10)
        a.line(294, y + 43, 1382, y + 43)
    a.text(294, 568, "Asset information is read-only. Contact your Department Head for changes or transfers.", 10, MUTED)
    card(a, 272, 612, 1134, 272, "My recent allotment history", "Only events involving your assigned assets")
    timeline_item(a, 297, 683, "Asset allotted to you", "12 Feb 2025 · 10:00 AM · Dana Morgan", "COMP-PC-014 · Workstation computer · Computing Lab 1", GREEN)
    timeline_item(a, 297, 764, "Asset allotted to you", "12 Feb 2025 · 10:00 AM · Dana Morgan", "COMP-LTP-022 · Staff laptop · Computing Office", BLUE)
    a.finish("04-staff-dashboard.svg")


def make_asset_list():
    a = Artboard("Asset list", "Illustrative inventory listing with filters, status labels and pagination.")
    shell(a, "Assets")
    heading(a, "Assets", "Search, review and manage your institution's inventory.", "＋ Add asset", "Export")
    card(a, 272, 168, 1134, 72)
    a.rect(292, 185, 350, 39, WHITE, 7, "#D8DEE8")
    a.text(307, 210, "⌕  Search name or asset tag", 11, MUTED)
    a.rect(654, 185, 185, 39, WHITE, 7, "#D8DEE8")
    a.text(669, 210, "All departments   ▾", 11, TEXT)
    a.rect(851, 185, 165, 39, WHITE, 7, "#D8DEE8")
    a.text(866, 210, "All statuses   ▾", 11, TEXT)
    a.rect(1028, 185, 166, 39, WHITE, 7, "#D8DEE8")
    a.text(1043, 210, "All categories   ▾", 11, TEXT)
    button(a, 1205, 185, 96, 39, "Reset", WHITE, BORDER, TEXT, 10)
    table(a, 272, 258, 1134, ["Asset tag", "Asset", "Category", "Department", "Location", "Status", "Updated"], [
        ["COMP-PC-014", "Workstation computer", "Computer", "Computing", "Computing Lab 1", ("In use", "green"), "Today"],
        ["COMP-LTP-022", "Staff laptop", "Computer", "Computing", "Computing Office", ("In use", "green"), "Today"],
        ["SCI-MIC-001", "Digital microscope", "Lab equipment", "Applied Sciences", "Science Lab 1", ("In store", "blue"), "Yesterday"],
        ["SCI-BAL-002", "Precision balance", "Lab equipment", "Applied Sciences", "Science Lab 2", ("Maintenance", "amber"), "18 Jun"],
        ["SCI-PRJ-003", "Portable projector", "AV equipment", "Applied Sciences", "Lecture Hall B", ("Retired", "gray"), "02 Jun"],
        ["COMP-CHR-031", "Ergonomic lab chair", "Furniture", "Computing", "Computing Lab 2", ("In store", "blue"), "01 Jun"],
    ], [.15, .18, .15, .17, .17, .12, .06], row_h=58, status_col=5)
    a.text(292, 719, "Showing 1–6 of 1,284 assets", 10, MUTED)
    button(a, 1265, 697, 58, 34, "‹", WHITE, BORDER, TEXT, 14)
    button(a, 1330, 697, 58, 34, "›", WHITE, BORDER, TEXT, 14)
    a.finish("05-asset-list.svg")


def make_asset_create():
    a = Artboard("Add asset", "Illustrative asset creation form. The current product exposes asset creation through its API; this frontend page is a design reference.")
    shell(a, "Assets")
    heading(a, "Add asset", "Create an asset record and assign it to a department.")
    card(a, 272, 178, 755, 682, "Asset information", "Fields marked * are required")
    a.text(294, 250, "IDENTITY", 10, MUTED, 650, letter="1")
    field(a, 294, 265, 330, "Asset name", "Enter an asset name", required=True)
    field(a, 646, 265, 350, "Category", "Select a category", required=True)
    field(a, 294, 355, 330, "Asset tag", "Generated on save", "Unique system-generated code", True)
    field(a, 646, 355, 350, "Serial number", "Enter serial number")
    a.line(294, 450, 1005, 450)
    a.text(294, 480, "DEPARTMENT & LOCATION", 10, MUTED, 650, letter="1")
    field(a, 294, 495, 330, "Department", "Select department", required=True)
    field(a, 646, 495, 350, "Room / location", "Enter room or location")
    field(a, 294, 585, 330, "Custodian", "Select staff member")
    field(a, 646, 585, 350, "Condition", "Select condition")
    a.line(294, 680, 1005, 680)
    a.text(294, 710, "PURCHASE DETAILS", 10, MUTED, 650, letter="1")
    field(a, 294, 725, 210, "Purchase date", "YYYY-MM-DD")
    field(a, 526, 725, 210, "Purchase cost", "0.00")
    field(a, 758, 725, 238, "Warranty expiry", "YYYY-MM-DD")
    card(a, 1045, 178, 361, 348, "QR code", "Generated automatically for this asset")
    a.rect(1142, 256, 166, 166, WHITE, 10, BORDER)
    draw_matrix(a, 1161, 275, 128, 21, "AST-SAMPLE")
    a.text(1225, 451, "Generated after save", 10, MUTED, 500, "middle")
    card(a, 1045, 546, 361, 166, "Notes", "Optional asset details")
    a.rect(1065, 618, 321, 68, WHITE, 7, "#D8DEE8")
    a.text(1080, 642, "Add notes about condition, accessories,", 10, "#98A2B3")
    a.text(1080, 660, "or care instructions...", 10, "#98A2B3")
    a.rect(272, 878, 1134, 58, WHITE, 12, BORDER)
    a.text(294, 913, "Changes will be recorded in the asset history.", 10, MUTED)
    button(a, 1192, 889, 88, 36, "Cancel", WHITE, BORDER, TEXT, 10)
    button(a, 1290, 889, 96, 36, "Save asset", PRIMARY, size=10)
    a.finish("06-asset-create.svg")


def make_asset_details():
    a = Artboard("Asset details", "Illustrative detail view with access-controlled information, QR preview and recent history.")
    shell(a, "Assets")
    a.text(274, 102, "Assets  /  COMP-PC-014", 11, MUTED)
    a.text(274, 140, "Workstation computer", 25, NAVY, 650)
    a.text(274, 165, "COMP-PC-014 · Department of Computing", 12, MUTED)
    badge(a, 274, 180, "In use", "green")
    button(a, 1113, 102, 94, 39, "Edit", WHITE, BORDER, PRIMARY, 11)
    button(a, 1214, 102, 98, 39, "Print QR", WHITE, BORDER, PRIMARY, 11)
    button(a, 1318, 102, 88, 39, "Transfer", PRIMARY, size=10)
    card(a, 272, 226, 746, 340, "Asset information", "Record details and current custody")
    facts = [("Category", "Computer"), ("Serial number", "WS-014-77A"), ("Department", "Department of Computing"), ("Location", "Computing Lab 1"), ("Current custodian", "Maya Patel"), ("Condition", "Good"), ("Purchase date", "15 Apr 2023"), ("Purchase cost", "$1,120.00")]
    for i, (lab, val) in enumerate(facts):
        col = i % 2
        row = i // 2
        xx = 294 + col * 352
        yy = 353 + row * 48
        a.text(xx, yy, lab.upper(), 9, MUTED, 600, letter=".5")
        a.text(xx, yy + 20, val, 11, TEXT, 550)
    card(a, 1038, 226, 368, 340, "QR code", "Public link reveals basic asset facts only")
    a.rect(1144, 310, 154, 154, WHITE, 8, BORDER)
    draw_matrix(a, 1160, 326, 122, 21, "COMP-PC-014")
    a.text(1221, 489, "COMP-PC-014", 11, PRIMARY, 650, "middle")
    a.text(1221, 511, "Illustrative preview", 9, MUTED, 400, "middle")
    card(a, 272, 588, 1134, 318, "Recent asset history", "Changes are timestamped with the person who performed the action")
    timeline_item(a, 296, 656, "Allotted to Maya Patel", "12 Feb 2025 · 10:00 AM · Dana Morgan", "Department: Computing · Store → Maya Patel", GREEN)
    timeline_item(a, 296, 740, "Location updated", "17 Feb 2025 · 02:15 PM · Maya Patel", "Computing Lab 2 → Computing Lab 1", AMBER)
    timeline_item(a, 296, 824, "Asset registered", "12 Feb 2025 · 09:45 AM · Jordan Lee", "New record created in Department of Computing", BLUE)
    a.finish("07-asset-details.svg")


def draw_matrix(a, x, y, size, cells, seed):
    """Draw an intentionally non-scannable visual placeholder QR matrix."""
    cell = size / cells
    a.rect(x, y, size, size, WHITE)
    code = sum(ord(c) for c in seed)
    for r in range(cells):
        for c in range(cells):
            finder = any((r0 <= r < r0 + 7 and c0 <= c < c0 + 7) for r0, c0 in ((0, 0), (0, cells - 7), (cells - 7, 0)))
            if finder:
                for r0, c0 in ((0, 0), (0, cells - 7), (cells - 7, 0)):
                    if r0 <= r < r0 + 7 and c0 <= c < c0 + 7:
                        dr, dc = r - r0, c - c0
                        on = dr in (0, 6) or dc in (0, 6) or (2 <= dr <= 4 and 2 <= dc <= 4)
                        break
            else:
                code = (code * 1103515245 + 12345 + r * 97 + c * 53) & 0x7FFFFFFF
                on = code % 3 != 0
            if on:
                a.rect(x + c * cell, y + r * cell, cell + .15, cell + .15, NAVY)


def make_qr_labels():
    a = Artboard("QR asset labels", "Printable label-sheet layout. The drawn QR matrices are placeholders and are not scannable.")
    shell(a, "QR labels")
    heading(a, "QR asset labels", "Generate, download and print a QR label for each asset.", "Print labels", "Refresh")
    a.text(274, 179, "Labels include only a public lookup link. Detailed records still require sign-in.", 11, MUTED)
    labels = [
        ("COMP-PC-014", "Workstation computer", "COMPUTING LAB 1"),
        ("SCI-MIC-001", "Digital microscope", "SCIENCE LAB 1"),
        ("COMP-LTP-022", "Staff laptop", "COMPUTING OFFICE"),
        ("SCI-BAL-002", "Precision balance", "SCIENCE LAB 2"),
        ("COMP-CHR-031", "Ergonomic lab chair", "COMPUTING LAB 2"),
        ("SCI-PRJ-003", "Portable projector", "LECTURE HALL B"),
    ]
    for i, (code, name, location) in enumerate(labels):
        col, row = i % 3, i // 3
        x, y = 272 + col * 382, 213 + row * 274
        card(a, x, y, 362, 248)
        a.rect(x + 18, y + 18, 326, 32, "#F7F9FC", 6)
        a.text(x + 30, y + 39, "4ARKS ASSET", 9, PRIMARY, 650, letter=".8")
        a.rect(x + 28, y + 68, 120, 120, WHITE, 5, BORDER)
        draw_matrix(a, x + 40, y + 80, 96, 21, code)
        a.text(x + 166, y + 94, code, 13, NAVY, 700)
        a.text(x + 166, y + 119, name, 11, TEXT, 500)
        a.text(x + 166, y + 142, location, 9, MUTED, 600, letter=".4")
        a.text(x + 166, y + 176, "Scan for asset summary", 9, BLUE, 500)
        a.line(x + 18, y + 205, x + 344, y + 205)
        a.text(x + 30, y + 226, "Sample label · use actual generated QR", 8, MUTED)
    a.finish("08-qr-labels.svg")


def make_scanner():
    a = Artboard("QR scanner", "Scanner screen design reference showing camera permission state and manual lookup fallback.")
    shell(a, "QR labels")
    heading(a, "Scan an asset", "Allow camera access and point your camera at a 4ARKS QR label.")
    card(a, 374, 183, 930, 646, "Camera scanner", "Camera access is requested only after you start scanning.")
    a.rect(414, 263, 850, 418, "#F4F7FB", 12, "#E0E7F0")
    a.circle(839, 472, 112, "#E8EEF7")
    a.rect(778, 411, 122, 122, WHITE, 8, BORDER)
    draw_matrix(a, 794, 427, 90, 21, "SCAN-PREVIEW")
    a.rect(581, 351, 36, 4, BLUE, 2)
    a.rect(581, 351, 4, 37, BLUE, 2)
    a.rect(1060, 351, 36, 4, BLUE, 2)
    a.rect(1092, 351, 4, 37, BLUE, 2)
    a.rect(581, 586, 36, 4, BLUE, 2)
    a.rect(581, 553, 4, 37, BLUE, 2)
    a.rect(1060, 586, 36, 4, BLUE, 2)
    a.rect(1092, 553, 4, 37, BLUE, 2)
    a.text(839, 574, "Camera preview · awaiting permission", 11, MUTED, 500, "middle")
    button(a, 718, 710, 242, 44, "Start camera", PRIMARY, size=12)
    a.text(839, 780, "Camera blocked? Open a label's asset link or use manual lookup below.", 10, MUTED, 400, "middle")
    a.rect(414, 853, 648, 44, WHITE, 8, "#D8DEE8")
    a.text(430, 880, "Enter asset tag  ·  e.g. COMP-PC-014", 11, MUTED)
    button(a, 1077, 853, 187, 44, "Find asset", PRIMARY, size=11)
    a.finish("09-qr-scanner.svg")


def make_allotments():
    a = Artboard("Allotment management", "Live-route-oriented design reference for assign, transfer, return, active allotments and audit history.")
    shell(a, "Allotments")
    heading(a, "Allotment & transfer", "Assign custody, transfer between teams, and keep an auditable record.")
    card(a, 272, 174, 1134, 224, "New assignment or transfer", "Choose an asset, department and staff member; a return sends it to department store.")
    field(a, 294, 245, 246, "Asset", "Select asset")
    field(a, 558, 245, 246, "Department", "Select department")
    field(a, 822, 245, 246, "Staff member", "Select staff")
    field(a, 1086, 245, 296, "Assignment date", "18 Dec 2026")
    button(a, 294, 337, 142, 40, "Allot asset", PRIMARY, size=11)
    button(a, 448, 337, 156, 40, "Transfer asset", WHITE, PRIMARY, PRIMARY, 11)
    button(a, 616, 337, 152, 40, "Return to store", WHITE, BORDER, TEXT, 11)
    table(a, 272, 422, 1134, ["Asset", "Department", "Staff member", "Assigned date", "Status"], [
        ["COMP-PC-014", "Department of Computing", "Maya Patel", "12 Feb 2025", ("Active", "green")],
        ["COMP-LTP-022", "Department of Computing", "Maya Patel", "12 Feb 2025", ("Active", "green")],
    ], [.24, .25, .22, .17, .12], row_h=51, status_col=4, card_title="Current allotments", card_subtitle="Assets with an active staff custodian")
    card(a, 272, 663, 1134, 248, "Asset history", "Permanent timeline of allotments, transfers and returns")
    timeline_item(a, 294, 724, "ALLOT · COMP-PC-014", "12 Feb 2025 · 10:00 AM · Dana Morgan", "Store (Department of Computing) → Maya Patel", GREEN)
    timeline_item(a, 294, 805, "TRANSFER · COMP-LTP-022", "03 Apr 2025 · 02:30 PM · Jordan Lee", "Maya Patel → Omar Khan · Department of Computing", BLUE)
    a.finish("10-allotments.svg")


def make_transfer():
    a = Artboard("Transfer asset", "Illustrative transfer review screen. Permission and department scope are enforced by the server.")
    shell(a, "Transfers")
    heading(a, "Transfer asset", "Review the current custody and record the destination.")
    card(a, 272, 178, 1134, 130, "Selected asset", "Current asset and custody")
    a.rect(294, 238, 42, 42, BLUE50, 9)
    a.text(315, 265, "▦", 17, PRIMARY, 600, "middle")
    a.text(351, 252, "Workstation computer", 12, NAVY, 600)
    a.text(351, 272, "COMP-PC-014 · Computer · In use", 10, MUTED)
    a.text(800, 252, "FROM", 9, MUTED, 600, letter=".6")
    a.text(800, 273, "Maya Patel · Computing", 11, TEXT, 550)
    a.text(1065, 252, "EFFECTIVE DATE", 9, MUTED, 600, letter=".6")
    a.text(1065, 273, "18 Dec 2026", 11, TEXT, 550)
    card(a, 272, 332, 743, 491, "Transfer destination", "The destination staff member must belong to the selected department.")
    field(a, 296, 412, 327, "New department", "Select department", required=True)
    field(a, 646, 412, 343, "New staff member", "Select staff member", required=True)
    field(a, 296, 505, 327, "New location", "Enter room or location")
    field(a, 646, 505, 343, "Effective date", "18 Dec 2026")
    a.text(296, 612, "Reason for transfer", 11, TEXT, 550)
    a.rect(296, 622, 693, 116, WHITE, 7, "#D8DEE8")
    a.text(311, 649, "Add a short note explaining the change...", 10, "#98A2B3")
    a.rect(1038, 332, 368, 206, BLUE50, 12, "#D9E8FF")
    a.text(1062, 371, "Before you confirm", 13, NAVY, 600)
    a.text(1062, 403, "• Current allotment will close", 10, TEXT)
    a.text(1062, 428, "• New custody will be recorded", 10, TEXT)
    a.text(1062, 453, "• Actor and timestamp are retained", 10, TEXT)
    a.text(1062, 499, "This action cannot be removed from history.", 9, PRIMARY, 550)
    a.rect(272, 850, 1134, 58, WHITE, 12, BORDER)
    button(a, 1192, 861, 88, 36, "Cancel", WHITE, BORDER, TEXT, 10)
    button(a, 1290, 861, 96, 36, "Confirm", PRIMARY, size=10)
    a.finish("11-asset-transfer.svg")


def make_history():
    a = Artboard("Asset history", "Illustrative append-only event timeline with actors, timestamps and before/after state.")
    shell(a, "History")
    heading(a, "Asset history", "COMP-PC-014 · Workstation computer · complete audit trail", None, "Filter events")
    card(a, 272, 173, 1134, 92)
    a.text(294, 208, "ASSET STATUS", 9, MUTED, 600, letter=".5")
    badge(a, 294, 221, "In use", "green")
    a.text(495, 208, "DEPARTMENT", 9, MUTED, 600, letter=".5")
    a.text(495, 239, "Department of Computing", 11, TEXT, 550)
    a.text(826, 208, "CURRENT CUSTODIAN", 9, MUTED, 600, letter=".5")
    a.text(826, 239, "Maya Patel", 11, TEXT, 550)
    a.text(1170, 208, "EVENTS", 9, MUTED, 600, letter=".5")
    a.text(1170, 240, "4 records", 14, NAVY, 650)
    card(a, 272, 285, 1134, 610, "Chronological history", "Each event records the action, actor, timestamp and state change")
    events = [
        ("Asset allotted", "12 Feb 2025 · 10:00 AM · Dana Morgan", "Department: Computing · Staff: Store → Maya Patel", GREEN),
        ("Asset registered", "12 Feb 2025 · 09:45 AM · Jordan Lee", "New record created · COMP-PC-014 · status: In store", BLUE),
        ("Location updated", "17 Feb 2025 · 02:15 PM · Maya Patel", "Computing Lab 2 → Computing Lab 1", AMBER),
        ("Condition checked", "18 Mar 2025 · 11:08 AM · Dana Morgan", "Condition confirmed: Good · no status change", GREEN),
    ]
    for i, item in enumerate(events):
        timeline_item(a, 304, 373 + i * 119, *item)
        if i < len(events) - 1:
            a.line(326, 443 + i * 119, 1377, 443 + i * 119)
    a.rect(294, 835, 1090, 38, "#F7F9FC", 7)
    a.text(312, 859, "Audit records are append-only: database rules prevent editing or deleting an event.", 10, MUTED)
    a.finish("12-asset-history.svg")


def make_reports():
    a = Artboard("Reports & analytics", "Illustrative scoped report with status breakdown, department table and CSV export action.")
    shell(a, "Reports")
    heading(a, "Reports & analytics", "Inventory distribution and maintenance overview.", "Export CSV", "Refresh")
    a.rect(272, 168, 1134, 58, WHITE, 10, BORDER)
    a.text(294, 202, "Department", 10, MUTED, 550)
    a.rect(373, 181, 253, 34, WHITE, 7, "#D8DEE8")
    a.text(388, 203, "All departments   ▾", 10, TEXT)
    a.text(651, 202, "Status", 10, MUTED, 550)
    a.rect(701, 181, 194, 34, WHITE, 7, "#D8DEE8")
    a.text(716, 203, "All statuses   ▾", 10, TEXT)
    for i, item in enumerate([
        ("Total assets", "1,284", "All permitted records", BLUE),
        ("Available", "312", "In store", GREEN),
        ("Allotted", "846", "In active custody", BLUE),
        ("Under repair", "94", "Needs attention", AMBER),
        ("Retired", "32", "No longer in service", MUTED),
    ]):
        kpi(a, 272 + i * 229, 242, 213, *item)
    card(a, 272, 365, 551, 255, "Assets by department", "Current inventory distribution")
    for i, (name, count, percent) in enumerate([
        ("Computing", "442", 93), ("Applied Sciences", "342", 75), ("Administration", "286", 62), ("Library", "124", 39),
    ]):
        y = 438 + i * 40
        a.text(292, y, name, 10, TEXT)
        a.text(799, y, count, 10, NAVY, 600, "end")
        a.rect(292, y + 9, 496, 8, "#EDF0F5", 4)
        a.rect(292, y + 9, 496 * percent / 100, 8, BLUE if i == 0 else "#7197E8", 4)
    card(a, 839, 365, 567, 255, "Assets by status", "Counts across your permitted records")
    for i, (name, count, color, pct) in enumerate([
        ("Available", "312", GREEN, 24), ("Allotted", "846", BLUE, 66), ("Maintenance", "94", AMBER, 8), ("Retired", "32", MUTED, 3),
    ]):
        y = 438 + i * 44
        a.text(859, y, name, 10, TEXT)
        a.text(1381, y, count, 10, NAVY, 600, "end")
        a.rect(859, y + 9, 516, 8, "#EDF0F5", 4)
        a.rect(859, y + 9, 516 * pct / 100, 8, color, 4)
    table(a, 272, 642, 1134, ["Department", "Available", "Allotted", "Maintenance", "Retired", "Total"], [
        ["Computing", "56", "172", "18", "0", "246"],
        ["Applied Sciences", "82", "221", "34", "5", "342"],
        ["Administration", "71", "190", "18", "7", "286"],
    ], [.30, .14, .14, .17, .13, .12], row_h=44, card_title="Department status breakdown")
    a.finish("13-reports.svg")


def main():
    generators = [
        make_foundations, make_login, make_admin_dashboard, make_department_dashboard, make_staff_dashboard,
        make_asset_list, make_asset_create, make_asset_details, make_qr_labels,
        make_scanner, make_allotments, make_transfer, make_history, make_reports,
    ]
    for generate in generators:
        generate()
    print(f"Generated {len(generators)} SVG design references in {OUT}")


if __name__ == "__main__":
    main()
