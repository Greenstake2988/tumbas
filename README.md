# Tumbas Club (Docker)

App de marcador, torneos y ranking de tenis/pádel. Un solo contenedor (Node, sin dependencias) que sirve la app
y guarda todo en `data/db.json`, con respaldo diario en `data/backups/`.

## Armar desde el export de la app
1. En la app de claude.ai, como dueño, toca **Exportar para Docker** (arriba) y guarda `tumbas-docker-export.json`.
2. `python3 scripts/import-export.py tumbas-docker-export.json` (crea `public/index.html` y `seed/db.json`).

## Correr
```
docker compose up -d --build
```
Abre http://localhost:3000. La primera vez carga tus datos desde `seed/db.json`; después manda `data/db.json`.

- **Contraseña de edición (opcional):** `EDIT_PASSWORD=algo docker compose up -d`. Todos ven; solo quien entra en `/login` edita.
- **Respaldo manual:** http://localhost:3000/api/export
- **Actualizar la app:** repite el export y `docker compose up -d --build`.

Nota: la tipografía se baja de Google Fonts y el PDF usa jsPDF desde cdnjs; sin internet se ve con fuentes del sistema y el PDF no se genera.
