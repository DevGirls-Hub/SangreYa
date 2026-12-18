
import { ChangeDetectorRef, Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Router, RouterModule, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval, Subscription } from 'rxjs';

import { AuthService } from '../../services/auth/auth';
import { MensajeriaService } from '../../services/mensajeria/mensajeria.service';
import {
  Notificacion,
  RespuestaNotificaciones
} from '../../models/mensajeria.model';

@Component({
  selector: 'app-public-layout',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './public-layout.html',
  styleUrls: ['./public-layout.css']
})
export class PublicLayout implements OnInit, OnDestroy {

  isHome = true;

  // NOTIFICACIONES
  notificaciones: Notificacion[] = [];
  cantidadNoLeidas = 0;
  mostrarNotificaciones = false;
  errorNotificaciones = '';

  private suscripcionNotificaciones?: Subscription;

  constructor(
    private router: Router,
    private location: Location,
    private authService: AuthService,
    private mensajeriaService: MensajeriaService,
    private changeDetector: ChangeDetectorRef,
  ) {
    this.isHome = this.router.url === '/';

    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd),
      takeUntilDestroyed()
    ).subscribe((e: NavigationEnd) => {
      this.isHome = e.urlAfterRedirects === '/';
    });
  }

  ngOnInit(): void {
    if (this.isStandardUser()) {
      this.cargarNotificaciones();

      // Actualizar notificaciones cada 10 segundos.
      this.suscripcionNotificaciones = interval(10000).subscribe(() => {
        this.cargarNotificaciones();
      });
    }
  }

  ngOnDestroy(): void {
    this.suscripcionNotificaciones?.unsubscribe();
  }

  isLoggedIn(): boolean {
    return !!localStorage.getItem('access_token');
  }

  isStandardUser(): boolean {
    return this.isLoggedIn() &&
      localStorage.getItem('rol') === 'Usuario Estandar';
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/']);
  }

  goBack(): void {
    this.location.back();
  }

  // NOTIFICACIONES

  cargarNotificaciones(): void {
    this.errorNotificaciones = '';
    this.mensajeriaService.obtenerNotificaciones().subscribe({
      next: (respuesta: RespuestaNotificaciones) => {
        this.notificaciones = respuesta.notificaciones;
        this.cantidadNoLeidas = respuesta.no_leidas;
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        console.error('Error al cargar notificaciones:', error);
        this.errorNotificaciones = 'No se pudieron cargar las notificaciones.';
        this.changeDetector.markForCheck();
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
          this.changeDetector.markForCheck();

          this.router.navigate([
            '/mensajeria',
            notificacion.conversacion
          ]);
        },
        error: (error) => {
          console.error('Error al marcar notificación:', error);
          this.errorNotificaciones = 'No se pudo marcar la notificación como leída.';
          this.changeDetector.markForCheck();
        }
      });
  }
}
