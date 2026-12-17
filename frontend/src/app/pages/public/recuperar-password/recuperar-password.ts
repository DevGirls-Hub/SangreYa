import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';

import {
  passwordsCoinciden,
  validadoresPassword
} from '../../../validators/password.validators';
import { AuthService } from '../../../services/auth/auth';


@Component({
  selector: 'app-recuperar-password',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './recuperar-password.html',
  styleUrls: ['../login/login.css', './recuperar-password.css']
})
export class RecuperarPassword {
  form: FormGroup;
  restablecerForm: FormGroup;
  enviando = false;
  error = '';
  mostrarPassword = false;
  mostrarConfirmarPassword = false;
  mensaje = '';
  readonly uid: string | null;
  readonly token: string | null;
  readonly esRestablecimiento: boolean;

  constructor(
    private fb: FormBuilder,
    route: ActivatedRoute,
    private authService: AuthService,
    private changeDetector: ChangeDetectorRef,
  ) {
    this.uid = route.snapshot.queryParamMap.get('uid');
    this.token = route.snapshot.queryParamMap.get('token');
    this.esRestablecimiento = Boolean(this.uid && this.token);

    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]]
    });
    this.restablecerForm = this.fb.group({
      password: ['', validadoresPassword()],
      confirmar_password: ['', Validators.required]
    }, { validators: passwordsCoinciden });
  }

  onSubmit(): void {
    this.error = '';
    this.mensaje = '';
    const form = this.esRestablecimiento ? this.restablecerForm : this.form;
    form.markAllAsTouched();
    if (form.invalid || this.enviando) {
      return;
    }

    this.enviando = true;
    const solicitud = this.esRestablecimiento
      ? this.enviarNuevaPassword()
      : this.authService.recuperarPassword({
          email: this.form.getRawValue().email,
        });

    solicitud.subscribe({
      next: respuesta => {
        this.enviando = false;
        this.mensaje = respuesta.message;
        if (this.esRestablecimiento) {
          this.restablecerForm.reset();
        }
        this.changeDetector.markForCheck();
      },
      error: (err: HttpErrorResponse) => {
        this.enviando = false;
        const mensajes = Object.values(err.error || {}).flat();
        this.error = String(
          err.status === 0
            ? 'No se pudo conectar con el servicio. Intentá nuevamente más tarde.'
            : err.error?.mensaje ||
              err.error?.detail ||
              mensajes[0] ||
              'No se pudo procesar la solicitud. Revisá los datos.'
        );
        this.changeDetector.markForCheck();
      }
    });
  }

  private enviarNuevaPassword() {
    if (!this.uid || !this.token) {
      throw new Error('Falta el identificador o token de restablecimiento.');
    }

    const { password, confirmar_password } =
      this.restablecerForm.getRawValue();

    return this.authService.restablecerPassword({
      uid: this.uid,
      token: this.token,
      password,
      password_confirmation: confirmar_password,
    });
  }
}
