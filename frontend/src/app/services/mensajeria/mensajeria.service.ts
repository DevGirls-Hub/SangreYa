import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import {
    Adjunto,
    Conversacion,
    CrearConversacionPayload,
    CrearRecordatorioPayload,
    EnvioMasivoPayload,
    Mensaje,
    Notificacion,
    RespuestaEnvioMasivo,
    RespuestaNotificaciones,
    RespuestaRecordatorio,
    ResumenMensajeria,
    EnviarMensajePayload,
    RespuestaHistorialEnvios
} from '../../models/mensajeria.model';

@Injectable({
    providedIn: 'root'
})
export class MensajeriaService {

    private readonly apiUrl =
        'https://irinap34.pythonanywhere.com/mensajeria/';

    constructor(private http: HttpClient) { }

    // CONVERSACIONES

    obtenerConversaciones(): Observable<Conversacion[]> {
        return this.http.get<Conversacion[]>(
            `${this.apiUrl}conversaciones/`
        );
    }

    obtenerConversacion(id: number): Observable<Conversacion> {
        return this.http.get<Conversacion>(
            `${this.apiUrl}conversaciones/${id}/`
        );
    }

    crearConversacion(
        datos: CrearConversacionPayload
    ): Observable<Conversacion> {
        return this.http.post<Conversacion>(
            `${this.apiUrl}conversaciones/`,
            datos
        );
    }

    finalizarConversacion(id: number): Observable<any> {
        return this.http.post(
            `${this.apiUrl}conversaciones/${id}/finalizar/`,
            {}
        );
    }

    solicitarReapertura(id: number): Observable<any> {
        return this.http.post(
            `${this.apiUrl}conversaciones/${id}/solicitar-reapertura/`,
            {}
        );
    }

    resolverReapertura(
        id: number,
        aprobar: boolean
    ): Observable<any> {
        return this.http.post(
            `${this.apiUrl}conversaciones/${id}/resolver-reapertura/`,
            { aprobar }
        );
    }

    reasignarConversacion(
        id: number,
        administradorId: number
    ): Observable<any> {
        return this.http.post(
            `${this.apiUrl}conversaciones/${id}/asignar/`,
            { administrador_id: administradorId }
        );
    }

    // MENSAJES

    obtenerMensajes(id: number): Observable<Mensaje[]> {
        return this.http.get<Mensaje[]>(
            `${this.apiUrl}conversaciones/${id}/mensajes/`
        );
    }

    enviarMensaje(
        id: number,
        datos: EnviarMensajePayload
    ): Observable<Mensaje> {
        return this.http.post<Mensaje>(
            `${this.apiUrl}conversaciones/${id}/mensajes/`,
            datos
        );
    }

    marcarMensajesLeidos(id: number): Observable<any> {
        return this.http.post(
            `${this.apiUrl}conversaciones/${id}/mensajes/leer/`,
            {}
        );
    }

    // RESUMEN

    obtenerResumen(): Observable<ResumenMensajeria> {
        return this.http.get<ResumenMensajeria>(
            `${this.apiUrl}resumen/`
        );
    }

    // NOTIFICACIONES

    obtenerNotificaciones(): Observable<RespuestaNotificaciones> {
        return this.http.get<RespuestaNotificaciones>(
            `${this.apiUrl}notificaciones/`
        );
    }

    marcarNotificacionLeida(id: number): Observable<any> {
        return this.http.post(
            `${this.apiUrl}notificaciones/${id}/leer/`,
            {}
        );
    }

    // ADJUNTOS

    subirAdjuntos(
        mensajeId: number,
        archivos: File[]
    ): Observable<{ detail: string; adjuntos: Adjunto[] }> {

        const formData = new FormData();

        archivos.forEach(archivo => {
            formData.append('archivos', archivo);
        });

        return this.http.post<{ detail: string; adjuntos: Adjunto[] }>(
            `${this.apiUrl}mensajes/${mensajeId}/adjuntos/`,
            formData
        );
    }

    descargarAdjunto(id: number): Observable<Blob> {
        return this.http.get(
            `${this.apiUrl}adjuntos/${id}/descargar/`,
            { responseType: 'blob' }
        );
    }

    // RECORDATORIOS

    crearRecordatorio(
        conversacionId: number,
        datos: CrearRecordatorioPayload
    ): Observable<RespuestaRecordatorio> {
        return this.http.post<RespuestaRecordatorio>(
            `${this.apiUrl}conversaciones/${conversacionId}/recordatorios/`,
            datos
        );
    }

    // ENVÍOS MASIVOS

    enviarMasivo(
        datos: EnvioMasivoPayload
    ): Observable<RespuestaEnvioMasivo> {
        return this.http.post<RespuestaEnvioMasivo>(
            `${this.apiUrl}envios-masivos/`,
            datos
        );
    }


    obtenerHistorialEnvios(): Observable<RespuestaHistorialEnvios> {
        return this.http.get<RespuestaHistorialEnvios>(
            `${this.apiUrl}envios-masivos/historial/`
        );
    }

}
