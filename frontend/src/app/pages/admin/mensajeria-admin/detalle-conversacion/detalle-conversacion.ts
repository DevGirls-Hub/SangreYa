import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import Swal from 'sweetalert2';
import { MensajeriaService } from '../../../../services/mensajeria/mensajeria.service';
import {
  Conversacion,
  Mensaje
} from '../../../../models/mensajeria.model';
import { CampaniaService } from '../../../../services/campanias/campania.service';
import { Campania } from '../../../../models/campania.model';
import { TipoRecordatorio } from '../../../../models/mensajeria.model';
import { UsuarioService } from '../../../../services/usuario/usuario.service';
import { Usuario } from '../../../../models/usuario.model';


@Component({
  selector: 'app-detalle-conversacion-admin',
  standalone: true,
  imports: [DatePipe, FormsModule, CommonModule],
  templateUrl: './detalle-conversacion.html',
  styleUrl: './detalle-conversacion.css'
})
export class DetalleConversacionAdmin implements OnInit {

  conversacion: Conversacion | null = null;
  mensajes: Mensaje[] = [];

  cargando = true;
  enviando = false;
  error = '';

  nuevoMensaje = '';
  archivosSeleccionados: File[] = [];

  // RECORDATORIOS

  mostrarFormularioRecordatorio = false;
  tipoRecordatorio: TipoRecordatorio = 'Campaña';

  campanias: Campania[] = [];

  recordatorioContenido = '';
  recordatorioCampania: number | null = null;
  recordatorioFecha = '';
  recordatorioUbicacion = '';
  recordatorioDetalles = '';

  enviandoRecordatorio = false;

  // REASIGNACIÓN

  administradores: Usuario[] = [];
  nuevoResponsableId: number | null = null;
  cargandoAdministradores = false;
  reasignando = false;

  private conversacionId = 0;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private mensajeriaService: MensajeriaService,
    private campaniaService: CampaniaService,
    private usuarioService: UsuarioService,
    private changeDetector: ChangeDetectorRef,
  ) { }

  ngOnInit(): void {
    this.conversacionId = Number(
      this.route.snapshot.paramMap.get('id')
    );

    if (!Number.isSafeInteger(this.conversacionId) || this.conversacionId <= 0) {
      this.error = 'El identificador de la conversación no es válido.';
      this.cargando = false;
      return;
    }

    this.cargarAdministradores();
    
    this.cargarConversacion();
  }

  cargarConversacion(): void {
    this.cargando = true;
    this.error = '';

    this.mensajeriaService.obtenerConversacion(this.conversacionId)
      .subscribe({
        next: (respuesta) => {
          this.conversacion = respuesta;

          this.cargarMensajes();
        },
        error: (error) => {
          console.error('Error al cargar conversación:', error);
          this.error = 'No se pudo cargar la conversación.';
          this.cargando = false;
          this.changeDetector.markForCheck();
        }
      });
  }

  cargarMensajes(): void {
    this.mensajeriaService.obtenerMensajes(this.conversacionId)
      .subscribe({
        next: (respuesta) => {
          this.mensajes = respuesta;

          this.mensajeriaService
            .marcarMensajesLeidos(this.conversacionId)
            .subscribe({
              error: (error) => {
                console.error('Error al marcar mensajes como leídos:', error);
              }
            });

          this.cargando = false;
          this.changeDetector.markForCheck();
        },
        error: (error) => {
          console.error('Error al cargar mensajes:', error);
          this.error = 'No se pudieron cargar los mensajes.';
          this.cargando = false;
          this.changeDetector.markForCheck();
        }
      });
  }


  seleccionarArchivos(event: Event): void {
    const input = event.target as HTMLInputElement;
    const archivos = Array.from(input.files || []);

    const extensionesPermitidas = ['.pdf', '.jpg', '.jpeg', '.png'];
    const limiteTamano = 10 * 1024 * 1024;

    if (archivos.length > 3) {
      Swal.fire(
        'Demasiados archivos',
        'Podés adjuntar un máximo de 3 archivos por mensaje.',
        'warning'
      );

      input.value = '';
      this.archivosSeleccionados = [];
      return;
    }

    for (const archivo of archivos) {
      const extension = archivo.name
        .substring(archivo.name.lastIndexOf('.'))
        .toLowerCase();

      if (!extensionesPermitidas.includes(extension)) {
        Swal.fire(
          'Formato no permitido',
          `El archivo ${archivo.name} no tiene un formato permitido. Usá PDF, JPG, JPEG o PNG.`,
          'warning'
        );

        input.value = '';
        this.archivosSeleccionados = [];
        return;
      }

      if (archivo.size > limiteTamano) {
        Swal.fire(
          'Archivo demasiado grande',
          `El archivo ${archivo.name} supera el límite de 10 MB.`,
          'warning'
        );

        input.value = '';
        this.archivosSeleccionados = [];
        return;
      }
    }

    this.archivosSeleccionados = archivos;
  }


  quitarArchivo(indice: number): void {
    this.archivosSeleccionados.splice(indice, 1);
  }


  enviarMensaje(): void {
    const contenido = this.nuevoMensaje.trim();

    if (!contenido) {
      Swal.fire(
        'Mensaje vacío',
        'Escribí el contenido del mensaje antes de enviarlo.',
        'warning'
      );
      return;
    }

    if (!this.conversacion || this.conversacion.estado !== 'Abierta') {
      return;
    }

    this.enviando = true;

    this.mensajeriaService.enviarMensaje(
      this.conversacionId,
      { contenido }
    ).subscribe({
      next: (mensaje) => {
        if (this.archivosSeleccionados.length === 0) {
          this.finalizarEnvio();
          return;
        }

        this.mensajeriaService.subirAdjuntos(
          mensaje.id,
          this.archivosSeleccionados
        ).subscribe({
          next: () => {
            this.finalizarEnvio();
          },
          error: (error) => {
            console.error('Error al subir archivos:', error);
            this.enviando = false;
            this.changeDetector.markForCheck();

            Swal.fire(
              'Mensaje enviado',
              'El mensaje se envió, pero no se pudieron adjuntar los archivos.',
              'warning'
            );

            this.nuevoMensaje = '';
            this.archivosSeleccionados = [];
            this.cargarConversacion();
          }
        });
      },
      error: (error) => {
        console.error('Error al enviar mensaje:', error);
        this.enviando = false;
        this.changeDetector.markForCheck();

        Swal.fire(
          'Error',
          'No se pudo enviar el mensaje.',
          'error'
        );
      }
    });
  }


  private finalizarEnvio(): void {
    this.nuevoMensaje = '';
    this.archivosSeleccionados = [];
    this.enviando = false;
    this.changeDetector.markForCheck();
    this.cargarConversacion();
  }

  finalizarConversacion(): void {
    Swal.fire({
      title: '¿Finalizar conversación?',
      text: 'El donante ya no podrá enviar mensajes hasta solicitar una reapertura.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, finalizar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#a92735'
    }).then((resultado) => {
      if (!resultado.isConfirmed) {
        return;
      }

      this.mensajeriaService
        .finalizarConversacion(this.conversacionId)
        .subscribe({
          next: () => {
            Swal.fire(
              'Conversación finalizada',
              'La conversación se cerró correctamente.',
              'success'
            );

            this.cargarConversacion();
          },
          error: (error) => {
            console.error('Error al finalizar:', error);

            Swal.fire(
              'Error',
              'No se pudo finalizar la conversación.',
              'error'
            );
          }
        });
    });
  }

  resolverReapertura(aprobar: boolean): void {
    const accion = aprobar ? 'aprobar' : 'rechazar';

    Swal.fire({
      title: `¿${aprobar ? 'Aprobar' : 'Rechazar'} la reapertura?`,
      text: `Vas a ${accion} la solicitud de reapertura del donante.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Confirmar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: aprobar ? '#287a3d' : '#a92735'
    }).then((resultado) => {
      if (!resultado.isConfirmed) {
        return;
      }

      this.mensajeriaService
        .resolverReapertura(this.conversacionId, aprobar)
        .subscribe({
          next: () => {
            Swal.fire(
              'Solicitud resuelta',
              aprobar
                ? 'La conversación volvió a estar abierta.'
                : 'La solicitud de reapertura fue rechazada.',
              'success'
            );

            this.cargarConversacion();
          },
          error: (error) => {
            console.error('Error al resolver reapertura:', error);

            Swal.fire(
              'Error',
              'No se pudo resolver la solicitud.',
              'error'
            );
          }
        });
    });
  }

  descargarAdjunto(adjuntoId: number, nombre: string): void {
    this.mensajeriaService.descargarAdjunto(adjuntoId)
      .subscribe({
        next: (archivo) => {
          const url = window.URL.createObjectURL(archivo);
          const enlace = document.createElement('a');

          enlace.href = url;
          enlace.download = nombre;
          enlace.click();

          window.URL.revokeObjectURL(url);
        },
        error: (error) => {
          console.error('Error al descargar archivo:', error);

          Swal.fire(
            'Error',
            'No se pudo descargar el archivo.',
            'error'
          );
        }
      });
  }

  volver(): void {
    this.router.navigate(['/admin/mensajeria']);
  }



  cargarCampanias(): void {
    this.campaniaService.getCampanias().subscribe({
      next: (respuesta) => {
        this.campanias = respuesta.filter(
          campania => campania.estado !== 'Finalizada'
        );
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        console.error('Error al cargar campañas:', error);
        this.changeDetector.markForCheck();

        Swal.fire(
          'Error',
          'No se pudieron cargar las campañas.',
          'error'
        );
      }
    });
  }

  abrirFormularioRecordatorio(): void {
    this.cargarCampanias();
    this.mostrarFormularioRecordatorio = true;
  }

  cancelarRecordatorio(): void {
    this.mostrarFormularioRecordatorio = false;
    this.limpiarFormularioRecordatorio();
  }

  limpiarFormularioRecordatorio(): void {
    this.tipoRecordatorio = 'Campaña';
    this.recordatorioContenido = '';
    this.recordatorioCampania = null;
    this.recordatorioFecha = '';
    this.recordatorioUbicacion = '';
    this.recordatorioDetalles = '';
  }

  enviarRecordatorio(): void {
    if (!this.conversacion || this.conversacion.estado !== 'Abierta') {
      return;
    }

    const contenido = this.recordatorioContenido.trim();

    if (!contenido) {
      Swal.fire('Atención', 'Escribí el mensaje del recordatorio.', 'warning');
      return;
    }

    if (this.tipoRecordatorio === 'Campaña' && !this.recordatorioCampania) {
      Swal.fire('Atención', 'Seleccioná una campaña.', 'warning');
      return;
    }

    if (this.tipoRecordatorio === 'Turno') {
      if (!this.recordatorioFecha || !this.recordatorioUbicacion.trim()) {
        Swal.fire(
          'Atención',
          'Indicá la fecha, hora y ubicación del turno.',
          'warning'
        );
        return;
      }
    }

    const datos = {
      tipo: this.tipoRecordatorio,
      contenido,
      ...(this.tipoRecordatorio === 'Campaña'
        ? { campania: this.recordatorioCampania }
        : {
          fecha_hora: new Date(this.recordatorioFecha).toISOString(),
          ubicacion: this.recordatorioUbicacion.trim()
        }),
      detalles: this.recordatorioDetalles.trim()
    };

    this.enviandoRecordatorio = true;

    this.mensajeriaService.crearRecordatorio(
      this.conversacionId,
      datos
    ).subscribe({
      next: () => {
        this.enviandoRecordatorio = false;
        this.mostrarFormularioRecordatorio = false;
        this.limpiarFormularioRecordatorio();
        this.changeDetector.markForCheck();

        Swal.fire(
          'Recordatorio enviado',
          'El donante recibió el recordatorio y una notificación.',
          'success'
        );

        this.cargarConversacion();
      },
      error: (error) => {
        console.error('Error al enviar recordatorio:', error);
        this.enviandoRecordatorio = false;
        this.changeDetector.markForCheck();

        const mensajeError =
          error.error?.detail ||
          'No se pudo enviar el recordatorio.';

        Swal.fire('Error', mensajeError, 'error');
      }
    });
  }


  cargarAdministradores(): void {
    this.cargandoAdministradores = true;

    this.usuarioService.getUsuarios().subscribe({
      next: (usuarios) => {
        this.administradores = usuarios.filter(
          usuario => usuario.rol === 'Administrador'
        );

        this.cargandoAdministradores = false;
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        console.error('Error al cargar administradores:', error);
        this.cargandoAdministradores = false;
        this.changeDetector.markForCheck();

        Swal.fire(
          'Error',
          'No se pudo obtener la lista de administradores.',
          'error'
        );
      }
    });
  }

  reasignarConversacion(): void {
    if (!this.nuevoResponsableId || !this.conversacion) {
      return;
    }

    if (
      this.nuevoResponsableId === this.conversacion.responsable_admin
    ) {
      Swal.fire(
        'Atención',
        'Ese administrador ya es el responsable de la conversación.',
        'info'
      );
      return;
    }

    const administrador = this.administradores.find(
      usuario => usuario.id === this.nuevoResponsableId
    );

    Swal.fire({
      title: '¿Reasignar conversación?',
      text: `La conversación quedará a cargo de ${administrador?.nombre} ${administrador?.apellido}.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, reasignar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#a92735'
    }).then(resultado => {
      if (!resultado.isConfirmed) {
        return;
      }

      this.reasignando = true;
      this.changeDetector.markForCheck();

      this.mensajeriaService.reasignarConversacion(
        this.conversacionId,
        this.nuevoResponsableId!
      ).subscribe({
        next: () => {
          this.reasignando = false;
          this.nuevoResponsableId = null;
          this.changeDetector.markForCheck();

          Swal.fire(
            'Conversación reasignada',
            'El responsable se actualizó correctamente.',
            'success'
          );

          this.cargarConversacion();
        },
        error: (error) => {
          console.error('Error al reasignar:', error);
          this.reasignando = false;
          this.changeDetector.markForCheck();

          Swal.fire(
            'Error',
            error.error?.detail ||
            'No se pudo reasignar la conversación.',
            'error'
          );
        }
      });
    });
  }


}
