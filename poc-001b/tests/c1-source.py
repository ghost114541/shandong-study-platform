"""Two original single-page source sheets for the isolated scoring workflow."""
from pathlib import Path
import pymupdf as pdf

for key, subject, stem, a, b in [
    ('C04', '数学', '给定函数 f(x) = 2x + 3。', '求 f(4)。  （1.25 分）', '解 f(x) = 1。  （1.75 分）'),
    ('C05', '物理', '小车沿直线匀速行驶，6 秒走了 24 米。', '求速度大小。  （0.25 分）', '再走 3 秒，新增路程是多少？  （未标分）')
]:
    doc = pdf.open()
    page = doc.new_page(width=540, height=440)
    ink = (0.06, 0.27, 0.32)
    page.draw_rect((0,0,540,80), fill=ink, color=ink)
    def line(y, text, size=15, color=ink):
        page.insert_text((32,y),text,fontname='china-s',fontsize=size,color=color)
    line(48, '知卷 / 原创合成试卷 / '+subject, 19, (1,1,1))
    line(122, key+'    计算题',18)
    line(165, stem)
    line(211, '（1）'+a)
    line(258, '（2）'+b)
    if key=='C05':
        line(322, '附题 Z  观察记录是否完整？  （明确为 0 分）',13)
    page.draw_line((32,377),(508,377),color=ink)
    line(404, '仅供隔离测试    /    第 1 页，共 1 页',11)
    path=Path(__file__).with_name(key+'.pdf')
    doc.save(path, no_new_id=True, deflate=True)
    text=pdf.open(path)[0].get_text()
    assert all(x in ''.join(text.split()) for x in (['1.25','1.75'] if key=='C04' else ['0.25','未标分','明确为0分']))
    print(key,'PASS')
