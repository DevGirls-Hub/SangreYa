import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { throwError } from 'rxjs';
import { AuthService } from '../../../services/auth/auth';
import { Login } from './login';

describe('Login', () => {
  let fixture: ComponentFixture<Login>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            iniciarSesion: vi.fn(() =>
              throwError(() => new HttpErrorResponse({ status: 0 }))
            )
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
  });

  it('shows a connection error when authentication cannot reach the API', async () => {
    fixture.componentInstance.loginForm.setValue({
      email: 'donante@example.com',
      password: 'clave-segura'
    });

    fixture.componentInstance.onSubmit();
    await fixture.whenStable();

    const alert = fixture.nativeElement.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain(
      'No se pudo conectar con el servicio.'
    );
  });
});
