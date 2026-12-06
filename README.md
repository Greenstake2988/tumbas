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

- **Roles:** cualquiera con el enlace ve sin cuenta (visitante). En `/login` se entra con contraseña:
  `EDIT_PASSWORD` = usuario normal (marca puntos, crea torneos y jugadores) y `ADMIN_PASSWORD` = administrador (todo, incluido Reiniciar datos y `/api/export`).
  Ejemplo: `ADMIN_PASSWORD=clave1 EDIT_PASSWORD=clave2 docker compose up -d` (o ponlas en un archivo `.env`). Sin ninguna, todos son admin (solo para red local).
- **Respaldo manual (admin):** http://localhost:3000/api/export
- **Actualizar la app:** repite el export y `docker compose up -d --build`.

Nota: la tipografía se baja de Google Fonts y el PDF usa jsPDF desde cdnjs; sin internet se ve con fuentes del sistema y el PDF no se genera.
