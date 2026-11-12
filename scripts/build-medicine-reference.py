"""Extract the supplied workbook into immutable name-keyed reference assets (no store data)."""
import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile
from lxml import etree

def key(name):
    return ' '.join(name.strip().lower().split())

def shard(name):
    value = 0
    raw = key(name).encode('utf-16-le')
    for i in range(0, len(raw), 2):
        value = (value * 31 + int.from_bytes(raw[i:i+2], 'little')) & 0xffffffff
    return value % 64

def build(source, output):
    output.mkdir(parents=True, exist_ok=True)
    ns = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
    records = [{} for _ in range(64)]
    audit = {'rows': 0, 'missingComposition': 0, 'withSubstitutes': 0, 'conflictingNames': [], 'blankNames': 0}
    with ZipFile(source) as z:
        shared = []
        if 'xl/sharedStrings.xml' in z.namelist():
            with z.open('xl/sharedStrings.xml') as stream:
                for _, element in etree.iterparse(stream, events=('end',), tag='{'+ns['m']+'}si'):
                    shared.append(''.join(element.itertext()))
                    element.clear()
        with z.open('xl/worksheets/sheet1.xml') as stream:
            for _, element in etree.iterparse(stream, events=('end',), tag='{'+ns['m']+'}row'):
                fields = {}
                for cell in element.findall('m:c', ns):
                    col = ''.join(c for c in cell.get('r', '') if c.isalpha())
                    val = cell.find('m:v', ns)
                    inline = cell.find('m:is', ns)
                    text = (val.text or '') if val is not None else ''.join(inline.itertext()) if inline is not None else ''
                    fields[col] = shared[int(text)] if cell.get('t') == 's' else text
                element.clear()
                if fields.get('A') == 'Medicine Name':
                    continue
                name = fields.get('A', '').strip()
                if not name:
                    audit['blankNames'] += 1
                    continue
                prescription = fields.get('B', '').strip().lower()
                row = {'name': name, 'prescription': True if prescription in ('1', 'true') else False if prescription in ('0', 'false') else None,
                       'composition': fields.get('C', '').strip(),
                       'substitutes': [fields[c].strip() for c in 'DEFG' if fields.get(c, '').strip()],
                       'sideEffects': [fields[c].strip() for c in 'HIJ' if fields.get(c, '').strip()],
                       'uses': [fields[c].strip() for c in 'KLM' if fields.get(c, '').strip()],
                       'chemicalClass': fields.get('N', '').strip(), 'therapeuticClass': fields.get('O', '').strip()}
                group = records[shard(name)].setdefault(key(name), [])
                if group and row not in group:
                    audit['conflictingNames'].append(name)
                if row not in group:
                    group.append(row)
                audit['rows'] += 1
                audit['missingComposition'] += not bool(row['composition'])
                audit['withSubstitutes'] += bool(row['substitutes'])
    known = set(k for bucket in records for k in bucket)
    unresolved = set(s for bucket in records for group in bucket.values() for row in group for s in row['substitutes'] if key(s) not in known)
    audit['unresolvedSubstituteNames'] = len(unresolved)
    audit['unresolvedExamples'] = sorted(unresolved)[:30]
    version = hashlib.sha256(source.read_bytes()).hexdigest()[:16]
    for i, bucket in enumerate(records):
        (output / f'details-{i}.json').write_text(json.dumps(bucket, ensure_ascii=False, separators=(',', ':')))
    (output / 'audit.json').write_text(json.dumps({'source': source.name, 'version': version, **audit}, indent=2))
    print(json.dumps({'version': version, **{k: v for k, v in audit.items() if not isinstance(v, list)}}))

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    build(args.source, args.output)