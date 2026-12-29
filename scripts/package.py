"""Run after extension/build.py at the repository root."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import zipfile

version = re.search(r"const VERSION = '(\d+\.\d+\.\d+)'", Path('memory-module/marinara-memory-runtime.cjs').read_text()).group(1)
def check(ok, message):
    if not ok:
        raise SystemExit(message)

for doc in ('README.md', 'MANUAL-KO.md'):
    check(version in Path(doc).read_text()[:900], doc + ' version mismatch')
notes = Path('CHANGELOG.md').read_text().split('\n# ', 1)[0]
check(notes.startswith('# ' + version + '\n'), 'CHANGELOG version mismatch')
ext = Path('deliverable/memory-library-module.personal-extension.zip')
with zipfile.ZipFile(ext) as z:
    check(json.loads(z.read('manifest.json'))['config']['version'] == version, 'extension version mismatch')
    for f in ['extension.js','extension.css','manifest.json']:
        check(z.read(f) == (ext.parent / f).read_bytes(), f + ' mismatched')
out = Path('dist')
out.mkdir(exist_ok=True)
name = 'marinara-memory-module-' + version
package = out / (name + '.zip')
files = subprocess.check_output(['git','ls-files','-z']).decode().split('\0')[:-1]
with zipfile.ZipFile(package,'w',zipfile.ZIP_DEFLATED) as z:
    for f in sorted(files):
        check(Path(f).is_file() and not Path(f).is_symlink(), f)
        z.write(f, name + '/' + f)
with zipfile.ZipFile(package) as z:
    check(z.testzip() is None and z.read(name + '/' + str(ext)) == ext.read_bytes(), 'invalid ZIP')
(out / ext.name).write_bytes(ext.read_bytes())
(out / 'SHA256SUMS').write_text(''.join(hashlib.sha256(f.read_bytes()).hexdigest() + '  ' + f.name + '\n' for f in (package, ext)))
(out / 'notes.md').write_text(notes)
print('v' + version)
