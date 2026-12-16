import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import Swal from 'sweetalert2';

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
  enviando = false;
  error = '';
  mostrarPassword = false;
  mostrarConfirmarPassword = false;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private authService: AuthService,
    private changeDetector: ChangeDetectorRef,
  ) {
    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', validadoresPassword()],
      confirmar_password: ['', Validators.required]
    }, { validators: passwordsCoinciden });
  }

  onSubmit(): void {
    this.error = '';
    this.form.markAllAsTouched();

    if (this.form.invalid || this.enviando) {
      return;
    }

    this.enviando = true;
    const { confirmar_password, ...datosRecuperacion } = this.form.getRawValue();

    this.authService.recuperarPassword(datosRecuperacion).subscribe({
      next: respuesta => {
        this.enviando = false;
        this.changeDetector.markForCheck();
        Swal.fire({
          icon: 'success',
          title: 'Solicitud procesada',
          text: respuesta.message,
          confirmButtonText: 'Ir al login'
        }).then(() => this.router.navigate(['/login']));
      },
      error: (err: HttpErrorResponse) => {
        this.enviando = false;
        const mensajes = Object.values(err.error || {}).flat();
        this.error = String(
          err.error?.mensaje ||
          mensajes[0] ||
          'No se pudo procesar la solicitud. Revisá los datos.'
        );
        this.changeDetector.markForCheck();
      }
    });
  }
}
