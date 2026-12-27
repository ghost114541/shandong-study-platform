"""Prepare only d1b1_populated_preservation's three isolated test backups."""
import sys, json, zipfile, hashlib
from pathlib import Path
base=Path(sys.argv[1])
seen=set()
for path in (base/'rich').glob('*/rich.knowbackup'):
    with zipfile.ZipFile(path) as z:
        manifest=json.loads(z.read('manifest.json'))
        version=manifest['schema_version']
        assert version in [9,10,11] and version not in seen
        assert hashlib.sha256(z.read('study.sqlite3')).hexdigest()==manifest['database_sha256']
        seen.add(version)
        data=path.read_bytes()
        with (base/f'rich-{version}.knowbackup').open('xb') as f:
            f.write(data)
        print(version,hashlib.sha256(data).hexdigest(),manifest['database_sha256'])
assert seen=={9,10,11}
