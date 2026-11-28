"""Check a private native composition export against its fixed revision snapshot."""
import argparse
from collections import Counter
from contextlib import closing
from hashlib import sha256
import json
from pathlib import Path
import re
import sqlite3
import subprocess
from tempfile import TemporaryDirectory
import unicodedata

from PIL import Image

from content002_trace_audit import controlled_file, digest, readonly_uri
from content003_trace import private_output, write_trace


def normalized(text):
    return ''.join(c for c in unicodedata.normalize('NFKC', text) if c.isalnum())


def pixels(path):
    with Image.open(path) as image:
        rgb = image.convert('RGB')
        return rgb.size, sha256(rgb.tobytes()).hexdigest()


def check_export(library, folder):
    if re.match(r'^\\\\\?\\[a-zA-Z]:\\', str(library)):
        library = Path(str(library)[4:])
    library = library.resolve(strict=True)
    plan = json.loads(controlled_file(folder, 'snapshot.json').read_bytes())
    returned = json.loads(controlled_file(folder, 'export-paths.json').read_bytes())
    result = {}
    with closing(sqlite3.connect(readonly_uri(library / 'study.sqlite3'), uri=True)) as db:
        revision_ids = [row['revision_id'] for row in plan['paper']['entries']]
        if not revision_ids or revision_ids != [row['revision_id'] for row in plan['answers']['entries']]:
            raise ValueError('Paper and answer revision identities differ')
        expected_answer_text = []
        for role in ('paper', 'answers'):
            path = Path(returned[role]).resolve(strict=True)
            relative = path.relative_to(library / 'pdf')
            if len(relative.parts) != 2 or relative.name != f'{role}.pdf':
                raise ValueError('Export path is outside its assigned role')
            if not re.fullmatch(r'composition-[a-f0-9]{12}-[a-z0-9]+', relative.parts[0], re.I):
                raise ValueError('Unexpected composition directory')
            path = controlled_file(library, 'pdf/' + relative.as_posix())
            source_images = Counter()
            source_text = []
            for entry in plan[role]['entries']:
                raw, = db.execute('SELECT content_json FROM question_revision WHERE id=?',
                                  (entry['revision_id'],)).fetchone()
                revision = json.loads(raw)
                if revision['parts']:
                    raise ValueError('Use the structured fixture verifier for separate subpart blocks')
                expected_main = revision['stem' if role == 'paper' else 'answer']
                expected_analysis = revision['analysis'] if role == 'answers' else None
                if (entry['main'], entry['analysis']) != (expected_main, expected_analysis):
                    raise ValueError('Preview content differs from the fixed revision')
                for doc in filter(None, (expected_main, expected_analysis)):
                    for node in doc['content']:
                        if node['type'] == 'image':
                            attachment = node['attrs']['src'].split(':', 1)[1]
                            key, = db.execute('SELECT storage_key FROM attachment WHERE attachment_id=?',
                                              (attachment,)).fetchone()
                            source_images[pixels(controlled_file(library, 'attachments/' + key))] += 1
                        elif node['type'] == 'paragraph':
                            source_text.append(normalized(''.join(child['text'] for child in node.get('content', []))))
                        else:
                            raise ValueError('Use the rich-content fixture verifier for this node type')
            text = subprocess.check_output(['pdftotext', '-enc', 'UTF-8', str(path), '-'], timeout=45).decode()
            labels = re.findall(r'第\s*(\d+)\s*[题題]', unicodedata.normalize('NFKC', text))
            if labels != [str(index) for index in range(1, len(revision_ids) + 1)]:
                raise ValueError('Rendered question labels differ from the fixed plan')
            normalized_text = normalized(text)
            if any(fragment not in normalized_text for fragment in source_text):
                raise ValueError('Rendered answer or explanation differs')
            if role == 'paper':
                paper_text = normalized_text
            else:
                expected_answer_text = [fragment for fragment in source_text if len(fragment) >= 12]
            with TemporaryDirectory() as temp:
                prefix = Path(temp) / 'image'
                subprocess.run(['pdfimages', '-png', str(path), str(prefix)], check=True, timeout=45)
                rendered = Counter(pixels(image) for image in Path(temp).glob('image-*.png'))
                if rendered != source_images:
                    raise ValueError('Rendered image inventory differs from the fixed plan')
            subprocess.run(['pdftoppm', '-png', '-r', '100', str(path), str(folder / role)], check=True, timeout=45)
            result[role] = {'pages':text.count('\f'), 'matched_images':sum(rendered.values()),
                            'matched_text_blocks':len(source_text), 'sha256':digest(path)}
        if any(fragment in paper_text for fragment in expected_answer_text):
            raise ValueError('Answer or explanation appears on the question paper')
    return result | {'fixed_revision_count':len(revision_ids), 'answer_separation':True, 'controlled_paths':True}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('library', type=Path)
    parser.add_argument('evidence_folder', type=Path)
    args = parser.parse_args()
    folder = args.evidence_folder.resolve(strict=True)
    result_path = private_output(folder / 'render-verification.json')
    write_trace(result_path, check_export(args.library, folder))
