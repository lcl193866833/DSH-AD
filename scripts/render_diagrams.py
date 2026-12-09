"""Render local drawio node coordinates, embedded icons, and edge points to SVG."""
from pathlib import Path
import base64
import html
import re
import urllib.parse
import xml.etree.ElementTree as ET
import zlib

ROOT = Path(__file__).resolve().parents[1]

def render(source: Path, destination: Path):
    diagram = ET.parse(source).getroot().find('diagram')
    model = diagram.find('mxGraphModel')
    if model is None:
        model = ET.fromstring(urllib.parse.unquote(zlib.decompress(base64.b64decode(diagram.text), -15).decode()))
    cells = {cell.get('id'): cell for cell in model.iter('mxCell')}
    def geometry(cell):
        geo = cell.find('mxGeometry')
        return {k: float(geo.get(k, 0)) for k in ('x','y','width','height')} if geo is not None else dict(x=0,y=0,width=0,height=0)
    def center(cell):
        g = geometry(cell)
        return g['x']+g['width']/2, g['y']+g['height']/2
    vertices = [cell for cell in cells.values() if cell.get('vertex') and cell.find('mxGeometry').get('relative') != '1']
    min_x = min(geometry(c)['x'] for c in vertices)-35
    min_y = min(geometry(c)['y'] for c in vertices)-45
    max_x = max(geometry(c)['x']+geometry(c)['width'] for c in vertices)+35
    max_y = max(geometry(c)['y']+geometry(c)['height'] for c in vertices)+35
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{min_x} {min_y} {max_x-min_x} {max_y-min_y}" role="img">', '<defs><marker id="end" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0 L7 3.5 L0 7" fill="#667a90"/></marker></defs>']
    for cell in cells.values():
        if not cell.get('edge'): continue
        style = dict(part.split('=',1) for part in cell.get('style','').split(';') if '=' in part)
        geo = cell.find('mxGeometry')
        points=[]
        for endpoint in ('source', 'target'):
            other=cells.get(cell.get(endpoint))
            point=geo.find(f"mxPoint[@as='{endpoint}Point']")
            if other is not None:
                g=geometry(other)
                prefix='exit' if endpoint=='source' else 'entry'
                xy=(g['x']+g['width']*float(style.get(prefix+'X',.5)),g['y']+g['height']*float(style.get(prefix+'Y',.5)))
            elif point is not None:xy=(float(point.get('x',0)),float(point.get('y',0)))
            else:continue
            if endpoint=='target':
                points.extend((float(p.get('x',0)),float(p.get('y',0))) for p in geo.findall('Array/mxPoint'))
            points.append(xy)
        if len(points)<2:continue
        out.append(f'<polyline points="{" ".join(f"{x},{y}" for x,y in points)}" fill="none" stroke="{html.escape(style.get("strokeColor","#697d93"))}" stroke-width="{style.get("strokeWidth","1.5")}" marker-end="url(#end)"/>')
    for cell in vertices:
        style=dict(part.split('=',1) for part in cell.get('style','').split(';') if '=' in part)
        g=geometry(cell); x,y,w,h=[g[k] for k in ('x','y','width','height')]
        image=style.get('image')
        if image:
            if image.startswith('data:image/') and ';base64,' not in image:image=image.replace(',', ';base64,',1)
            out.append(f'<image x="{x}" y="{y}" width="{w}" height="{h}" href="{html.escape(image)}"/>')
            continue
        fill=style.get('fillColor','#fff');stroke=style.get('strokeColor','#9aabba')
        if cell.get('style','').startswith('text;'):fill=stroke='none'
        if 'rhombus' in cell.get('style',''):
            out.append(f'<polygon points="{x+w/2},{y} {x+w},{y+h/2} {x+w/2},{y+h} {x},{y+h/2}" fill="{fill}" stroke="{stroke}"/>')
        else:
            dash=' stroke-dasharray="8 8"' if style.get('dashed')=='1' else ''
            out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{8 if style.get("rounded")=="1" else 0}" fill="{fill}" stroke="{stroke}" stroke-width="{style.get("strokeWidth",1)}"{dash}/>')
        label=html.unescape(re.sub('<[^>]*>',' ',cell.get('value','')))
        label=re.sub(r'\s+',' ',label).strip()
        size=min(float(style.get('fontSize','13')),18)
        if label:out.append(f'<text x="{x+w/2}" y="{y+h/2+size*.35}" text-anchor="middle" fill="#263b50" font-family="Microsoft YaHei,Noto Sans CJK SC,sans-serif" font-size="{size}">{html.escape(label)}</text>')
    out.append('</svg>')
    destination.write_text('\n'.join(out),encoding='utf-8')

if __name__=='__main__':
    for name,output in [('network','topology'),('agent','framework')]:
        render(ROOT/'docs'/'sources'/f'{name}.drawio', ROOT/'public'/f'{output}.svg')
    print('Rendered both local drawio diagrams.')
