# ReMarket 2.0: backend con mapas y rutas reales

Stack: FastAPI + SQLAlchemy (SQLite en local, PostgreSQL en Docker) · OSRM (rutas por calle) · Nominatim (geocodificación) · Leaflet + OpenStreetMap (mapa).

## Arranque rápido (sin Docker)
```bash
pip install -r requirements.txt
# Para probar rutas reales sin instalar OSRM (servidor demo, solo desarrollo):
export OSRM_URL=https://router.project-osrm.org
uvicorn app.main:app --reload
```
Abre http://localhost:8000 (interfaz) o http://localhost:8000/docs (API). Sin OSRM disponible, el sistema usa distancias estimadas y lo indica en pantalla.

## Desplegar la aplicación web en Railway

La interfaz y la API se sirven desde el mismo servicio FastAPI; no hace falta desplegar `frontend` por separado. El repositorio incluye un `Dockerfile` y la aplicación escucha en el puerto asignado por Railway.

1. Sube este proyecto a un repositorio de GitHub accesible desde tu cuenta de Railway.
2. En Railway, crea un proyecto con **New Project → Deploy from GitHub repo** y selecciona el repositorio. Si Railway pregunta por el directorio raíz, usa `/` (raíz del repositorio).
3. En el proyecto Railway agrega un servicio **PostgreSQL**. No expongas la base de datos a Internet.
4. En las variables del servicio de la aplicación agrega:

   | Variable | Valor |
   | --- | --- |
   | `DATABASE_URL` | Referencia al servicio PostgreSQL, por ejemplo `${{Postgres.DATABASE_URL}}`. Usa el nombre exacto de tu servicio de base de datos. |
   | `SECRET_KEY` | Secreto aleatorio largo, generado localmente (comando abajo). |
   | `ADMIN_USER` | Nombre de usuario que usarás para iniciar sesión. |
   | `ADMIN_PASSWORD` | Contraseña inicial fuerte y única para ese usuario. |
   | `SEED_DEMO` | `0` para evitar cargar registros de demostración. |
   | `NOMINATIM_UA` | Identificador de la aplicación con un correo o contacto real, por ejemplo `ReMarket/2.0 (tu-correo@dominio.cl)`. |
   | `OSRM_URL` | Opcional. De forma inicial usa `https://router.project-osrm.org`; para uso sostenido configura un proveedor o servidor propio. |
   | `GEMINI_API_KEY` | Opcional. Habilita respuestas de IA en el asistente; sin ella se usan respuestas básicas. |

   Para generar un secreto desde PowerShell, ejecuta `python -c "import secrets; print(secrets.token_urlsafe(48))"` y copia el resultado en Railway. Genera valores diferentes para `SECRET_KEY` y `ADMIN_PASSWORD`; no los publiques ni los guardes en el repositorio. La referencia de `DATABASE_URL` debe apuntar al nombre real que tenga el servicio PostgreSQL en tu proyecto.

5. Revisa y despliega las variables pendientes. Railway construirá el Dockerfile; cuando el despliegue termine, genera un dominio público desde **Settings → Networking → Generate Domain**.
6. Abre el dominio generado. La interfaz estará en `/` y la documentación de la API en `/docs`. Inicia sesión con `ADMIN_USER` y `ADMIN_PASSWORD`.

En una base vacía, la aplicación crea las tablas al arrancar. `ADMIN_PASSWORD` solo crea el usuario inicial si todavía no hay usuarios; cambiar esa variable después no cambia la contraseña guardada. `SEED_DEMO=0` evita datos de muestra. El archivo local `remarket.db` no se copia automáticamente a Railway: si necesitas conservar datos existentes, hay que migrarlos explícitamente a PostgreSQL antes de poner la aplicación en uso.

El servidor demo de OSRM, los servicios públicos de OpenStreetMap/Nominatim y las teselas de mapas son para pruebas y tienen límites de uso. Para operación real, usa servicios propios o un proveedor con condiciones adecuadas y verifica los datos del sistema antes de utilizarlo en procesos oficiales.

## Producción con OSRM propio (Docker)
```bash
mkdir osrm-data && cd osrm-data
wget https://download.geofabrik.de/south-america/chile-latest.osm.pbf
# Recomendado: recortar a tu zona para ahorrar memoria (requiere osmium-tool)
osmium extract -b -72.3,-30.7,-70.5,-29.4 chile-latest.osm.pbf -o region.osm.pbf
docker run -t -v "${PWD}:/data" osrm/osrm-backend osrm-extract -p /opt/car.lua /data/region.osm.pbf
docker run -t -v "${PWD}:/data" osrm/osrm-backend osrm-partition /data/region.osrm
docker run -t -v "${PWD}:/data" osrm/osrm-backend osrm-customize /data/region.osrm
cd .. && docker compose up --build
```

## Cómo funciona la ruta
1. `/table` de OSRM entrega la matriz real de tiempos y distancias entre base, donantes y beneficiarios.
2. Se ordenan los retiros y luego las entregas (vecino más cercano + 2-opt) sobre esa matriz.
3. `/route` de OSRM devuelve la geometría por calle, los km y los minutos finales.
4. Costo = km × `COSTO_KM` + retiros × `FIJO_RETIRO` (variables de entorno, CLP).

## Endpoints
`POST /api/login` · `GET/POST /api/places` · `GET /api/geocode?q=` · `GET/POST /api/productos` · `GET /api/productos/certificado/{donante_id}` · `POST /api/asignar` · `POST /api/productos/{id}/entregar` · `GET/POST /api/vehiculos` · `PUT/DELETE /api/vehiculos/{id}` · `POST /api/rutas/planificar` · `GET /api/rutas/ultima` · `GET /api/indicadores` · `POST /api/chat`

En **Registrar**, al agregar un donante o beneficiario, selecciona La Serena o Coquimbo, escribe al menos tres caracteres y pulsa **Buscar direcciones en el mapa**. Elige un resultado para completar la dirección y guardar sus coordenadas reales. La búsqueda se limita a la comuna seleccionada y se ejecuta solo al pulsar el botón.

Al registrar productos, los kilos deben ser positivos y la fecha de vencimiento, si se indica, debe ser posterior a hoy. Los productos que ya vencieron se marcan como tales en **Clasificar**.

### Swagger interactivo

Abre `http://localhost:8000/docs` para consultar las operaciones agrupadas por área. Los modelos de solicitud incluyen ejemplos JSON. Para probar rutas protegidas, ejecuta `POST /api/login`, copia el valor de `token` y pulsa **Authorize**; pega el token sin escribir el prefijo `Bearer` (Swagger lo añade automáticamente). Los endpoints públicos de documentación no requieren inicio de sesión.

## Certificado de donación en PDF

`GET /api/productos/certificado/{donante_id}` genera y descarga un PDF para un donante. La ruta está bajo el router autenticado: envía `Authorization: Bearer <token>`. El identificador debe ser un UUID válido. El endpoint busca al donante y reúne sus productos cuyo estado logístico sea `Entregado`; responde `404` si el donante no existe y `400` si no tiene productos entregados.

La generación está implementada en `app/reports.py` con ReportLab. El endpoint de `app/main.py` prepara los datos, llama a `generar_pdf_certificado_bytes(...)` y devuelve los bytes con `Content-Type: application/pdf` y disposición de descarga. Para probarlo:

En la pestaña **Seguimiento**, al registrar una entrega, la fila del producto cambia a `Entregado` y aparece el botón **Descargar certificado**. El botón descarga el certificado del donante; este incluye todos sus productos entregados hasta ese momento.

1. Instala las dependencias con `pip install -r requirements.txt` e inicia la aplicación.
2. Inicia sesión en `POST /api/login` para obtener un token.
3. Consulta `GET /api/productos` y toma el `donante_id` de un producto con `status: "Entregado"`.
4. Descarga el archivo:

```bash
curl -H "Authorization: Bearer <token>" \
  -o certificado.pdf \
  "http://localhost:8000/api/productos/certificado/<donante_id>"
```

El archivo debe comenzar con la firma `%PDF-`; ábrelo con un lector PDF para revisar el diseño y los datos. Si no existen productos entregados, completa el flujo de asignación, planificación y entrega antes de probar este endpoint.

Instala también las herramientas de prueba con `pip install -r requirements-dev.txt` y ejecuta la suite con `python -m pytest`. Para probar solo la generación PDF: `python -m pytest tests/test_reports.py -q`.

### Estructura del documento

1. **Encabezado:** título del certificado y referencia legal.
2. **Datos generales:** folio, fecha de emisión, donante, beneficiario y operador logístico.
3. **Resumen de métricas:** kilos rescatados, costo estimado, impuesto calculado y CO₂ estimado.
4. **Detalle de productos:** nombre, categoría, peso, vencimiento e indicador de inspección.
5. **Declaración final:** texto de respaldo y monto calculado.

### Datos y consideraciones antes de usarlo oficialmente

- Los valores de cálculo están fijos en `app/reports.py`: `$4.500 CLP/kg`, tasa del `40%` y `1,5 kg de CO₂/kg`. Son supuestos del reporte, no valores obtenidos de libros contables ni cálculos tributarios o ambientales verificados.
- El endpoint usa RUT de donante y beneficiario, nombre del beneficiario y RUT del operador definidos actualmente en el código. Deben reemplazarse por datos verificados y asociados a cada operación antes de emitir documentos reales.
- El indicador de inspección aparece como aprobado, pero el modelo de productos no registra una inspección individual. No debe interpretarse como evidencia sanitaria hasta integrar una fuente de inspección verificable.
- El folio se genera aleatoriamente al descargar y no se persiste; descargar de nuevo produce otro folio. El reporte tampoco guarda una copia inmutable de los datos utilizados.
- La redacción tributaria y las referencias legales del PDF deben ser revisadas por profesionales contables y legales. No usarlo como certificado oficial ni como comprobante de deducción o exención hasta validar el tratamiento aplicable y los datos de respaldo.
- `reportlab` está declarado en `requirements.txt`; si se instala el proyecto con otro mecanismo, asegúrate de incluir esa dependencia.

## Antes de salir a producción
- Los servidores públicos de OSM (tiles, Nominatim) y el demo de OSRM tienen límites de uso: usa instancias propias o un proveedor de mapas.
- Agrega autenticación por tipo de actor y migraciones (Alembic).
- Para varios vehículos, capacidad o ventanas horarias, reemplaza el optimizador de `routing.py` por Google OR-Tools usando la misma matriz.
