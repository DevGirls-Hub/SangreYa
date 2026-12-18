import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MensajeriaService } from '../../../services/mensajeria/mensajeria.service';
import {
  Conversacion,
  ResumenMensajeria,
  CategoriaConversacion,
  RespuestaEnvioMasivo,
  RespuestaHistorialEnvios
} from '../../../models/mensajeria.model';
import { UsuarioService } from '../../../services/usuario/usuario.service';
import { Usuario } from '../../../models/usuario.model';
import Swal from 'sweetalert2';


@Component({
  selector: 'app-mensajeria-admin',
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink],
  templateUrl: './mensajeria-admin.html',
  styleUrl: './mensajeria-admin.css'
})
export class MensajeriaAdmin implements OnInit {

  conversaciones: Conversacion[] = [];
  resumen: ResumenMensajeria | null = null;
  cargandoResumen = true;
  errorResumen = '';

  cargando = true;
  error = '';

  busqueda = '';
  filtroEstado = 'Todas';

  // ENVÍO MASIVO

  mostrarFormularioMasivo = false;

  usuariosDisponibles: Usuario[] = [];
  destinatariosSeleccionados: number[] = [];

  busquedaDestinatarios = '';

  asuntoMasivo = '';
  categoriaMasiva: CategoriaConversacion = 'Consultas generales';
  contenidoMasivo = '';

  cargandoUsuarios = false;
  errorUsuarios = '';
  enviandoMasivo = false;

  categorias: CategoriaConversacion[] = [
    'Consultas generales',
    'Donación de sangre',
    'Campañas de donación',
    'Turnos y coordinación',
    'Documentación',
    'Centros de salud',
    'Problemas con la cuenta'
  ];

  // HISTORIAL DE ENVÍOS

  mostrarHistorial = false;
  historialEnvios: RespuestaHistorialEnvios['envios'] = [];
  cargandoHistorial = false;
  errorHistorial = '';

  constructor(
    private mensajeriaService: MensajeriaService,
    private usuarioService: UsuarioService,
    private changeDetector: ChangeDetectorRef,
  ) { }

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.cargando = true;
    this.error = '';
    this.cargandoResumen = true;
    this.errorResumen = '';

    this.mensajeriaService.obtenerConversaciones().subscribe({
      next: (respuesta) => {
        this.conversaciones = respuesta;
        this.cargando = false;
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        console.error('Error al cargar conversaciones:', error);
        this.error = 'No se pudieron cargar las conversaciones.';
        this.cargando = false;
        this.changeDetector.markForCheck();
      }
    });

    this.mensajeriaService.obtenerResumen().subscribe({
      next: (respuesta) => {
        this.resumen = respuesta;
        this.cargandoResumen = false;
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        console.error('Error al cargar el resumen:', error);
        this.cargandoResumen = false;
        this.errorResumen = 'No se pudo cargar el resumen de mensajería.';
        this.changeDetector.markForCheck();
      }
    });
  }

  get conversacionesFiltradas(): Conversacion[] {
    return this.conversaciones.filter(conversacion => {

      const texto = this.busqueda.toLowerCase().trim();

      const coincideBusqueda =
        !texto ||
        conversacion.asunto.toLowerCase().includes(texto) ||
        conversacion.usuario_nombre.toLowerCase().includes(texto);

      const coincideEstado =
        this.filtroEstado === 'Todas' ||
        conversacion.estado === this.filtroEstado;

      return coincideBusqueda && coincideEstado;
    });
  }

  tieneMensajeNoLeido(conversacion: Conversacion): boolean {
    const mensaje = conversacion.ultimo_mensaje;

    return !!mensaje &&
      !mensaje.es_mio &&
      !mensaje.leido_por_admin_en;
  }

  contarNoLeidas(): number {
    return this.conversaciones.filter(
      conversacion => this.tieneMensajeNoLeido(conversacion)
    ).length;
  }


  abrirEnvioMasivo(): void {
    this.mostrarFormularioMasivo = true;
    this.cargarUsuariosDisponibles();
  }

  cerrarEnvioMasivo(): void {
    this.mostrarFormularioMasivo = false;
    this.destinatariosSeleccionados = [];
    this.busquedaDestinatarios = '';
    this.asuntoMasivo = '';
    this.categoriaMasiva = 'Consultas generales';
    this.contenidoMasivo = '';
  }

  cargarUsuariosDisponibles(): void {
    this.cargandoUsuarios = true;
    this.errorUsuarios = '';

    this.usuarioService.getUsuarios().subscribe({
      next: (usuarios) => {
        this.usuariosDisponibles = usuarios.filter(
          usuario => usuario.rol === 'Usuario Estandar'
        );

        this.cargandoUsuarios = false;
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        console.error('Error al cargar usuarios:', error);
        this.cargandoUsuarios = false;
        this.errorUsuarios = 'No se pudieron cargar los destinatarios.';
        this.changeDetector.markForCheck();

        Swal.fire(
          'Error',
          'No se pudieron cargar los destinatarios.',
          'error'
        );
      }
    });
  }

  get usuariosFiltrados(): Usuario[] {
    const busqueda = this.busquedaDestinatarios
      .toLowerCase()
      .trim();

    return this.usuariosDisponibles.filter(usuario => {
      const nombre = `${usuario.nombre} ${usuario.apellido}`.toLowerCase();

      return (
        nombre.includes(busqueda) ||
        usuario.email.toLowerCase().includes(busqueda) ||
        usuario.dni.includes(busqueda)
      );
    });
  }

  destinatarioSeleccionado(id: number): boolean {
    return this.destinatariosSeleccionados.includes(id);
  }

  cambiarDestinatario(id: number, seleccionado: boolean): void {
    if (seleccionado) {
      if (this.destinatariosSeleccionados.length >= 50) {
        Swal.fire(
          'Límite alcanzado',
          'Podés seleccionar un máximo de 50 destinatarios.',
          'warning'
        );
        return;
      }

      if (!this.destinatariosSeleccionados.includes(id)) {
        this.destinatariosSeleccionados.push(id);
      }
    } else {
      this.destinatariosSeleccionados =
        this.destinatariosSeleccionados.filter(
          destinatarioId => destinatarioId !== id
        );
    }
  }

  seleccionarTodosVisibles(): void {
    const disponibles = this.usuariosFiltrados.filter(
      usuario => !this.destinatarioSeleccionado(usuario.id)
    );

    const espacioDisponible =
      50 - this.destinatariosSeleccionados.length;

    const paraAgregar = disponibles.slice(0, espacioDisponible);

    this.destinatariosSeleccionados = [
      ...this.destinatariosSeleccionados,
      ...paraAgregar.map(usuario => usuario.id)
    ];

    if (disponibles.length > espacioDisponible) {
      Swal.fire(
        'Límite alcanzado',
        'Se seleccionaron los destinatarios hasta completar el máximo de 50.',
        'info'
      );
    }
  }

  limpiarDestinatarios(): void {
    this.destinatariosSeleccionados = [];
  }

  enviarMensajeMasivo(): void {
    const asunto = this.asuntoMasivo.trim();
    const contenido = this.contenidoMasivo.trim();

    if (!asunto || !contenido) {
      Swal.fire(
        'Datos incompletos',
        'Completá el asunto y el mensaje.',
        'warning'
      );
      return;
    }

    if (asunto.length > 120) {
      Swal.fire(
        'Asunto demasiado largo',
        'El asunto admite hasta 120 caracteres.',
        'warning'
      );
      return;
    }

    if (
      this.destinatariosSeleccionados.length === 0 ||
      this.destinatariosSeleccionados.length > 50
    ) {
      Swal.fire(
        'Destinatarios',
        'Seleccioná entre 1 y 50 destinatarios.',
        'warning'
      );
      return;
    }

    this.enviandoMasivo = true;

    this.mensajeriaService.enviarMasivo({
      asunto,
      categoria: this.categoriaMasiva,
      contenido,
      destinatarios: this.destinatariosSeleccionados
    }).subscribe({
      next: (respuesta: RespuestaEnvioMasivo) => {
        this.enviandoMasivo = false;
        this.changeDetector.markForCheck();

        this.cerrarEnvioMasivo();
        this.cargarDatos();

        Swal.fire(
          'Envío realizado',
          `Se crearon ${respuesta.conversaciones_creadas} conversaciones privadas para ${respuesta.cantidad_destinatarios} destinatarios.`,
          'success'
        );
      },
      error: (error) => {
        console.error('Error en envío masivo:', error);

        this.enviandoMasivo = false;
        this.changeDetector.markForCheck();

        const detalle = error.error?.detail ||
          'No se pudo completar el envío masivo.';

        Swal.fire(
          'Error en el envío',
          detalle,
          'error'
        );
      }
    });
  }

  abrirHistorial(): void {
    this.mostrarHistorial = !this.mostrarHistorial;

    if (this.mostrarHistorial) {
      this.cargarHistorial();
    }
  }

  cargarHistorial(): void {
    this.cargandoHistorial = true;
    this.errorHistorial = '';

    this.mensajeriaService.obtenerHistorialEnvios().subscribe({
      next: (respuesta: RespuestaHistorialEnvios) => {
        this.historialEnvios = respuesta.envios || [];
        this.cargandoHistorial = false;
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        console.error('Error al cargar historial:', error);
        this.cargandoHistorial = false;
        this.errorHistorial = 'No se pudo cargar el historial de envíos.';
        this.changeDetector.markForCheck();
      }
    });
  }
}