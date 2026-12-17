from django.contrib import admin
from .models import (
    Conversacion,
    Mensaje,
    Adjunto,
    Notificacion,
    Recordatorio,
    EnvioMasivo,
    EnvioMasivoDestinatario,
)


@admin.register(Conversacion)
class ConversacionAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'asunto',
        'usuario',
        'categoria',
        'estado',
        'responsable_admin',
        'creada_en',
        'actualizada_en',
    )

    search_fields = (
        'asunto',
        'usuario__email',
        'usuario__nombre',
        'usuario__apellido',
        'responsable_admin__email',
    )

    list_filter = (
        'estado',
        'categoria',
        'creada_en',
    )

    ordering = ('-actualizada_en',)
    list_select_related = ('usuario', 'responsable_admin')
    list_per_page = 20
    actions = None

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Mensaje)
class MensajeAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'conversacion',
        'remitente',
        'fecha_envio',
        'leido_por_usuario_en',
        'leido_por_admin_en',
    )

    search_fields = (
        'contenido',
        'remitente__email',
        'conversacion__asunto',
    )

    list_filter = (
        'fecha_envio',
    )

    ordering = ('-fecha_envio',)
    list_select_related = ('conversacion', 'remitente')
    list_per_page = 20
    actions = None

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Adjunto)
class AdjuntoAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'nombre_original',
        'mensaje',
        'tipo_mime',
        'tamano',
        'subido_por',
        'fecha_subida',
    )

    search_fields = (
        'nombre_original',
        'tipo_mime',
        'subido_por__email',
    )

    list_filter = (
        'tipo_mime',
        'fecha_subida',
    )

    readonly_fields = ('fecha_subida',)
    list_per_page = 20
    actions = None

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Notificacion)
class NotificacionAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'destinatario',
        'tipo',
        'titulo',
        'leida',
        'creada_en',
    )

    search_fields = (
        'destinatario__email',
        'titulo',
        'descripcion',
    )

    list_filter = (
        'tipo',
        'leida',
        'creada_en',
    )

    ordering = ('-creada_en',)
    list_select_related = ('destinatario', 'conversacion')
    list_per_page = 20
    actions = None

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Recordatorio)
class RecordatorioAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'tipo',
        'mensaje',
        'campania',
        'fecha_hora',
        'creado_en',
    )

    search_fields = (
        'detalles',
        'ubicacion',
        'campania__titulo',
    )

    list_filter = (
        'tipo',
        'fecha_hora',
    )

    ordering = ('-creado_en',)
    list_select_related = ('mensaje', 'campania')
    list_per_page = 20
    actions = None

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(EnvioMasivo)
class EnvioMasivoAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'asunto',
        'administrador',
        'categoria',
        'cantidad_destinatarios',
        'creado_en',
    )

    search_fields = (
        'asunto',
        'administrador__email',
        'contenido',
    )

    list_filter = (
        'categoria',
        'creado_en',
    )

    ordering = ('-creado_en',)
    list_select_related = ('administrador',)
    list_per_page = 20
    actions = None

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(EnvioMasivoDestinatario)
class EnvioMasivoDestinatarioAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'envio',
        'usuario',
        'conversacion',
        'enviado_en',
    )

    search_fields = (
        'usuario__email',
        'envio__asunto',
        'conversacion__asunto',
    )

    list_filter = (
        'enviado_en',
    )

    ordering = ('-enviado_en',)
    list_select_related = ('envio', 'usuario', 'conversacion')
    list_per_page = 20
    actions = None

    def has_delete_permission(self, request, obj=None):
        return False