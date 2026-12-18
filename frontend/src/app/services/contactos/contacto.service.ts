import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Contacto, NuevoContacto } from '../../models/contacto.model';
import { environment } from '../../../environments/environment';


@Injectable({ providedIn: 'root' })
export class ContactoService {
  private readonly apiUrl = `${environment.apiUrl}/contactos/`;

  constructor(private http: HttpClient) {}

  crear(contacto: NuevoContacto): Observable<Contacto> {
    return this.http.post<Contacto>(this.apiUrl, contacto);
  }

  obtenerTodos(): Observable<Contacto[]> {
    return this.http.get<Contacto[]>(this.apiUrl);
  }

  obtenerPorId(id: number): Observable<Contacto> {
    return this.http.get<Contacto>(`${this.apiUrl}${id}/`);
  }

  actualizarTracked(id: number, tracked: boolean): Observable<Contacto> {
    return this.http.put<Contacto>(`${this.apiUrl}${id}/`, { tracked });
  }
}
