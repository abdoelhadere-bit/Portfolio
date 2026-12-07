"""Bundle public assets in the Worker; serve large model/runtime assets from an immutable source revision."""
import base64,json,mimetypes,shutil
from pathlib import Path
root=Path(__file__).resolve().parents[1]
dist=root/'dist'
(dist/'server').mkdir(parents=True,exist_ok=True)
(dist/'.openai').mkdir(exist_ok=True)
assets={}
for path in (root/'public').rglob('*'):
    if path.is_file() and 'runtime' not in path.parts:
        key='/'+path.relative_to(root/'public').as_posix()
        assets[key]=[mimetypes.guess_type(path)[0] or 'application/octet-stream',base64.b64encode(path.read_bytes()).decode()]
(dist/'server/index.js').write_text('const assets='+json.dumps(assets)+';\n'+(root/'hosting/worker.js').read_text())
shutil.copy(root/'.openai/hosting.json',dist/'.openai/hosting.json')
