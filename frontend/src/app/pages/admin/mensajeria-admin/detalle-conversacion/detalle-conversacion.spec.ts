import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { NEVER, Subject, of } from 'rxjs';
import { Conversacion, Mensaje } from '../../../../models/mensajeria.model';
import { CampaniaService } from '../../../../services/campanias/campania.service';
import { MensajeriaService } from '../../../../services/mensajeria/mensajeria.service';
import { UsuarioService } from '../../../../services/usuario/usuario.service';
import { DetalleConversacionAdmin } from './detalle-conversacion';

describe('DetalleConversacionAdmin', () => {
  let fixture: ComponentFixture<DetalleConversacionAdmin>;
  let conversacionRequest: Subject<Conversacion>;
  let mensajesRequest: Subject<Mensaje[]>;

  beforeEach(async () => {
    conversacionRequest = new Subject<Conversacion>();
    mensajesRequest = new Subject<Mensaje[]>();

    await TestBed.configureTestingModule({
      imports: [DetalleConversacionAdmin],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ id: '42' })
            }
          }
        },
        { provide: Router, useValue: { navigate: vi.fn() } },
        {
          provide: MensajeriaService,
          useValue: {
            obtenerConversacion: vi.fn(() => conversacionRequest),
            obtenerMensajes: vi.fn(() => mensajesRequest),
            marcarMensajesLeidos: vi.fn(() => of(null))
          }
        },
        {
          provide: CampaniaService,
          useValue: { getCampanias: vi.fn() }
        },
        {
          provide: UsuarioService,
          useValue: { getUsuarios: vi.fn(() => NEVER) }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DetalleConversacionAdmin);
    fixture.detectChanges();
  });

  it('replaces the loading state with an error when the conversation request fails', async () => {
    conversacionRequest.error(new Error('Request failed'));
    await fixture.whenStable();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('No se pudo cargar la conversación.');
    expect(text).not.toContain('Cargando conversación...');
  });

  it('replaces the loading state with an error when the messages request fails', async () => {
    conversacionRequest.next({
      id: 42,
      usuario: 7,
      usuario_nombre: 'Donante',
      asunto: 'Consulta',
      categoria: 'Consultas generales',
      estado: 'Abierta',
      solicitud_reapertura: false,
      creada_por: 7,
      responsable_admin: null,
      responsable_admin_nombre: null,
      creada_en: '2026-01-01T10:00:00Z',
      actualizada_en: '2026-01-01T10:00:00Z',
      ultimo_mensaje: null
    });
    mensajesRequest.error(new Error('Request failed'));
    await fixture.whenStable();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('No se pudieron cargar los mensajes.');
    expect(text).not.toContain('Cargando conversación...');
  });

  it('renders the conversation and messages after successful requests', () => {
    conversacionRequest.next({
      id: 42,
      usuario: 7,
      usuario_nombre: 'Donante',
      asunto: 'Consulta',
      categoria: 'Consultas generales',
      estado: 'Abierta',
      solicitud_reapertura: false,
      creada_por: 7,
      responsable_admin: null,
      responsable_admin_nombre: null,
      creada_en: '2026-01-01T10:00:00Z',
      actualizada_en: '2026-01-01T10:00:00Z',
      ultimo_mensaje: null
    });
    mensajesRequest.next([{
      id: 9,
      conversacion: 42,
      remitente: 7,
      remitente_nombre: 'Donante',
      contenido: 'Mensaje de prueba',
      fecha_envio: '2026-01-01T10:00:00Z',
      es_mio: false,
      leido_por_usuario_en: null,
      leido_por_admin_en: null,
      adjuntos: [],
      recordatorio: null
    }]);
    fixture.detectChanges();

    expect(fixture.componentInstance.cargando).toBe(false);
    expect(fixture.componentInstance.conversacion?.asunto).toBe('Consulta');
    expect(fixture.componentInstance.mensajes).toHaveLength(1);
    expect(fixture.nativeElement.textContent).not.toContain('Cargando conversación...');
  });
});
