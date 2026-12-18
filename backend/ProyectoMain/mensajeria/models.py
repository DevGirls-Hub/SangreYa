from django.conf import settings
from django.db import models
import uuid
from pathlib import Path
from .storage import AlmacenamientoPrivado

def ruta_adjunto_mensajeria(instance, filename):
    extension = Path(filename).suffix.lower()
    nombre = f'{uuid.uuid4().hex}{extension}'
    return f'mensajeria/adjuntos/{nombre}'



class CategoriaConversacion(models.TextChoices):
    CONSULTAS_GENERALES = 'Consultas generales', 'Consultas generales'
    DONACION_SANGRE = 'Donación de sangre', 'Donación de sangre'
    CAMPANIAS = 'Campañas de donación', 'Campañas de donación'
    TURNOS = 'Turnos y coordinación', 'Turnos y coordinación'
    DOCUMENTACION = 'Documentación', 'Documentación'
    CENTROS_SALUD = 'Centros de salud', 'Centros de salud'
    PROBLEMAS_CUENTA = 'Problemas con la cuenta', 'Problemas con la cuenta'


class EstadoConversacion(models.TextChoices):
    ABIERTA = 'Abierta', 'Abierta'
    FINALIZADA = 'Finalizada', 'Finalizada'


class Conversacion(models.Model):
    usuario = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='conversaciones',
    )

    asunto = models.CharField(max_length=120)

    categoria = models.CharField(
        max_length=30,
        choices=CategoriaConversacion.choices,
    )

    estado = models.CharField(
        max_length=12,
        choices=EstadoConversacion.choices,
        default=EstadoConversacion.ABIERTA,
    )

    solicitud_reapertura = models.BooleanField(default=False)

    creada_por = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='conversaciones_creadas',
    )

    responsable_admin = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='conversaciones_asignadas',
    )

    creada_en = models.DateTimeField(auto_now_add=True)
    actualizada_en = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'mensajeria_conversaciones'
        ordering = ['-actualizada_en']
        verbose_name = 'Conversación'
        verbose_name_plural = 'Conversaciones'

    def __str__(self):
        return self.asunto


class Mensaje(models.Model):
    conversacion = models.ForeignKey(
        Conversacion,
        on_delete=models.CASCADE,
        related_name='mensajes',
    )

    remitente = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='mensajes_enviados',
    )

    contenido = models.TextField()

    fecha_envio = models.DateTimeField(auto_now_add=True)

    leido_por_usuario_en = models.DateTimeField(
        null=True,
        blank=True,
    )

    leido_por_admin_en = models.DateTimeField(
        null=True,
        blank=True,
    )

    class Meta:
        db_table = 'mensajeria_mensajes'
        ordering = ['fecha_envio']
        verbose_name = 'Mensaje'
        verbose_name_plural = 'Mensajes'

    def __str__(self):
        return f'Mensaje de {self.remitente} - {self.fecha_envio}'



class Adjunto(models.Model):
    mensaje = models.ForeignKey(
        Mensaje,
        on_delete=models.CASCADE,
        related_name='adjuntos',
    )
    archivo = models.FileField(
        storage=AlmacenamientoPrivado(),
        upload_to=ruta_adjunto_mensajeria,
    )
    nombre_original = models.CharField(max_length=255)
    tipo_mime = models.CharField(max_length=100)
    tamano = models.PositiveBigIntegerField()
    subido_por = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='adjuntos_mensajeria',
    )
    fecha_subida = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'mensajeria_adjuntos'
        ordering = ['fecha_subida']
        verbose_name = 'Adjunto'
        verbose_name_plural = 'Adjuntos'

    def __str__(self):
        return self.nombre_original


class TipoNotificacion(models.TextChoices):
    NUEVO_MENSAJE = 'Nuevo mensaje', 'Nuevo mensaje'
    NUEVA_CONVERSACION = 'Nueva conversación', 'Nueva conversación'
    SOLICITUD_REAPERTURA = 'Solicitud de reapertura', 'Solicitud de reapertura'


class Notificacion(models.Model):

    destinatario = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notificaciones_mensajeria',
    )

    conversacion = models.ForeignKey(
        Conversacion,
        on_delete=models.CASCADE,
        related_name='notificaciones',
    )

    mensaje = models.ForeignKey(
        Mensaje,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='notificaciones',
    )

    tipo = models.CharField(
        max_length=30,
        choices=TipoNotificacion.choices,
    )

    titulo = models.CharField(max_length=120)

    descripcion = models.CharField(max_length=255)

    leida = models.BooleanField(default=False)

    creada_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'mensajeria_notificaciones'
        ordering = ['-creada_en']
        verbose_name = 'Notificación'
        verbose_name_plural = 'Notificaciones'

    def __str__(self):
        return f'{self.titulo} - {self.destinatario}'
    
    
class TipoRecordatorio(models.TextChoices):
    CAMPANIA = 'Campaña', 'Campaña'
    TURNO = 'Turno', 'Turno y coordinación'


class Recordatorio(models.Model):
    mensaje = models.OneToOneField(
        Mensaje,
        on_delete=models.CASCADE,
        related_name='recordatorio',
    )

    tipo = models.CharField(
        max_length=10,
        choices=TipoRecordatorio.choices,
    )

    campania = models.ForeignKey(
        'campanias.Campania',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='recordatorios_mensajeria',
    )

    fecha_hora = models.DateTimeField(
        null=True,
        blank=True,
    )

    ubicacion = models.CharField(
        max_length=150,
        blank=True,
    )

    detalles = models.TextField(
        blank=True,
    )

    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'mensajeria_recordatorios'
        ordering = ['-creado_en']
        verbose_name = 'Recordatorio'
        verbose_name_plural = 'Recordatorios'

    def __str__(self):
        return f'Recordatorio {self.tipo} - Mensaje {self.mensaje_id}'


    
class EnvioMasivo(models.Model):
    administrador = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='envios_masivos_realizados',
    )

    asunto = models.CharField(max_length=120)

    categoria = models.CharField(
        max_length=30,
        choices=CategoriaConversacion.choices,
    )

    contenido = models.TextField()

    cantidad_destinatarios = models.PositiveIntegerField(default=0)

    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'mensajeria_envios_masivos'
        ordering = ['-creado_en']
        verbose_name = 'Envío masivo'
        verbose_name_plural = 'Envíos masivos'

    def __str__(self):
        return f'Envío masivo {self.id} - {self.asunto}'


class EnvioMasivoDestinatario(models.Model):
    envio = models.ForeignKey(
        EnvioMasivo,
        on_delete=models.CASCADE,
        related_name='destinatarios',
    )

    usuario = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='envios_masivos_recibidos',
    )

    conversacion = models.OneToOneField(
        Conversacion,
        on_delete=models.PROTECT,
        related_name='envio_masivo',
    )

    enviado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'mensajeria_envios_masivos_destinatarios'
        ordering = ['enviado_en']
        constraints = [
            models.UniqueConstraint(
                fields=['envio', 'usuario'],
                name='unique_usuario_por_envio_masivo',
            ),
        ]
        verbose_name = 'Destinatario de envío masivo'
        verbose_name_plural = 'Destinatarios de envíos masivos'

    def __str__(self):
        return f'{self.usuario} - Envío {self.envio_id}'