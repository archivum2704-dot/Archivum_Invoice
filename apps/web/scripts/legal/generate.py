"""Genera los textos legales de lib/legal/ (encargo del tratamiento, términos,
privacidad y declaración responsable) desde los .docx del abogado (docs/legal/). Los cambios marcados se toman como
aceptados y se omiten las notas «[PENDIENTE…]».

    pip install lxml && python3 apps/web/scripts/legal/generate.py
"""
import json, sys
import os
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
sys.path.insert(0, HERE)
from docx_items import items

import re
def dpa_heading(t, b):
    if '\n' in t: return False
    if re.match(r'^\d+(\.\d+)*\.\s+\S', t) and len(t) < 80 and not t.endswith('.'): return True
    if t.upper() == t and any(c.isalpha() for c in t) and len(t) < 90: return True
    return t in ('Categorías especiales de datos',)
def aviso_heading(t, b):
    return b and (bool(re.match(r'^\d+\. ', t)) or t.startswith('ANEXO'))
def build(path, skip_from=None, drop=(), is_heading=aviso_heading, title_lines=2):
    arts, cur = [], None
    pending_head = []
    seen_title = 0
    for kind, t, num, b in items(path):
        if kind == 'p':
            t = t.replace('\xa0', ' ').strip()
            if not t: continue
            if any(d in t for d in drop): continue
            if skip_from and t.startswith(skip_from): break
            if seen_title < title_lines:       # document title + date/version line
                seen_title += 1; continue
            if is_heading(t, b):
                pending_head.append(t); continue
            if pending_head:
                cur = {'heading': ' — '.join(pending_head), 'blocks': []}; arts.append(cur); pending_head = []
            if cur is None:
                cur = {'heading': '', 'blocks': []}; arts.append(cur)
            if num:
                if cur['blocks'] and cur['blocks'][-1]['type'] == 'list':
                    cur['blocks'][-1]['items'].append(t)
                else:
                    cur['blocks'].append({'type': 'list', 'items': [t]})
            elif '\n' in t:
                cur['blocks'].append({'type': 'quote', 'lines': [l.strip() for l in t.split('\n') if l.strip()]})
            else:
                cur['blocks'].append({'type': 'p', 'text': t})
        else:
            rows = [r for r in t[1:] if any(c.strip() for c in r)]   # skip header row and empty rows
            if pending_head:
                cur = {'heading': ' — '.join(pending_head), 'blocks': []}; arts.append(cur); pending_head = []
            cur['blocks'].append({'type': 'list', 'items': [f'{a.strip()}: {c.strip()}' for a, c in rows]})
    return arts

def emit(name, arts, out, header):
    with open(out, 'w') as f:
        f.write(header)
        f.write("import type { LegalArticle } from '@/components/legal-document'\n\n")
        f.write(f"export const {name}: LegalArticle[] = ")
        f.write(json.dumps(arts, ensure_ascii=False, indent=2))
        f.write("\n")

NOTE = "[PENDIENTE"
# El aviso legal del 3 de noviembre (docs/legal/aviso-legal-condiciones*.docx)
# lo sustituyen desde el 30 de noviembre los términos de abajo; ya no se genera.
dpa = build(os.path.join(ROOT, 'docs/legal/contrato-encargo-tratamiento.docx'), skip_from='FIRMA DE LAS PARTES', drop=(NOTE,), is_heading=dpa_heading)
H = lambda what: f"""// Generado desde el documento aprobado por el abogado (versión con los
// cambios del 2 de noviembre de 2026 aceptados). No editar a mano: si cambia
// el texto, se cambia el .docx y se vuelve a generar. {what}
"""
emit('ENCARGO_TRATAMIENTO', dpa, os.path.join(ROOT, 'apps/web/lib/legal/encargo-tratamiento.ts'), H('Sin el bloque de firmas: se acepta electrónicamente.'))
for n, a in (('dpa', dpa),):
    print(n, len(a), 'artículos'); print('  ', [x['heading'][:40] for x in a][:6], '...', [x['heading'][:40] for x in a][-4:])

# ── Textos del 23 de noviembre de 2026 (términos, privacidad y declaración) ──
# La política de cookies del 23 de noviembre no se publicó (no hablaba de
# Google Analytics ni del aviso); la sustituye la del 30 de noviembre, abajo.
def numbered_heading(t, b):
    return b and '\n' not in t and bool(re.match(r'^(\d+\.|[a-h]\)) ', t))
def decl_heading(t, b):
    return b and '\n' not in t and (bool(re.match(r'^\d+\. ', t)) or (t.upper() == t and len(t) < 40))
H2 = lambda what: f"""// Generado desde el documento del abogado del 23 de noviembre de 2026
// (docs/legal/). No editar a mano: si cambia el texto, se cambia el .docx y se
// vuelve a generar. {what}
"""
terminos = build(os.path.join(ROOT, 'docs/legal/terminos-condiciones-2026-11-23.docx'), is_heading=numbered_heading)
privacidad = build(os.path.join(ROOT, 'docs/legal/politica-privacidad-2026-11-23.docx'), is_heading=numbered_heading,
                   drop=('Última actualización: 23/11/2026',), title_lines=1)
declaracion = build(os.path.join(ROOT, 'docs/legal/declaracion-responsable-2026-11-23.docx'), is_heading=decl_heading,
                    drop=('Firma: ____',))
emit('TERMINOS', terminos, os.path.join(ROOT, 'apps/web/lib/legal/terminos.ts'), H2(''))
emit('PRIVACIDAD', privacidad, os.path.join(ROOT, 'apps/web/lib/legal/privacidad.ts'), H2('Sin el pie con los datos del responsable, que repite el apartado 1.'))
emit('DECLARACION_RESPONSABLE', declaracion, os.path.join(ROOT, 'apps/web/lib/legal/declaracion-responsable.ts'), H2('Sin las líneas de firma en blanco.'))
for n, a in (('terminos', terminos), ('privacidad', privacidad), ('declaracion', declaracion)):
    print(n, len(a), 'artículos'); print('  ', [x['heading'][:40] for x in a])

# ── Política de cookies del 30 de noviembre de 2026 ──
# Otro formato: títulos «1 · …» con estilo de título (sin negrita), viñetas por
# estilo (sin numeración) y una tabla de seis columnas (el inventario).
import zipfile
from lxml import etree
from docx_items import accepted_text, W
def build_cookies(path, title_lines=3):
    root = etree.fromstring(zipfile.ZipFile(path).read('word/document.xml'))
    arts, cur, seen = [], None, 0
    for el in root.find(W + 'body'):
        if el.tag == W + 'tbl':
            rows = [[accepted_text(tc).strip() for tc in tr.findall(W + 'tc')] for tr in el.findall(W + 'tr')]
            cur['blocks'].append({'type': 'table', 'head': rows[0], 'rows': [r for r in rows[1:] if any(r)]})
            continue
        if el.tag != W + 'p': continue
        t = accepted_text(el).replace('\xa0', ' ').strip()
        if not t: continue
        if seen < title_lines:
            seen += 1; continue
        st = el.find(f'{W}pPr/{W}pStyle')
        style = st.get(W + 'val') if st is not None else ''
        if re.match(r'^\d+ · ', t) and '\n' not in t:
            cur = {'heading': t.replace(' · ', '. ', 1), 'blocks': []}; arts.append(cur); continue
        if 'List' in style:
            if cur['blocks'] and cur['blocks'][-1]['type'] == 'list':
                cur['blocks'][-1]['items'].append(t)
            else:
                cur['blocks'].append({'type': 'list', 'items': [t]})
        elif '\n' in t:
            cur['blocks'].append({'type': 'quote', 'lines': [l.strip() for l in t.split('\n') if l.strip()]})
        else:
            cur['blocks'].append({'type': 'p', 'text': t})
    return arts
cookies = build_cookies(os.path.join(ROOT, 'docs/legal/politica-cookies-2026-11-30.docx'))
emit('COOKIES', cookies, os.path.join(ROOT, 'apps/web/lib/legal/cookies.ts'),
     """// Generado desde el documento del abogado del 30 de noviembre de 2026
// (docs/legal/politica-cookies-2026-11-30.docx). No editar a mano: si cambia el
// texto, se cambia el .docx y se vuelve a generar.
""")
print('cookies', len(cookies), 'artículos'); print('  ', [x['heading'][:40] for x in cookies])
