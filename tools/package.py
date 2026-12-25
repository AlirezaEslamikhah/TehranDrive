"""Export the distributable game and the editable project, without hosting metadata."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

base = Path(__file__).resolve().parent.parent
out = base / 'dist'
(base / 'TehranDrive.html').write_bytes((out / 'index.html').read_bytes())
paths = ['README.md', 'README.fa.md', '.gitignore', 'NOTICES.txt', 'package.json', 'package-lock.json', 'build.mjs']
for d in ['tools', 'assets', 'src']:
    paths.extend(str(f.relative_to(base)) for f in sorted((base/d).glob('*')) if f.is_file())
with ZipFile(out / 'TehranDrive.zip', 'w', ZIP_DEFLATED, compresslevel=8) as archive:
    archive.write(out / 'index.html', 'TehranDrive.html')
    for name in paths:
        archive.write(base / name, name)
with ZipFile(out / 'TehranDrive.zip') as archive:
    assert archive.testzip() is None
    assert archive.read('TehranDrive.html') == (out / 'index.html').read_bytes()
    assert len(archive.namelist()) == len(set(archive.namelist()))
    print('Verified archive:', len(archive.namelist()), 'files')
