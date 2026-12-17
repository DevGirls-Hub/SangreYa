from django.contrib import admin
from .models import Contacto


@admin.register(Contacto)
class ContactoAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'nombre_completo',
        'correo_electronico',
        'motivo',
        'tracked',
        'fecha_creacion',
    )

    search_fields = (
        'nombre_completo',
        'correo_electronico',
        'mensaje',
    )

    list_filter = (
        'motivo',
        'tracked',
        'fecha_creacion',
    )

    ordering = ('tracked', '-fecha_creacion')
    list_per_page = 20
    actions = None

    def has_delete_permission(self, request, obj=None):
        return False