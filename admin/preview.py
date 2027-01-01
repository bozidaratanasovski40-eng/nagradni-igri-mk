"""Static previews must never receive moderation data or collect credentials."""
from pathlib import Path
import sys

dest=Path(sys.argv[1]).resolve()
if dest.name!='admin.html' or dest.is_relative_to(Path(__file__).resolve().parents[1]):
    raise ValueError('Expected an external static preview admin.html')
dest.write_bytes(Path(__file__).with_name('paused.html').read_bytes())
