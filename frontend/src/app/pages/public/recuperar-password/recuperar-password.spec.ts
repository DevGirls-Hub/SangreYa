import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../../services/auth/auth';
import { RecuperarPassword } from './recuperar-password';

describe('RecuperarPassword', () => {
  let fixture: ComponentFixture<RecuperarPassword>;
  let routeParams = convertToParamMap({});
  const authService = {
    recuperarPassword: vi.fn().mockReturnValue(
      of({ message: 'Si existe una cuenta, recibirás un enlace.' })
    ),
    restablecerPassword: vi.fn().mockReturnValue(
      of({ message: 'La contraseña fue actualizada.' })
    )
  };

  beforeEach(async () => {
    routeParams = convertToParamMap({});
    authService.recuperarPassword.mockClear();
    authService.restablecerPassword.mockClear();

    await TestBed.configureTestingModule({
      imports: [RecuperarPassword],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              get queryParamMap() {
                return routeParams;
              }
            }
          }
        },
        { provide: AuthService, useValue: authService }
      ]
    }).compileComponents();
  });

  function createComponent(): void {
    fixture = TestBed.createComponent(RecuperarPassword);
    fixture.detectChanges();
  }

  it('requests a recovery link using only the email address', () => {
    createComponent();
    fixture.componentInstance.form.setValue({ email: 'donante@example.com' });

    fixture.componentInstance.onSubmit();

    expect(authService.recuperarPassword).toHaveBeenCalledWith({
      email: 'donante@example.com'
    });
    expect(fixture.componentInstance.mensaje).toContain('recibirás un enlace');
  });

  it('submits the email token and matching new password', () => {
    routeParams = convertToParamMap({ uid: 'encoded-user-id', token: 'reset-token' });
    createComponent();
    fixture.componentInstance.restablecerForm.setValue({
      password: 'NuevaClave123!',
      confirmar_password: 'NuevaClave123!'
    });

    fixture.componentInstance.onSubmit();

    expect(authService.restablecerPassword).toHaveBeenCalledWith({
      uid: 'encoded-user-id',
      token: 'reset-token',
      password: 'NuevaClave123!',
      password_confirmation: 'NuevaClave123!'
    });
    expect(fixture.componentInstance.mensaje).toBe(
      'La contraseña fue actualizada.'
    );
  });
});
