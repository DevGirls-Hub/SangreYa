
export type CategoriaConversacion =
    | 'Consultas generales'
    | 'Donación de sangre'
    | 'Campañas de donación'
    | 'Turnos y coordinación'
    | 'Documentación'
    | 'Centros de salud'
    | 'Problemas con la cuenta';

export type EstadoConversacion = 'Abierta' | 'Finalizada';

export type TipoNotificacion =
    | 'Nuevo mensaje'
    | 'Nueva conversación'
    | 'Solicitud de reapertura';

export type TipoRecordatorio = 'Campaña' | 'Turno';

export interface Adjunto {
    id: number;
    nombre_original: string;
    tipo_mime: string;
    tamano: number;
    subido_por: number;
    fecha_subida: string;
}

export interface Recordatorio {
    id: number;
    mensaje: number;
    tipo: TipoRecordatorio;
    campania: number | null;
    campania_titulo?: string;
    fecha_hora: string | null;
    ubicacion: string;
    detalles: string;
    creado_en: string;
}

export interface Mensaje {
    id: number;
    conversacion: number;
    remitente: number;
    remitente_nombre: string;
    contenido: string;
    fecha_envio: string;
    es_mio: boolean;
    leido_por_usuario_en: string | null;
    leido_por_admin_en: string | null;
    adjuntos: Adjunto[];
    recordatorio: Recordatorio | null;
}

export interface Conversacion {
    id: number;
    usuario: number;
    usuario_nombre: string;
    asunto: string;
    categoria: CategoriaConversacion;
    estado: EstadoConversacion;
    solicitud_reapertura: boolean;
    creada_por: number;
    responsable_admin: number | null;
    responsable_admin_nombre: string | null;
    creada_en: string;
    actualizada_en: string;
    ultimo_mensaje: Mensaje | null;
}

export interface CrearConversacionPayload {
    asunto: string;
    categoria: CategoriaConversacion;
    primer_mensaje: string;
    usuario_id?: number;
}

export interface EnviarMensajePayload {
    contenido: string;
}

export interface Notificacion {
    id: number;
    conversacion: number;
    mensaje: number | null;
    tipo: TipoNotificacion;
    titulo: string;
    descripcion: string;
    leida: boolean;
    creada_en: string;
}

export interface RespuestaNotificaciones {
    total: number;
    no_leidas: number;
    notificaciones: Notificacion[];
}

export interface ResumenMensajeria {
    mensajes_no_leidos: number;
    conversaciones_no_leidas: number;
}

export interface CrearRecordatorioPayload {
    tipo: TipoRecordatorio;
    contenido: string;
    campania?: number | null;
    fecha_hora?: string | null;
    ubicacion?: string;
    detalles?: string;
}

export interface RespuestaRecordatorio {
    detail: string;
    mensaje: Mensaje;
    recordatorio: Recordatorio;
}

export interface EnvioMasivoPayload {
    asunto: string;
    categoria: CategoriaConversacion;
    contenido: string;
    destinatarios: number[];
}

export interface RespuestaEnvioMasivo {
    detail: string;
    envio_id: number;
    cantidad_destinatarios: number;
    conversaciones_creadas: number;
}


export interface DestinatarioEnvioMasivo {
    id: number;
    usuario: number;
    usuario_nombre: string;
    conversacion: number;
    enviado_en: string;
}

export interface EnvioMasivoHistorial {
    id: number;
    administrador: number;
    administrador_nombre: string;
    asunto: string;
    categoria: CategoriaConversacion;
    contenido: string;
    cantidad_destinatarios: number;
    creado_en: string;
    destinatarios: DestinatarioEnvioMasivo[];
}

export interface RespuestaHistorialEnvios {
    total_envios: number;
    envios: EnvioMasivoHistorial[];
}
