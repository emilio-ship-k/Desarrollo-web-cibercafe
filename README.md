#  Cibercafé Nova -- Desarrollo Web - Sección 4
 
Este proyecto consiste en el maquetado estructural de un sistema web para la administración y control operativo de "Cibercafé Nova". El objetivo es proporcionar una interfaz que simule la gestión de disponibilidad de equipos, reservas de clientes e incidencias técnicas.  
 
![cibercafe_nova, logo del cibercafe](pagina_web/images/logo.png)
 
### Equipo
 
-> Sebastián Quezada  
-> Emilio Bueno  
-> Jonathan Nuñez  
 
### Links referidos a las paginas
 
Links de las direcciones de las ip elástica:  
http://100.61.52.146/  
o  
http://50.19.1.95/  

### Links del Hito 3
 
Aplicación publicada (HTTPS):  
https://50-19-1-95.sslip.io  
o  
https://100-61-52-146.sslip.io  
  
Link de la presentación (PPT):  
https://docs.google.com/presentation/d/1D7EpK1aJ9JGm6b6xIpXODZSz1Ec0XQ5V7QwzEllwjDA/edit?slide=id.p#slide=id.p  
 
Link github:
https://github.com/emilio-ship-k/Desarrollo-web-cibercafe.git
 
## Estado Hito 1:
 
Boceto de página web en formato visual, hecha en HTML y CSS estático.  
Todavia no se utilizara javascript.  
 
### Estructura de Páginas
 
El sistema está compuesto por cuatro vistas principales interconectadas:  
  
index.html (Inicio): Landing page del cibercafé. Incluye información de los servicios y un popup nativo de inicio de sesión administrativo utilizando el atributo HTML popover.  
  
panel.html (Dashboard): Módulo operativo que consolida la disponibilidad del local. Utiliza tablas para estructurar las sesiones activas, los horarios de las próximas reservas y una lista de incidencias técnicas.  
  
salas.html (Inventario Visual): Vista general de los equipos distribuidos por zonas (General, Gaming, Grupos). Emplea listas para categorizar visualmente el estado de cada PC (disponible, en uso, reservado, fuera de servicio).  
  
detalles.html (Ficha Técnica): Vista individual de un equipo. Organiza las especificaciones de hardware, datos de sesión y alertas utilizando listas de descripción.  
  
## Estado Hito 2: Prototipo Interactivo en React
Migración completa de la maqueta estática HTML/CSS a React.js (usando Vite). Se implementaron validaciones de formularios y renderizado dinámico mediante métodos de JavaScript.
 
### Estructura de Módulos (Componentes Principales)
 
* **Home.jsx (Inicio):** Landing page del cibercafé, con tarjetas de acceso a los módulos operativos y popup interactivo de inicio de sesión y registro.
* **Panel.jsx (Dashboard):** Módulo operativo que consolida la disponibilidad del local. Utiliza tablas para estructurar las sesiones activas, los horarios de las próximas reservas y una lista de incidencias técnicas.
* **Salas.jsx (Inventario Visual):** Mapa interactivo de los 30 computadores distribuidos por zonas. Emplea listas para categorizar visualmente el estado de cada PC (disponible, en uso, reservado, fuera de servicio), además cuenta con un buscador para filtrar los PC (por sala y estado).
* **Detalles.jsx (Flujo Principal):** Vista individual de un equipo. Organiza las especificaciones de hardware, datos de sesión y alertas utilizando listas de descripción. Además, ahora posee un menú para realizar el cambio de estado operativo de manera rápida si necesita alguna modificación.
* **Sesiones.jsx (Nuevo Módulo):** Control de turnos y caja. Permite iniciar equipos disponibles, sumar bloques de tiempo y generar recibos de cobro dinámicos calculados matemáticamente.
* **Reservas.jsx (Nuevo Módulo):** Sistema de agendamiento preventivo con validación para impedir solapamientos u horas de término erróneas.
* **Incidencias.jsx (Nuevo Módulo):** Registro de soporte técnico. Excluye del listado a los equipos que ya están averiados y cambia el estado del PC a "Fuera de servicio" al reportar un fallo, además de volver a marcarlo como disponible una vez reparado.

## Estado Hito 3: API propia, MongoDB y despliegue
El frontend en React se conecta ahora a una API propia en Node.js + Express que guarda los datos en MongoDB Atlas (Mongoose). Se agregó inicio de sesión real con tres roles (cliente, operador y administrador), reglas de negocio validadas en el servidor, administración del local, historial de cambios y despliegue por HTTPS en AWS EC2.
 
## Hito 3

Registro de pruebas: [docs/PRUEBAS.md](docs/PRUEBAS.md)
 
### Estructura de Carpetas
 
```
Desarrollo-web-cibercafe/
├── pagina_web/                  ← Hito 1 (HTML y CSS estático)
├── cibercafe_nova_react/        ← Frontend React (Hito 2 y 3)
│   ├── src/
│   │   ├── pages/               ← una página por pantalla
│   │   ├── components/          ← tablas, navbar, modal de reserva, aviso de confirmación...
│   │   ├── servicios/           ← funciones que llaman a la API
│   │   ├── context/             ← sesión del usuario (AuthContext)
│   │   └── api.js               ← fetch con token y manejo de errores
│   └── backend/                 ← API (Hito 3)
│       ├── .env.example         ← plantilla de variables de entorno
│       └── src/
│           ├── models/          ← esquemas de Mongoose
│           ├── controllers/     ← lógica de cada ruta
│           ├── routes/          ← rutas de Express
│           ├── middleware/      ← autenticación, roles, validación y errores
│           ├── utils/           ← disponibilidad, sesiones, confirmaciones, historial, seguridad
│           ├── seed/            ← datos iniciales y cuentas de prueba
│           ├── app.js
│           └── server.js
└── pruebas/
    ├── PRUEBAS.md               ← registro de pruebas con resultados
    └── pruebas/                 ← colección de Postman y evidencia
```
 
### Estructura de Módulos (Componentes Principales)
 
* **Login y Registro (AuthContext.jsx):** Inicio de sesión real contra la API. La sesión se recupera al recargar y el botón "Salir" la cierra también en el servidor (el token anterior deja de servir). Los campos de contraseña tienen un botón (ojo) para mostrarla u ocultarla (CampoPassword.jsx).
* **Home.jsx (Inicio):** Muestra solo los módulos que corresponden al rol de quien inició sesión.
* **Salas.jsx (Inventario Visual):** El cliente reserva un puesto para sí mismo y ve sus reservas abajo. Al hacer clic en un PC ocupado (rojo) o reservado (amarillo) se muestra hasta qué hora está tomado y se propone reservar desde esa hora.
* **AvisoConfirmacion.jsx (Nuevo):** Cuando la reserva del cliente está por empezar (desde 5 minutos antes hasta 5 minutos después), le pide confirmar su llegada. Al confirmar empieza la sesión y el PC pasa a En uso; si no confirma, la reserva se cancela sola y queda en el historial.
* **MiActividad.jsx (Nuevo Módulo, cliente):** Sus próximas reservas, el historial de reservas y sus sesiones, separadas en pestañas.
* **Reservas.jsx:** El operador y el administrador agendan para cualquier cliente, ven todas las reservas y pueden confirmar la llegada por el cliente.
* **Sesiones.jsx:** Iniciar, extender y cobrar sesiones. El cobro es por minuto según la tarifa del tipo de puesto.
* **Incidencias.jsx:** Reportar fallas y marcarlas como resueltas, guardado en la base de datos.
* **Administracion.jsx (Nuevo Módulo, administrador):** Pestañas para crear, editar y dar de baja equipos, salas, tarifas y cuentas de usuario.
* **Historial.jsx (Nuevo Módulo, administrador):** Resumen de uso, ingresos simulados e incidencias por periodo, y la bitácora de cambios (quién hizo qué y cuándo).
### Estructura del Backend
 
* **models/:** Esquemas de Mongoose (Usuario, Cliente, Sala, Computador, Tarifa, Reserva, Sesion, Incidencia, Historial).
* **controllers/ y routes/:** Lógica y rutas de la API (todas empiezan con `/api` y responden JSON).
* **middleware/:** Revisa el token, el rol, los tipos de datos recibidos y responde los errores en JSON.
* **utils/:** Disponibilidad de PCs, apertura de sesiones, confirmación y cancelación automática de reservas, historial y seguridad.
* **seed/:** Datos iniciales (3 salas, 30 computadores y 3 tarifas) y cuentas de prueba.

### Instalación y arranque (desde una copia limpia)

Requisitos: Node.js 20 o superior y una base de MongoDB (por ejemplo, MongoDB Atlas con tu IP permitida en *Network Access*).

**1. Backend**
```bash
cd cibercafe_nova_react/backend
npm install
cp .env.example .env        # en Windows: copy .env.example .env
```
Completa el `.env` siguiendo los comentarios de `.env.example`: `PORT`, `MONGODB_URI` (terminando en `/cibercafe_nova`), `CORS_ORIGIN` (`http://localhost:5173`, sin `/` al final), `JWT_SECRET`, `JWT_EXPIRES_IN` y las cuentas `ADMIN_*`, `OPERADOR_*` y `CLIENTE_*`.
```bash
npm run seed             # salas, computadores y tarifas
npm run seed:usuarios    # cuentas de prueba del .env
npm run dev              # API en http://localhost:3000
```
Para comprobar que funciona: http://localhost:3000/api/health debe responder `{"ok":true,...}`.

**2. Frontend** (en otra terminal)
```bash
cd cibercafe_nova_react
npm install
npm run dev              # http://localhost:5173
```
En desarrollo, Vite envía `/api` al backend en el puerto 3000 (`vite.config.js`).

### Cuentas de prueba

Las crea `npm run seed:usuarios` con los datos del `.env` (una cuenta de administrador, una de operador y una de cliente). Los correos y contraseñas de la aplicación publicada se entregan junto con la entrega, para no publicarlos en el repositorio. También se puede crear una cuenta de cliente nueva con el botón **Registrarse**.
 
### Decisiones técnicas
 
* **Entidad principal: Computador.** Tiene CRUD completo; eliminar es una baja lógica (`activo: false`) para no perder sus reservas, sesiones e historial.
* **Sala y tipo de puesto son independientes.** La sala es el lugar físico; el tipo de puesto (general, gaming, grupos) define la tarifa.
* **Una tarifa por tipo de puesto.** El precio se guarda en cada sesión, así un cambio de tarifa no altera cobros pasados.
* **Estados calculados.** "Reservado" y "vencida" no se guardan: se calculan en cada consulta para que nunca queden desactualizados.
* **Confirmación de llegada.** Plazo de 5 minutos antes a 5 minutos después del inicio. El servidor revisa cada minuto y cancela las no confirmadas; si el PC seguía ocupado por la sesión anterior, se espera a que quede libre.
* **Sin choques de horario.** No se puede reservar en horarios pasados ni sobre otra reserva o sesión del mismo PC.
* **Seguridad.** Contraseñas con bcrypt (nunca se devuelven), sesión con JWT, logout que invalida el token en el servidor, permisos revisados en el backend (401 sin sesión, 403 sin permiso) y bloqueo de 15 minutos tras 4 intentos fallidos.

### Despliegue

La instancia EC2 (Ubuntu, IP elástica) usa Nginx para servir el frontend compilado y reenviar `/api/` a Express, HTTPS con Let's Encrypt (certbot) sobre el dominio sslip.io, y PM2 para mantener la API corriendo (con `pm2 startup` arranca sola si la instancia se reinicia). El `.env` de producción existe solo en el servidor. Para publicar una versión nueva se ejecuta `~/deploy.sh` en el servidor.

### Pruebas
 
El registro está en [docs/PRUEBAS.md](docs/PRUEBAS.md), con precondición, resultado esperado, obtenido, evidencia y versión de cada caso: CRUD, entradas inválidas, acceso restringido, sesión, persistencia tras reiniciar Express y confirmación de llegada. La colección de Postman está en `docs/pruebas/`. Último resultado: **227 de 227 verificaciones aprobadas** sobre la versión publicada `5f3dc1a`. Después de ese commit solo hubo cambios visuales en el frontend (botón para mostrar la contraseña, Panel en celular y formulario de reserva con el celular acostado) y documentación, sin cambios en la API. El commit entregado se declara en el formulario de entrega.