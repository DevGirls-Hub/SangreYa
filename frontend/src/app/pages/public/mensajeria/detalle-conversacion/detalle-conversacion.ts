import { Component, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import Swal from 'sweetalert2';

import { MensajeriaService } from '../../../../services/mensajeria/mensajeria.service';
import {
  Conversacion,
  Mensaje
} from '../../../../models/mensajeria.model';

@Component({
  selector: 'app-detalle-conversacion',
  standalone: true,
  imports: [DatePipe, FormsModule],
  templateUrl: './detalle-conversacion.html',
  styleUrl: './detalle-conversacion.css'
})
export class DetalleConversacion implements OnInit {

  conversacion = signal<Conversacion | null>(null);
  mensajes = signal<Mensaje[]>([]);

  cargando = signal(true);
  enviando = signal(false);
  error = signal('');

  nuevoMensaje = '';

  private conversacionId!: number;

  constructor(
    private mensajeriaService: MensajeriaService,
    private route: ActivatedRoute,
    private router: Router
  ) { }

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    if (!id || isNaN(id)) {
      this.router.navigate(['/mensajeria']);
      return;
    }

    this.conversacionId = id;
    this.cargarConversacion();
  }

  cargarConversacion(): void {
    this.cargando.set(true);
    this.error.set('');

    this.mensajeriaService.obtenerConversacion(
      this.conversacionId
    ).subscribe({
      next: conversacion => {
        this.conversacion.set(conversacion);
        this.cargarMensajes();
      },
      error: () => {
        this.error.set(
          'No se pudo cargar la conversación.'
        );
        this.cargando.set(false);
      }
    });
  }

  cargarMensajes(): void {
    this.mensajeriaService.obtenerMensajes(
      this.conversacionId
    ).subscribe({
      next: mensajes => {
        this.mensajes.set(
          [...mensajes].sort(
            (a, b) =>
              new Date(a.fecha_envio).getTime() -
              new Date(b.fecha_envio).getTime()
          )
        );

        this.mensajeriaService.marcarMensajesLeidos(
          this.conversacionId
        ).subscribe();

        this.cargando.set(false);
      },
      error: () => {
        this.error.set(
          'No se pudieron cargar los mensajes.'
        );
        this.cargando.set(false);
      }
    });
  }

  enviarMensaje(): void {
    const contenido = this.nuevoMensaje.trim();

    if (!contenido || this.enviando()) {
      return;
    }

    if (this.conversacion()?.estado !== 'Abierta') {
      return;
    }

    this.enviando.set(true);

    this.mensajeriaService.enviarMensaje(
      this.conversacionId,
      { contenido }
    ).subscribe({
      next: mensaje => {
        this.mensajes.update(actuales => [
          ...actuales,
          mensaje
        ]);

        this.nuevoMensaje = '';
        this.enviando.set(false);

        this.cargarConversacion();
      },
      error: err => {
        this.enviando.set(false);

        Swal.fire({
          icon: 'error',
          title: 'No se pudo enviar',
          text: err.error?.detail ||
            'Ocurrió un error al enviar el mensaje.'
        });
      }
    });
  }

  solicitarReapertura(): void {
    Swal.fire({
      title: '¿Solicitar reapertura?',
      text: 'El equipo administrador deberá aprobar la solicitud.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Solicitar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#6C3483'
    }).then(resultado => {

      if (!resultado.isConfirmed) {
        return;
      }

      this.mensajeriaService.solicitarReapertura(
        this.conversacionId
      ).subscribe({
        next: () => {
          Swal.fire({
            icon: 'success',
            title: 'Solicitud enviada',
            text: 'El equipo administrador recibió tu solicitud.'
          });

          this.cargarConversacion();
        },
        error: err => {
          Swal.fire({
            icon: 'error',
            title: 'No se pudo solicitar',
            text: err.error?.detail ||
              'No fue posible solicitar la reapertura.'
          });
        }
      });
    });
  }



  descargarAdjunto(adjuntoId: number, nombre: string): void {
    this.mensajeriaService.descargarAdjunto(adjuntoId).subscribe({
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

        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: 'No se pudo descargar el archivo.'
        });
      }
    });
  }


  volver(): void {
    this.router.navigate(['/mensajeria']);
  }

}
