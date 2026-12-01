import { Link } from 'react-router-dom';
import { useAuth } from '../context/authContexto';

// Recuadros del inicio. "roles" dice quién lo ve (igual que los links del navbar);
const MODULOS = [
  {
    ruta: '/panel',
    titulo: 'Panel Operativo',
    descripcion:
      'Monitorea la disponibilidad general en tiempo real, las sesiones en curso, el calendario de próximas reservas y los incidentes abiertos del local.',
    enlace: 'Ver panel operativo',
    roles: ['operador', 'administrador'],
  },
  {
    ruta: '/salas',
    titulo: 'Salas y Puestos',
    descripcion:
      'Visualiza el mapa de distribución de los computadores repartidos entre la Zona General, la Zona Gamer y la Sala Grupal.',
    enlace: 'Ver mapa de salas',
    roles: ['visitante', 'operador', 'administrador'],
  },
  {
    // Mismo destino, pero con el texto pensado para el cliente
    ruta: '/salas',
    titulo: 'Reserva tu Puesto',
    descripcion:
      'Elige un computador disponible en el mapa de salas, reserva tu bloque horario y revisa o cancela tus reservas.',
    enlace: 'Ir a reservar',
    roles: ['cliente'],
  },
  {
    ruta: '/mi-actividad',
    titulo: 'Mi Actividad',
    descripcion: 'Revisa tus próximas reservas, tus reservas anteriores y las sesiones que has usado, con su monto.',
    enlace: 'Ver mi actividad',
    roles: ['cliente'],
  },
  {
    ruta: '/sesiones',
    titulo: 'Gestión de Sesiones',
    descripcion:
      'Inicia turnos de uso en puestos libres, extiende tiempos de juego y realiza el cálculo final con cierre de cobro.',
    enlace: 'Gestionar turnos',
    roles: ['operador', 'administrador'],
  },
  {
    ruta: '/reservas',
    titulo: 'Reserva de Puestos',
    descripcion:
      'Agenda computadores por bloque horario, revisa la lista de espera y evita solapamientos o conflictos de turnos.',
    enlace: 'Agendar reserva',
    roles: ['operador', 'administrador'],
  },
  {
    ruta: '/incidencias',
    titulo: 'Registro de Incidencias',
    descripcion:
      'Reporta fallas técnicas de hardware o periféricos, bloquea puestos averiados y registra su posterior reparación.',
    enlace: 'Reportar fallas',
    roles: ['operador', 'administrador'],
  },
  {
    ruta: '/administracion',
    titulo: 'Administración',
    descripcion: 'Gestiona equipos, salas, tarifas por tipo de puesto y las cuentas de operadores y administradores.',
    enlace: 'Ir a administración',
    roles: ['administrador'],
  },
  {
    ruta: '/historial',
    titulo: 'Historial y Resumen',
    descripcion: 'Consulta el uso del local, los ingresos simulados, las incidencias y el registro de cambios por periodo.',
    enlace: 'Ver historial',
    roles: ['administrador'],
  },
];

function Home() {
  const { usuario } = useAuth();
  // Sin sesión iniciada se muestran los módulos para visitantes
  let rol = 'visitante';
  if (usuario && usuario.rol) rol = usuario.rol;
  const modulos = MODULOS.filter((m) => m.roles.includes(rol));

  return (
    <main className="container my-4 flex-grow-1">
      <section className="presentacion mx-auto" style={{ maxWidth: '900px' }}>
        <h1>Bienvenido a Cibercafé Nova</h1>
        <p>
          En Cibercafé Nova, nos enorgullece ofrecer un espacio acogedor y moderno
          para que nuestros clientes disfruten de una experiencia única. Nuestro
          objetivo es brindar un ambiente cómodo y seguro donde puedas conectarte,
          trabajar o simplemente relajarte mientras disfrutas de nuestros servicios.
        </p>
        <p>
          Contamos con una amplia variedad de salas y puestos equipados con
          tecnología de última generación, ideales para reuniones, estudio o
          entretenimiento. Nuestro personal capacitado está siempre disponible para
          ayudarte y asegurarse de que tu visita sea placentera.
        </p>
        <p>
          Además, ofrecemos acceso a internet de alta velocidad, impresoras,
          escáneres y otros servicios que facilitan tu trabajo o estudio. En
          Cibercafé Nova, nos esforzamos por crear un lugar donde la productividad y
          la comodidad se encuentren en perfecta armonía.
        </p>
      </section>

      <section className="detalles">
        <h2>{usuario ? 'Sistema de Gestión y Operaciones' : 'Conoce nuestro local'}</h2>
        <p>
          {usuario
            ? 'Accede a los módulos disponibles para tu cuenta.'
            : 'Revisa las salas y puestos disponibles. Para reservar, inicia sesión o crea tu cuenta.'}
        </p>
      </section>

      <section className="row g-4 mb-5">
        {modulos.map((modulo) => (
          <div key={modulo.ruta} className="col-12 col-md-6 col-lg-4">
            <article className="box h-100">
              <div>
                <h3>{modulo.titulo}</h3>
                <p>{modulo.descripcion}</p>
              </div>
              <Link to={modulo.ruta}>{modulo.enlace} -&gt;</Link>
            </article>
          </div>
        ))}
      </section>
    </main>
  );
}

export default Home;