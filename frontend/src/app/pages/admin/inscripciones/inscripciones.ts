import { DatePipe } from '@angular/common';
import { Component, computed, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { Campania } from '../../../models/campania.model';
import { CampaniaService } from '../../../services/campanias/campania.service';
import {
  InscripcionesCampaniaResponse,
  InscripcionService,
} from '../../../services/inscripciones/inscripcion.service';

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe],
  templateUrl: './inscripciones.html',
  styleUrls: ['./inscripciones.css']
})

export class AdminInscripciones implements OnInit {
  campanias = signal<Campania[]>([]);
  seleccion = signal<InscripcionesCampaniaResponse | null>(null);
  busqueda = signal('');
  cargandoCampanias = signal(true);
  cargandoDetalle = signal(false);
  errorCampanias = signal('');
  errorDetalle = signal('');
  private campaniaSeleccionadaId: number | null = null;

  usuariosVisibles = computed(() => {
    const detalle = this.seleccion();
    const busqueda = this.busqueda().trim().toLowerCase();
    if (!detalle || !busqueda) return detalle?.usuarios || [];

    return detalle.usuarios.filter(usuario => [
      usuario.nombre,
      usuario.apellido,
      usuario.dni,
      usuario.email,
    ].some(valor => valor.toLowerCase().includes(busqueda)));
  });

  constructor(
    private campaniaService: CampaniaService,
    private inscripcionService: InscripcionService,
    private route: ActivatedRoute,
  ) {}

  ngOnInit(): void {
    this.cargarCampanias();
  }

  cargarCampanias(): void {
    this.cargandoCampanias.set(true);
    this.errorCampanias.set('');
    this.campaniaService.getCampanias().subscribe({
      next: campanias => {
        this.campanias.set(campanias);
        this.cargandoCampanias.set(false);
        const campaniaId = Number(this.route.snapshot.queryParamMap.get('campania'));
        if (Number.isSafeInteger(campaniaId) && campaniaId > 0) {
          this.seleccionar(campaniaId);
        }
      },
      error: () => {
        this.errorCampanias.set('No se pudieron cargar las campañas.');
        this.cargandoCampanias.set(false);
      },
    });
  }

  seleccionar(campaniaId: number): void {
    if (!Number.isSafeInteger(campaniaId) || campaniaId <= 0) {
      this.errorDetalle.set('El identificador de la campaña no es válido.');
      return;
    }

    this.campaniaSeleccionadaId = campaniaId;
    this.errorDetalle.set('');
    this.busqueda.set('');
    this.cargandoDetalle.set(true);
    this.inscripcionService.obtenerPorCampania(campaniaId).subscribe({
      next: detalle => {
        this.seleccion.set(detalle);
        this.cargandoDetalle.set(false);
      },
      error: () => {
        this.errorDetalle.set('No se pudieron cargar las personas inscriptas en la campaña.');
        this.cargandoDetalle.set(false);
      },
    });
  }

  reintentarDetalle(): void {
    if (this.campaniaSeleccionadaId !== null) {
      this.seleccionar(this.campaniaSeleccionadaId);
    }
  }

  actualizarBusqueda(event: Event): void {
    this.busqueda.set((event.target as HTMLInputElement).value);
  }
}
