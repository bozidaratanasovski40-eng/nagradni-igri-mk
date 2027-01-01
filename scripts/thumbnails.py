from pathlib import Path
from PIL import Image
import json

def build(root):
    sizes = {}
    for folder in ['covers','banners']:
        for path in (root/folder).glob('*.webp'):
            with Image.open(path) as img:
                if img.width <= 400:
                    continue
                key=path.relative_to(root).as_posix()
                dest=root/'thumbs'/key
                dest.parent.mkdir(parents=True,exist_ok=True)
                width=img.width
                img.thumbnail((400,img.height),Image.Resampling.LANCZOS)
                img.save(dest,quality=78,method=5)
                if dest.stat().st_size < path.stat().st_size:
                    sizes[key]=width
                else:
                    dest.unlink()
    (root/'thumbs.json').write_text(json.dumps(sizes, sort_keys=True)+'\n')
    print('Optimized',len(sizes),'images')

if __name__=='__main__':
    build(Path('public'))
