import { ChangeDetectorRef, Component } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import Swal from 'sweetalert2';
import { AuthService } from '../../../services/auth/auth';
import {
  passwordsCoinciden,
  validadoresPassword
} from '../../../validators/password.validators';
import { advertenciaEdad } from '../../../validators/edad.validator';

@Component({
  selector: 'app-registro',
  imports: [ReactiveFormsModule],
  templateUrl: './registro.html',
  styleUrl: './registro.css'
})
export class Registro {

  registroForm: FormGroup;
  mensaje = '';
  error = '';
  cargando = false;
  mostrarPassword = false;
  mostrarConfirmarPassword = false;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private authService: AuthService,
    private changeDetector: ChangeDetectorRef,
  ) {
    this.registroForm = this.fb.group({
      username: ['', [Validators.required, Validators.minLength(3)]],
      email: ['', [Validators.required, Validators.email]],
       password: ['', validadoresPassword()],
       confirmar_password: ['', Validators.required],
      nombre: ['', Validators.required],
       apellido: ['', Validators.required],
       fecha_nacimiento: ['', Validators.required],
       dni: ['', [Validators.required, Validators.minLength(7), Validators.maxLength(8)]],
       rol: ['Usuario Estandar']
     }, { validators: passwordsCoinciden });
  }

  advertenciaFechaNacimiento(): string {
    return advertenciaEdad(this.registroForm.get('fecha_nacimiento')?.value);
  }

  onSubmit() {
    this.mensaje = '';
    this.error = '';

    if (this.registroForm.invalid) {
      this.registroForm.markAllAsTouched();
      return;
    }

    if (this.cargando) return;
    this.cargando = true;

    const { confirmar_password, ...datosRegistro } = this.registroForm.getRawValue();

    this.authService.registrar(datosRegistro).subscribe({
      next: () => {
        this.cargando = false;
        this.changeDetector.markForCheck();
        Swal.fire({
          icon: 'success',
          title: 'Usuario registrado',
          text: 'El usuario fue registrado correctamente',
          confirmButtonText: 'Aceptar'
        });

        setTimeout(() => this.router.navigate(['/login']), 2000);
      },
      error: (err) => {
        this.cargando = false;
        this.error = err.status === 0
          ? 'No se pudo conectar con el servicio. Intentá nuevamente más tarde.'
          : 'Error al registrar. Verificá los datos.';
        this.changeDetector.markForCheck();
      }
    });
  }
}
