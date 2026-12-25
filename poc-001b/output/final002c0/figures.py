"""Generate original diagrams and a two-page synthetic source. No library access."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import pymupdf

root = Path(__file__).parent
font = ImageFont.load_default(size=20)
for key in ('C10', 'C11', 'C14'):
    image = Image.new('RGB', (480, 210), 'white')
    d = ImageDraw.Draw(image)
    def line(*points):
        d.line(points, fill='#174568', width=4)
    def label(x, y, text):
        d.text((x, y), text, font=font, fill='black')
    if key == 'C10':
        line(60, 30, 60, 125, 420, 125, 420, 30)
        d.ellipse((35, 40, 85, 90), fill='white', outline='black', width=3)
        label(53, 51, 'A')
        d.rectangle((190, 110, 290, 140), fill='white', outline='black', width=3)
        label(234, 112, 'R')
        line(140, 125, 140, 180, 340, 180, 340, 125)
        d.ellipse((215, 155, 265, 205), fill='white', outline='black', width=3)
        label(233, 166, 'V')
        label(53, 2, '+')
        label(190, 2, 'DC supply')
        label(417, 2, '-')
    if key == 'C11':
        line(70, 50, 70, 180, 200, 180, 200, 50)
        d.rectangle((65, 40, 205, 55), fill='#65594c')
        line(135, 80, 135, 20, 350, 20, 350, 160)
        line(290, 65, 290, 180, 410, 180, 410, 65)
        for x, y, name in [(72, 120, 'X'), (292, 100, 'Y')]:
            d.rectangle((x+1, y, x+105, 176), fill='#afdeef')
            label(x+12, y+5, name)
        line(350, 80, 350, 160)
    if key == 'C14':
        line(25, 55, 25, 10, 15, 25)
        label(35, 7, 'N')
        for i, x in enumerate([110, 340]):
            d.ellipse((x-6, 94, x+6, 106), fill='black')
            label(x-7, 62, 'AB'[i])
        line(110, 160, 225, 160)
        label(142, 165, '5 km')
    image.save(root / (key + '.png'))

pdf = pymupdf.open()
for text in ['C16   Tank at noon: 18 L. No inflow. See page 2.',
             'C16   Drain: 2 L/min for 4 min. How much remains?']:
    pdf.new_page(width=500, height=240).insert_text((25, 90), text, fontsize=15)
pdf.save(root / 'C16.pdf', no_new_id=True, use_objstms=1, deflate=True)
with pymupdf.open(root / 'C16.pdf') as check:
    assert len(check) == 2
    for page, token in zip(check, ['18 L', '2 L/min']):
        assert token in page.get_text()
        assert min(page.get_pixmap().samples) < 128
        print(page.number + 1, page.get_text().strip())
