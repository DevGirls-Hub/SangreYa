import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER, Subject } from 'rxjs';
import { Conversacion } from '../../../models/mensajeria.model';
import { MensajeriaService } from '../../../services/mensajeria/mensajeria.service';
import { UsuarioService } from '../../../services/usuario/usuario.service';
import { MensajeriaAdmin } from './mensajeria-admin';

describe('MensajeriaAdmin', () => {
  let fixture: ComponentFixture<MensajeriaAdmin>;
  let conversacionesRequest: Subject<Conversacion[]>;

  beforeEach(async () => {
    conversacionesRequest = new Subject<Conversacion[]>();

    await TestBed.configureTestingModule({
      imports: [MensajeriaAdmin],
      providers: [
        provideRouter([]),
        {
          provide: MensajeriaService,
          useValue: {
            obtenerConversaciones: vi.fn(() => conversacionesRequest),
            obtenerResumen: vi.fn(() => NEVER)
          }
        },
        { provide: UsuarioService, useValue: {} }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(MensajeriaAdmin);
    fixture.detectChanges();
  });

  it('shows the empty state when the conversation request returns an empty list', async () => {
    conversacionesRequest.next([]);
    await fixture.whenStable();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('No hay conversaciones para mostrar.');
    expect(text).not.toContain('Cargando conversaciones...');
  });
});
