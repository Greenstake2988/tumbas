#!/usr/bin/env python3
"""Convierte el archivo tumbas-docker-export.json (botón "Exportar para Docker" de la app)
en public/index.html y seed/db.json. Uso: python3 scripts/import-export.py ruta/al/export.json"""
import json, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
b = json.load(open(sys.argv[1], encoding='utf-8'))
(root / 'public' / 'index.html').write_text(b['app'], encoding='utf-8')
(root / 'seed' / 'db.json').write_text(json.dumps(b['data'], ensure_ascii=False), encoding='utf-8')
d = b['data']
print('index.html listo; datos:', {k: len(v) for k, v in d.items()})
