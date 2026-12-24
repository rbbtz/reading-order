"""Makes the invented town's PDFs, each with the faults real ones have. Needs: pip install reportlab pikepdf pillow"""
import io, random, sys
from pathlib import Path
import pikepdf
from pikepdf import Array, Dictionary, Name, String
from PIL import Image, ImageDraw
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
random.seed(3)

def page_picture(n):
    im = Image.new("L", (425, 550), 246); d = ImageDraw.Draw(im)
    for y in range(60, 480, 16): d.line((50, y, 370 - (y * n) % 90, y), fill=90, width=3)
    b = io.BytesIO(); im.save(b, "JPEG", quality=40); b.seek(0); return b

def make(name, pages, made, scan=0, fields=0, labels=0, tagged=False, lang=False, title=True, figures=0, alt=0, tables=0, headed=0, headings=3):
    from reportlab.lib.utils import ImageReader
    buf = io.BytesIO(); c = canvas.Canvas(buf, pagesize=letter, invariant=1)
    for p in range(pages):
        if p < scan: c.drawImage(ImageReader(page_picture(p + 1)), 0, 0, *letter)
        else:
            c.setFont("Helvetica-Bold", 16); c.drawString(72, 720, name.rsplit(".", 1)[0].replace("-", " ").title()); c.setFont("Helvetica", 11)
            for k in range(24): c.drawString(72, 690 - k * 20, "This page belongs to an invented town and holds no real information.")
            if p == scan:
                for f in range(fields): c.acroForm.textfield(name=f"field_{f + 1}", tooltip=f"Field {f + 1}" if f < labels else None, x=72 + 240 * (f % 2), y=660 - 24 * (f // 2), width=200, height=18)
        c.showPage()
    c.save(); buf.seek(0)
    pdf = pikepdf.open(buf); stamp = String("D:" + made.replace("-", "") + "120000Z")
    pdf.docinfo["/CreationDate"] = stamp; pdf.docinfo["/ModDate"] = stamp
    if title: pdf.docinfo["/Title"] = name.rsplit(".", 1)[0].replace("-", " ").title()
    elif "/Title" in pdf.docinfo: del pdf.docinfo["/Title"]
    if "/AcroForm" in pdf.Root:
        for i, f in enumerate(pdf.Root.AcroForm.Fields):
            if i >= labels and "/TU" in f: del f["/TU"]
    if lang: pdf.Root.Lang = String("en-US")
    if tagged:
        tree = pdf.make_indirect(Dictionary(Type=Name.StructTreeRoot)); kids = []
        el = lambda s, **k: pdf.make_indirect(Dictionary(Type=Name.StructElem, S=Name("/" + s), P=tree, **k))
        kids += [el("H1" if i == 0 else "H2") for i in range(headings)] + [el("P") for _ in range(pages * 3)]
        for i in range(figures): kids.append(el("Figure", Alt=String("Map of the park")) if i < alt else el("Figure"))
        for i in range(tables): kids.append(el("Table", K=Array([el("TR", K=Array([el("TH" if i < headed else "TD"), el("TD")]))])))
        tree.K = Array(kids); pdf.Root.StructTreeRoot = tree; pdf.Root.MarkInfo = Dictionary(Marked=True)
    pdf.save(OUT / name, compress_streams=True, object_stream_mode=pikepdf.ObjectStreamMode.generate, deterministic_id=True)

make("building-permit-application.pdf", 6, "2024-02-11", fields=34, labels=0)
make("dog-license-form.pdf", 1, "2021-05-03", scan=1)
make("water-bill-payment-options.pdf", 2, "2025-08-19", tagged=True, lang=True, figures=2)
make("property-tax-appeal-form.pdf", 4, "2025-01-14", fields=22, labels=9, tagged=True, lang=True)
make("senior-meal-program-application.pdf", 3, "2023-09-27", scan=3)
make("park-shelter-rental-request.pdf", 2, "2026-03-02", fields=12, labels=12, tagged=True, lang=True, title=False)
make("trash-pickup-schedule-2026.pdf", 2, "2025-12-15", figures=1)
make("trash-pickup-schedule-2025.pdf", 2, "2024-12-12", figures=1)
make("trash-pickup-schedule-2024.pdf", 2, "2023-12-14", scan=2)
make("business-license-guide.pdf", 14, "2022-06-30")
make("fair-housing-complaint-form.pdf", 3, "2020-10-08", fields=18)
make("budget-2026.pdf", 96, "2025-11-20", tagged=True, lang=True, tables=41, headed=3, figures=12)
make("budget-2025.pdf", 91, "2024-11-19", tables=38)
make("budget-2024.pdf", 88, "2023-11-21")
make("council-minutes-2026-11-10.pdf", 7, "2026-11-12")
make("council-minutes-2019-03-05.pdf", 9, "2019-03-08", scan=9)
make("downtown-parking-study.pdf", 64, "2018-07-22", figures=20)
make("flood-map-panels.pdf", 12, "2017-04-10", scan=12, title=False)
make("centennial-history-booklet.pdf", 40, "2011-09-01", scan=40, title=False)
make("library-annual-report.pdf", 18, "2022-01-26", tagged=True, lang=True, figures=9, alt=2)
make("snow-emergency-routes.pdf", 1, "2025-10-30", tagged=True, lang=True, figures=1, alt=1)
make("recreation-registration-2026.pdf", 8, "2026-02-17", tagged=True, lang=True, tables=5, headed=5, figures=3, alt=3)
make("zoning-code-summary.pdf", 11, "2026-05-21", tagged=True, lang=True, tables=4, headed=4)
make("farmers-market-flyer.pdf", 1, "2016-06-04", scan=1, title=False)
make("bridge-inspection-letter.pdf", 2, "2015-08-13", scan=2)
make("employee-picnic-photos.pdf", 5, "2014-07-19", scan=5, title=False)
