"""Regenerate chapter references from the unmodified source; standard library only."""
from pathlib import Path
import re
ROOT=Path(__file__).resolve().parents[1]
source=(ROOT/'_shared/taskbook-v2.txt').read_text(encoding='utf-8-sig')
for part in re.split(r'(?=^## \d+\.)',source,flags=re.M):
    match=re.match(r'## (\d+)\.',part)
    if match:
        (ROOT/'_shared'/f'requirement-{int(match[1]):02}.md').write_text(
            '---\ntype: requirement\nsource: taskbook-v2.txt\n---\n# '+part[3:],encoding='utf-8')
