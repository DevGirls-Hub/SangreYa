import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    Router
} from '@angular/router';

import { interval, Subscription } from 'rxjs';

import { MensajeriaService } from '../../services/mensajeria/mensajeria.service';
import {
    Notificacion,
    RespuestaNotificaciones
} from '../../models/mensajeria.model';

@Component({
    selector: 'app-admin-layout',
    imports: [
        RouterOutlet,
        RouterLink,
        RouterLinkActive,
        CommonModule
    ],
    templateUrl: './admin-layout.html',
    styleUrl: './admin-layout.css'
})
export class AdminLayout implements OnInit, OnDestroy {

    constructor(
        private router: Router,
        private mensajeriaService: MensajeriaService
    ) { }

    mostrarModalLogout = false;

    // NOTIFICACIONES

    notificaciones: Notificacion[] = [];
    cantidadNoLeidas = 0;
    mostrarNotificaciones = false;

    private suscripcionNotificaciones?: Subscription;

    ngOnInit(): void {
        this.cargarNotificaciones();

        // Actualizar las notificaciones cada 10 segundos.
        this.suscripcionNotificaciones = interval(10000).subscribe(() => {
            this.cargarNotificaciones();
        });
    }

    ngOnDestroy(): void {
        this.suscripcionNotificaciones?.unsubscribe();
    }

    cargarNotificaciones(): void {
        this.mensajeriaService.obtenerNotificaciones().subscribe({
            next: (respuesta: RespuestaNotificaciones) => {
                this.notificaciones = respuesta.notificaciones;
                this.cantidadNoLeidas = respuesta.no_leidas;
            },
            error: (error) => {
                console.error('Error al cargar notificaciones:', error);
            }
        });
    }

    alternarNotificaciones(): void {
        this.mostrarNotificaciones = !this.mostrarNotificaciones;

        if (this.mostrarNotificaciones) {
            this.cargarNotificaciones();
        }
    }

    abrirNotificacion(notificacion: Notificacion): void {
        this.mensajeriaService
            .marcarNotificacionLeida(notificacion.id)
            .subscribe({
                next: () => {
                    notificacion.leida = true;

                    this.cantidadNoLeidas = this.notificaciones.filter(
                        n => !n.leida
                    ).length;

                    this.mostrarNotificaciones = false;

                    this.router.navigate([
                        '/admin/mensajeria',
                        notificacion.conversacion
                    ]);
                },
                error: (error) => {
                    console.error('Error al marcar notificación:', error);
                }
            });
    }

    // CERRAR SESIÓN

    abrirModalLogout(): void {
        this.mostrarModalLogout = true;
    }

    cancelarLogout(): void {
        this.mostrarModalLogout = false;
    }

    confirmarLogout(): void {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('rol');

        this.router.navigate(['/login']);
    }

    // MENÚ LATERAL

    isSidebarOpen = false;

    toggleSidebar(): void {
        this.isSidebarOpen = !this.isSidebarOpen;
    }
}
