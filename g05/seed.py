from PIL import Image,ImageDraw
from pathlib import Path
import sqlite3,shutil,json
s=Path('../g05-build/seed')
s.mkdir()
for name in 'active config backup candidate retained'.split():
    (s/name).mkdir()
a=s/'active'
im=Image.new('RGB',(480,320),'white')
ImageDraw.Draw(im).polygon([(50,260),(300,70),(300,260)],outline='blue',width=4)
im.save(a/'sample.png')
im.save(a/'paper.pdf')
(a/'questions.json').write_text('[{"question":"3+2","score":"2.50"}]')
(s/'config/root.json').write_text(json.dumps(dict(active='active',candidate='candidate',retained='retained')))
(s/'config/profile.lock').touch()
db=a/'study.sqlite3'
c=sqlite3.connect(db)
c.execute('create table demo(score text)')
c.execute("insert into demo values('2.50')")
c.commit()
for name in ('backup','candidate','retained'):
    shutil.copyfile(db,s/name/'copy.db')
c.execute('begin immediate')
c.execute("update demo set score='0'")
shutil.copyfile(str(db)+'-journal',s/'journal')
c.rollback()
c.execute('pragma journal_mode=wal')
c.execute("insert into demo values(null)")
c.commit()
for ext in ('-wal','-shm'):
    shutil.copyfile(str(db)+ext,s/('temp'+ext))
c.close()
for ext in ('-wal','-shm'):
    (s/('temp'+ext)).rename(str(db)+ext)
(s/'journal').rename(str(db)+'-journal')
