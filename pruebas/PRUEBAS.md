# Registro de pruebas — Cibercafé Nova (Entrega 3)

Este registro permite **repetir** cada prueba y ver su resultado. Cubre:

- el CRUD de la entidad principal (Computador),
- las entradas inválidas,
- el acceso restringido,
- el ciclo de sesión,
- la persistencia después de reiniciar Express.

Las pruebas de la API son automáticas y están en una colección de Postman. Las de la interfaz se hacen a mano.

| Dato | Valor |
|---|---|
| Versión probada (commit desplegado en EC2) | `5f3dc1a` — "V7 - Agrega confirmación de llegada con cancelación automática y aviso de PC ocupado" (01-12-2026 23:05) |
| URL pública | https://50-19-1-95.sslip.io |
| Fecha de ejecución | 01-12-2026, 23:28 a 23:33 (hora de Chile) |
| Herramienta | Postman Runner, contra la API publicada en EC2 (MongoDB Atlas) |
| Resultado global | **227 de 227 aserciones aprobadas, 0 fallas, 0 errores** |

| Corrida | Carpetas | Hora | Aserciones | Evidencia (en `docs/pruebas/evidencia/v2/`) |
|---|---|---|---|---|
| 1 | 0 a 5 y 8 (70 solicitudes) | 23:28 | 214 de 214 ✅ | `runner-parte1-resumen.png`, `runner-parte1-grid-1.png` (0.1–2.13), `runner-parte1-grid-2.png` (2.14–4.7, ⏳ falta agregar), `runner-parte1-grid-3.png` (4.7–8.12) |
| — | Reinicio de Express (`pm2 restart cibercafe-api`) | entre 23:28 y 23:32 | ↺ 2 → 3, proceso *online* | `pm2-antes.png`, `pm2-restart.png`, `pm2-despues.png` |
| 2 | 6 (persistencia después del reinicio) | 23:32 | 9 de 9 ✅ | `runner-parte2.png` |
| 3 | 7 (limpieza) | 23:33 | 4 de 4 ✅ | `runner-limpieza.png` |
| — | Historial en la web después de las pruebas | 23:34 | Aparecen "Confirmar llegada" (usuario cliente) y la sesión iniciada y finalizada | `historial-confirmacion.png` |

En la columna **Versión** de las tablas, "v2" se refiere al commit de arriba.

| Versión | Commit | Qué cambió | Estado de las pruebas |
|---|---|---|---|
| v1 | `5797679` (`v1/deploy-commit.png`) | Base de la Entrega 3 | Corrida completa 01-12-2026 20:41–21:00: 193/193 ✅. Evidencia en `evidencia/v1/`: `runner-parte1-resumen.png`, `runner-parte1-grid-1.png` (0.1–2.12), `runner-parte1-grid-2.png` (2.10–5.3), `pm2-*.png`, `runner-parte2.png`, `runner-limpieza.png`, `equipos-persistencia.png` |
| v2 | `5f3dc1a` (`deploy-commit.png`) | Confirmación de llegada, cancelación automática y aviso "ocupado hasta" | Corrida completa 01-12-2026 23:28–23:33: **227/227 ✅** (tablas de abajo, evidencia en `evidencia/v2/`) |

**Estados:** ✅ Pasa · ❌ Falla (se describe qué falló) · ⏳ Pendiente (aún no se ejecuta)

---

## 1. Cómo repetir las pruebas

### Archivos

| Archivo | Para qué sirve |
|---|---|
| `docs/pruebas/CibercafeNova.postman_collection.json` | La colección: 75 solicitudes en 9 carpetas, cada una con sus verificaciones (pestaña *Tests*) |
| `docs/pruebas/CibercafeNova.postman_environment.example.json` | Plantilla del entorno: la URL y las cuentas de prueba, **sin contraseñas** |
| `docs/pruebas/evidencia/` | Resultados exportados del Runner y capturas |

### Preparación (una sola vez)

1. En Postman, haz **Import** de los dos archivos JSON.
2. Abre el entorno **"Cibercafé Nova (completar)"** y completa:
   - `baseUrl`:
     - en EC2: `https://50-19-1-95.sslip.io`
     - en local: `http://localhost:3000`
     - sin `/` al final y **sin** `/api`, porque las rutas ya lo incluyen.
   - `adminEmail`/`adminPassword`, `operadorEmail`/`operadorPassword` y `clienteEmail`/`clientePassword`: son las cuentas que crea `npm run seed:usuarios` con los datos del `.env` del backend.
3. Selecciona ese entorno arriba a la derecha.
4. **Precondiciones de datos:**
   - Existe al menos una sala y al menos un PC en estado *Disponible*. Ambos quedan creados con `npm run seed`.
   - Las 3 cuentas están activas.
   - No se debe vaciar la base ni volver a sembrarla entre la parte 1 y la parte 2 de persistencia.

> ⚠️ No exportes ni subas el entorno con las contraseñas completadas. En el repositorio solo va la plantilla vacía.

### Ejecución

1. **Runner → carpetas 0 a 5 y 8** (en orden). Al terminar, la consola de Postman muestra la línea `ANTES del reinicio: {...}` con el `_id` y los valores del PC de persistencia.
2. **Reinicia solo Express**, sin tocar la base:
   - En EC2: `pm2 list` para ver el nombre del proceso, luego `pm2 restart <nombre>`. Revisa en `pm2 list` que el *uptime* volvió a 0 y que *restarts* subió en 1.
   - En local: `Ctrl + C` en la terminal del backend y luego `npm start`.
3. **Runner → carpetas 6 y 7**. La consola muestra `DESPUÉS del reinicio: {...}`, que debe ser idéntico a la línea de antes.
4. En cada corrida usa **Export Results** del Runner y guarda el archivo en `docs/pruebas/evidencia/`. Además, toma una captura del resumen del Runner y otra de `pm2 list` antes y después del reinicio.

Cada corrida usa códigos nuevos (`PC-T…` y `PC-P…`), así que la colección se puede repetir sin borrar nada a mano. La carpeta 7 deja la base como estaba: da de baja el PC de persistencia y cancela la reserva de prueba.

---

## 2. Casos de la API (Postman)

La columna **Solicitudes** indica qué ítems de la colección forman cada caso. Todas las respuestas con cuerpo se verifican además como JSON: es la prueba `[contrato]`, que corre en cada solicitud.

### 2.1 CRUD de Computador (criterios 1.1, 1.2 y 2.3)

| ID | Caso | Precondición | Solicitudes | Esperado | Obtenido | Evidencia | Versión |
|---|---|---|---|---|---|---|---|
| P01 | Crear un PC | Sesión de administrador (0.2) y una sala (0.5) | 1.1 | **201**. Devuelve `_id`, los datos enviados, `estado: Disponible` y `activo: true` | ✅ 201; `estado: Disponible`, `activo: true` (5/5) | `runner-parte1-grid-1.png` | v2 |
| P02 | Leer el mismo PC por `_id` y en el listado | P01 | 1.2, 1.3 | **200**. Mismo `_id` y código, sala poblada; el PC aparece en `GET /computadores` | ✅ 200; mismo `_id`, sala poblada; aparece en el listado (4/4 y 3/3) | `runner-parte1-grid-1.png` | v2 |
| P03 | Actualizar y volver a leer | P01 | 1.4, 1.5 | **200**. Nombre y hardware nuevos; al volver a consultar siguen cambiados; el código no cambia | ✅ 200; nombre y hardware nuevos al volver a leer (4/4 y 3/3) | `runner-parte1-grid-1.png` | v2 |
| P04 | Otro PC no se modifica | P03 | 0.6, 1.6, 1.8 | El PC no elegido conserva su nombre y sigue vigente | ✅ El otro PC conserva su nombre y sigue vigente (3/3 y 4/4) | `runner-parte1-grid-1.png` | v2 |
| P05 | Baja lógica (DELETE) | P01 | 1.7, 1.8, 1.9 | **204 sin cuerpo**. El PC ya no está en el listado de vigentes y sí en `/bajas`, con `activo: false` y `fechaBaja` | ✅ 204 sin cuerpo; fuera del listado; en `/bajas` con `activo: false` y `fechaBaja` (2/2, 4/4, 4/4) | `runner-parte1-grid-1.png` | v2 |
| P06 | Errores del contrato | P05 | 1.10, 1.11, 1.12 | Dar de baja dos veces: **409**. `_id` inexistente: **404**. `_id` mal formado: **400**. Todos con `mensaje` | ✅ 409, 404 y 400, todos con `mensaje` (3/3 cada uno) | `runner-parte1-grid-1.png` | v2 |

### 2.2 Validación en el servidor (criterio 1.3)

| ID | Caso | Precondición | Solicitudes | Esperado | Obtenido | Evidencia | Versión |
|---|---|---|---|---|---|---|---|
| P07 | Crear sin campos obligatorios | Sesión de administrador | 2.1 | **400**, "…son obligatorios" | ✅ 400 (3/3) | `runner-parte1-grid-1.png` | v2 |
| P08 | Tipo de dato incorrecto (`nombre: 7`) | — | 2.2 | **400**, `El campo "nombre" debe ser texto` | ✅ 400 (3/3) | `runner-parte1-grid-1.png` | v2 |
| P09 | Valores fuera de lo permitido | — | 2.3, 2.4 | Tipo de puesto `vip`: **400**. Sala inexistente: **400** | ✅ 400 y 400 (3/3 cada uno) | `runner-parte1-grid-1.png` | v2 |
| P10 | Código repetido | Un PC existente (0.6) | 2.5 | **409**, "Ya existe un computador con ese código" | ✅ 409 (3/3) | `runner-parte1-grid-1.png` | v2 |
| P11 | JSON mal escrito | — | 2.6 | **400** en JSON, "no es un JSON válido" (no una página HTML) | ✅ 400 en JSON (3/3) | `runner-parte1-grid-1.png` | v2 |
| P12 | Editar con nombre vacío | Un PC existente | 2.7, 2.8 | **400**, y el PC conserva su nombre original | ✅ 400; el PC conserva su nombre (3/3 y 3/3) | `runner-parte1-grid-1.png` | v2 |
| P13 | La base no cambió tras los rechazos | P07 a P11 | 2.9 | Misma cantidad de PCs vigentes que al inicio; no existe ningún `PC-X…` | ✅ Misma cantidad de PCs; ningún `PC-X…` (4/4) | `runner-parte1-grid-1.png` | v2 |
| P14 | Reserva con horario inválido | Sesión de cliente | 2.10, 2.11 | Fin antes del inicio: **400**. Horario que ya pasó: **400** | ✅ 400 y 400 (3/3 cada uno) | `runner-parte1-grid-1.png` | v2 |
| P15 | Regla de negocio: reservar un PC dado de baja | P05 | 2.12 | **409**, "…está dado de baja y no puede reservarse" | ✅ 409 (3/3) | `runner-parte1-grid-1.png` | v2 |
| P16 | Registro con datos inválidos | — | 2.13, 2.14 | Contraseña corta: **400**. Correo sin formato: **400** | ✅ 400 y 400 (3/3 cada uno) | `runner-parte1-grid-2.png` | v2 |

### 2.3 Acceso restringido (criterio 3.3)

| ID | Caso | Precondición | Solicitudes | Esperado | Obtenido | Evidencia | Versión |
|---|---|---|---|---|---|---|---|
| P17 | Sin sesión o con un token falso | — | 3.1, 3.2 | **401** en ambos | ✅ 401 y 401 (3/3 cada uno) | `runner-parte1-grid-2.png` | v2 |
| P18 | Rol sin permiso intenta escribir | Sesiones de cliente y operador | 3.3, 3.4, 3.5, 3.6 | **403** al crear (cliente y operador) y al dar de baja (operador). Después no existe `PC-Z1` ni `PC-Z2` y el PC sigue vigente | ✅ 403, 403 y 403; no existen `PC-Z1`/`PC-Z2` y el PC sigue vigente (4/4) | `runner-parte1-grid-2.png` | v2 |
| P19 | Rutas solo para personal o administrador | Sesiones de cliente y operador | 3.7 a 3.10 | **403**: el operador no ve usuarios; el cliente no ve historial ni incidencias y no cambia tarifas | ✅ 403 en las 4 solicitudes (3/3 cada una) | `runner-parte1-grid-2.png` | v2 |
| P20 | Propietario: reservas de otro cliente | Operador crea un cliente sin cuenta y una reserva para él (3.11, 3.12) | 3.13, 3.14, 3.15 | El cliente no ve la reserva ajena; al cancelarla recibe **403**; la reserva sigue `confirmada` | ✅ No la ve (3/3); 403 al cancelar (3/3); sigue `confirmada` (3/3) | `runner-parte1-grid-2.png` | v2 |

### 2.4 Login y ciclo de sesión (criterios 3.1 y 3.2)

| ID | Caso | Precondición | Solicitudes | Esperado | Obtenido | Evidencia | Versión |
|---|---|---|---|---|---|---|---|
| P21 | Credenciales inválidas | Cuenta de operador activa | 4.1, 4.2 | **401**, "Correo o contraseña incorrectos" (mismo mensaje en ambos casos) y sin token | ✅ 401 y 401, sin token (4/4 y 3/3) | `runner-parte1-grid-2.png` | v2 |
| P22 | Login válido e identidad | — | 0.2 a 0.4, 4.3, 4.4 | **200** con token y rol correcto. `/perfil` devuelve el usuario de la sesión. Nunca se devuelve `password` ni `passwordHash` | ✅ 200 con token y rol correcto en las 4 cuentas; perfil sin `passwordHash` (4/4) | `runner-parte1-grid-1.png`, `runner-parte1-grid-2.png` | v2 |
| P23 | El logout invalida el token | P22 | 4.5, 4.6, 4.7 | Logout: **204 sin cuerpo**. Con el mismo token, `/perfil` y `/sesiones` responden **401** "La sesión fue cerrada" | ✅ Logout 204 sin cuerpo; luego 401 "La sesión fue cerrada" en `/perfil` y `/sesiones` | `runner-parte1-grid-2.png` | v2 |

### 2.5 Persistencia después de reiniciar Express (criterio 2.2)

| ID | Caso | Precondición | Solicitudes | Esperado | Obtenido | Evidencia | Versión |
|---|---|---|---|---|---|---|---|
| P24 | Crear, modificar, reiniciar y consultar el mismo `_id` | Sesión de administrador. Se reinicia **solo** Express entre la carpeta 5 y la 6, con la misma base | 5.1 a 5.3 → **reinicio** → 6.1 a 6.3 | El token sigue válido. El mismo `_id` tiene exactamente los mismos valores que antes del reinicio (código, nombre, hardware, tipo, sala, fechas) y sigue en el listado | ✅ Token válido tras el reinicio; mismo `_id` y valores idénticos; sigue en el listado (9/9) | `runner-parte1-grid-3.png`, `pm2-*.png`, `runner-parte2.png` | v2 |

Para P24, anota los valores **antes y después** que imprime la consola de Postman:

| | `_id` | Código | Nombre | Hardware | Tipo |
|---|---|---|---|---|---|
| Antes del reinicio | `6b0f826c701e1cbd29695afd` | PC-P540328 | Persistencia editado | Ryzen 5, 16GB RAM | general |
| Después del reinicio | `6b0f826c701e1cbd29695afd` | PC-P540328 | Persistencia editado | Ryzen 5, 16GB RAM | general |

Además coinciden la sala (`6af8a476b780dedab260394b`), `createdAt` (`2026-12-02T02:29:00.746Z`) y `updatedAt` (`2026-12-02T02:29:01.366Z`). La línea completa de la consola de Postman se ve en `runner-parte2.png` (v2).

En la corrida v1 (`5797679`) también se cumplió: `_id 6b0f5b30b1b811f8dcd10808`, `PC-P495698`, mismos valores antes y después (evidencia en `evidencia/v1/`).

---

### 2.6 Confirmación de llegada (regla nueva, v2)

| ID | Caso | Precondición | Solicitudes | Esperado | Obtenido | Evidencia | Versión |
|---|---|---|---|---|---|---|---|
| P25 | No se reserva el mismo PC dos veces a la misma hora | Un PC con una reserva del cliente (8.1, 8.2) | 8.3 | **409**, "…ya tiene una reserva…" | ✅ 409, "…ya tiene una reserva…" (3/3) | `runner-parte1-grid-3.png` | v2 |
| P26 | Confirmar una reserva ajena | Reserva de otro cliente (3.12) | 8.4 | **403**, "Solo puedes confirmar tus propias reservas" | ✅ 403 (3/3) | `runner-parte1-grid-3.png` | v2 |
| P27 | Confirmar antes del plazo | Reserva que empieza en 30 días (3.12) | 8.5 | **409**, "Aún no puedes confirmar. Podrás hacerlo desde las HH:MM" | ✅ 409, "Aún no puedes confirmar…" (3/3) | `runner-parte1-grid-3.png` | v2 |
| P28 | Confirmar dentro del plazo inicia la sesión | Reserva que empieza en 1 minuto (8.2) | 8.6, 8.7, 8.8, 8.9 | **200**. Sesión `activa` ligada a la reserva hasta su fin; el PC queda `En_uso` con `ocupadoHasta` = fin de la reserva; confirmar otra vez da **409**; la reserva aparece con `enUso: true` | ✅ 200; sesión activa ligada a la reserva hasta su fin; PC `En_uso` con `ocupadoHasta` correcto; confirmar otra vez 409; `enUso: true` (4/4, 4/4, 3/3, 3/3) | `runner-parte1-grid-3.png`, `historial-confirmacion.png` | v2 |
| P29 | Al cobrar, el PC se libera y la reserva queda completada | P28 | 8.10, 8.11, 8.12 | Finalizar: **200** y PC `Disponible`; la reserva queda `completada`; el PC de prueba se da de baja (**204**) | ✅ Finalizar 200 y PC `Disponible`; reserva `completada`; baja 204 (3/3, 3/3, 1/1) | `runner-parte1-grid-3.png` | v2 |

## 3. Casos manuales en la interfaz (React)

| ID | Caso | Precondición | Pasos | Esperado | Obtenido | Evidencia | Versión |
|---|---|---|---|---|---|---|---|
| M01 | La identidad se recupera al recargar | Sesión iniciada en la web | Recargar con F5 | Sigue con la sesión y el menú de su rol | ⏳ | | |
| M02 | Logout en la web | M01 | Cerrar sesión. Luego escribir `/panel` en la barra de direcciones | Vuelve al inicio. Al entrar a `/panel` redirige al inicio y no muestra el panel | ⏳ | | |
| M03 | Persistencia vista en la interfaz | P24 terminado, antes de la carpeta 7 | Administración → Equipos, después del reinicio | Aparece el PC `PC-P…` con el nombre "Persistencia editado" | ✅ Aparece `PC-P495698 · Persistencia editado`, General, Disponible | `v1/equipos-persistencia.png` | v1 |
| M04 | Flujo principal: reserva y sesión | Cliente y operador | Cliente reserva en Salas → operador inicia la sesión del cliente → extiende → cobra | Cada paso muestra su resultado; el PC vuelve a *Disponible* y la sesión queda en Mi actividad / Historial | ⏳ | | |
| M05 | Uso en 390 px y 1366 px, y con teclado | — | Repetir M04 en los dos anchos (DevTools) y recorrer con Tab / Shift+Tab | El flujo se completa en ambos anchos, los campos tienen etiqueta y el foco es visible | ⏳ | | |
| M07 | Cancelación automática si no confirma | Cuenta de cliente | Reservar un PC desde la hora actual y **no** confirmar. Esperar 6 a 7 minutos después del inicio y recargar | La reserva aparece **Cancelada** con el texto "No confirmó su llegada a tiempo"; el PC vuelve a verde; en Historial (admin) aparece "Sistema (automático) · Cancelación automática" | ⏳ | | |
| M08 | Aviso al cliente y PC en rojo | Reserva del cliente que empieza dentro de 5 minutos | Entrar como cliente; presionar "Confirmar llegada" en el aviso amarillo de arriba. Luego, con otra cuenta, hacer clic en ese PC rojo | El aviso pide confirmar antes de HH:MM; al confirmar el PC pasa a rojo; al hacer clic en él aparece "ocupado hasta las HH:MM" y el formulario propone reservar desde esa hora | ⏳ | | |
| M06 | Secretos fuera del repositorio | — | `git ls-files \| grep -i env` | Solo aparece `backend/.env.example`; el `.env` no está versionado | ⏳ | | |

---

## 4. Fallos y pendientes

Cualquier caso con ❌ o ⏳ se anota aquí: qué pasó, la causa y si se corrigió (con el commit).

| Caso | Qué pasó | Causa | Estado / commit |
|---|---|---|---|
| — | Ningún caso automático falló | — | — |
| M01, M02, M04, M05, M06, M07, M08 | Pendientes de ejecutar a mano en la web | — | ⏳ |

**Observación durante las pruebas:** la primera corrida respondió **502 Bad Gateway** en todas las solicitudes. La instancia EC2 se había reiniciado y PM2 no estaba configurado para arrancar solo, así que Express estaba detenido; no era un fallo del código. Se corrigió con `pm2 start` + `pm2 save` + `pm2 startup`, y ahora Express arranca automáticamente al encender la instancia. Después de eso se repitió la corrida completa. Evidencia en `evidencia/v1/`: `incidente-pm2-vacio.png` (PM2 sin procesos), `incidente-502.png`, `incidente-pm2-start.png`, `incidente-pm2-startup.png` e `incidente-health-ok.png` (la API vuelve a responder).
