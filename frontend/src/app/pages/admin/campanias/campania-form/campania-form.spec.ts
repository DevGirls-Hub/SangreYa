import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { CentroSalud } from '../../../../models/campania.model';
import { CampaniaService } from '../../../../services/campanias/campania.service';
import { CampaniaForm } from './campania-form';

describe('CampaniaForm', () => {
  let fixture: ComponentFixture<CampaniaForm>;
  let centrosRequest: Subject<CentroSalud[]>;

  beforeEach(async () => {
    centrosRequest = new Subject<CentroSalud[]>();

    await TestBed.configureTestingModule({
      imports: [CampaniaForm],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({}) } }
        },
        {
          provide: CampaniaService,
          useValue: { getCentrosSalud: vi.fn(() => centrosRequest) }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CampaniaForm);
    fixture.detectChanges();
  });

  it('renders health centers after the asynchronous request completes', async () => {
    centrosRequest.next([{
      id: 1,
      nombre: 'Centro de prueba',
      direccion: 'Calle 1',
      barrio: 'Centro',
      localidad: 'Córdoba',
      telefono: null,
      sitio_web: null,
      latitud: '0',
      longitud: '0'
    }]);
    await fixture.whenStable();

    const options = fixture.nativeElement.querySelectorAll('select option');
    expect(options).toHaveLength(2);
    expect(options[1].textContent).toContain('Centro de prueba');
    expect(fixture.nativeElement.textContent).not.toContain('Cargando centros de salud...');
  });
});
