import { Component, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import Swal from 'sweetalert2';

import { AuthService } from '../../../services/auth/auth';
import { MensajeriaService } from '../../../services/mensajeria/mensajeria.service';
import {
  Conversacion,
  CategoriaConversacion
} from '../../../models/mensajeria.model';

@Component({
  selector: 'app-mensajeria',
  imports: [DatePipe],
  templateUrl: './mensajeria.html',
  styleUrl: './mensajeria.css'
})
export class Mensajeria implements OnInit {

  conversaciones = signal<Conversacion[]>([]);
  cargando = signal(true);
  error = signal('');

  constructor(
    private mensajeriaService: MensajeriaService,
    private authService: AuthService,
    private router: Router
  ) { }

  ngOnInit(): void {
    if (
      !this.authService.isAuthenticated() ||
      localStorage.getItem('rol') !== 'Usuario Estandar'
    ) {
      this.router.navigate(['/login']);
      return;
    }

    this.cargarConversaciones();
  }

  cargarConversaciones(): void {
    this.cargando.set(true);
    this.error.set('');

    this.mensajeriaService.obtenerConversaciones().subscribe({
      next: respuesta => {
        this.conversaciones.set(
          respuesta.sort((a, b) =>
            new Date(b.actualizada_en).getTime() -
            new Date(a.actualizada_en).getTime()
          )
        );

        this.cargando.set(false);
      },
      error: () => {
        this.error.set(
          'No se pudieron cargar tus conversaciones. Intentá nuevamente.'
        );
        this.cargando.set(false);
      }
    });
  }

  nuevaConsulta(): void {
    Swal.fire({
      title: 'Nueva consulta',
      html: `
        <div class="consulta-form">

          <input id="asunto"
            class="consulta-input"
            type="text"
            placeholder="Asunto de la consulta"
            aria-label="Asunto de la consulta"
            maxlength="120"
            required>

          <select id="categoria"
            class="consulta-select"
            aria-label="Categoría de la consulta"
            required>
            <option value="" selected disabled hidden>
              Seleccioná una categoría
            </option>
            <option value="Consultas generales">Consultas generales</option>
            <option value="Donación de sangre">Donación de sangre</option>
            <option value="Campañas de donación">Campañas de donación</option>
            <option value="Turnos y coordinación">Turnos y coordinación</option>
            <option value="Documentación">Documentación</option>
            <option value="Centros de salud">Centros de salud</option>
            <option value="Problemas con la cuenta">Problemas con la cuenta</option>
          </select>

          <textarea id="mensaje" class="consulta-textarea" placeholder="Escribí tu consulta" aria-label="Mensaje de la consulta" maxlength="5000" required></textarea>

        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Enviar consulta',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#C0392B',
      focusConfirm: false,
      width: '460px',
      padding: '28px',
      customClass: {
        popup: 'sangreya-consulta-modal',
        title: 'sangreya-consulta-titulo',
        confirmButton: 'sangreya-consulta-confirmar',
        cancelButton: 'sangreya-consulta-cancelar'
      },
      buttonsStyling: false,

      preConfirm: () => {
        const asunto = (
          document.getElementById('asunto') as HTMLInputElement
        ).value.trim();

        const categoria = (
          document.getElementById('categoria') as HTMLSelectElement
        ).value as CategoriaConversacion;

        const primer_mensaje = (
          document.getElementById('mensaje') as HTMLTextAreaElement
        ).value.trim();

        if (!asunto || !categoria || !primer_mensaje) {
          Swal.showValidationMessage(
            'Completá el asunto, la categoría y el mensaje.'
          );
          return false;
        }

        return { asunto, categoria, primer_mensaje };
      }
    }).then(resultado => {

      if (!resultado.isConfirmed || !resultado.value) return;

      this.mensajeriaService.crearConversacion(
        resultado.value
      ).subscribe({
        next: conversacion => {
          Swal.fire({
            icon: 'success',
            title: 'Consulta enviada',
            text: 'Tu consulta fue enviada correctamente.',
            confirmButtonText: 'Aceptar'
          });

          this.router.navigate([
            '/mensajeria',
            conversacion.id
          ]);
        },
        error: err => {
          Swal.fire({
            icon: 'error',
            title: 'No se pudo enviar',
            text: err.error?.detail ||
              'Ocurrió un error al enviar tu consulta.',
            confirmButtonText: 'Aceptar'
          });
        }
      });
    });
  }

  abrirConversacion(id: number): void {
    this.router.navigate(['/mensajeria', id]);
  }



  tieneMensajeNoLeido(conversacion: Conversacion): boolean {
    const mensaje = conversacion.ultimo_mensaje;

    return !!mensaje &&
      !mensaje.es_mio &&
      !mensaje.leido_por_usuario_en;
  }


  obtenerEstado(estado: string): string {
    return estado === 'Abierta' ? 'Abierta' : 'Finalizada';
  }

}
