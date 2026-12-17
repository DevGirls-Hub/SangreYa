export interface LoginPayload {
  email: string;
  password: string;
}

export interface TokenResponse {
  access: string;
  refresh: string;
  user: {
    id: number;
    email: string;
    rol: string;
  };
}

export interface RegistroPayload {
  username: string;
  email: string;
  password: string;
  dni: string;
  nombre: string;
  apellido: string;
  fecha_nacimiento: string;
}

export interface RecuperarPasswordPayload {
  email: string;
}

export interface RestablecerPasswordPayload {
  uid: string;
  token: string;
  password: string;
  password_confirmation: string;
}
