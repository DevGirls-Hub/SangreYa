from django.contrib import admin
from .models import CentroSalud


@admin.register(CentroSalud)
class CentroSaludAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'nombre',
        'barrio',
        'localidad',
        'direccion',
        'telefono',
    )

    search_fields = (
        'nombre',
        'direccion',
        'barrio',
        'localidad',
    )

    list_filter = (
        'localidad',
        'barrio',
    )

    ordering = ('localidad', 'nombre')
    list_per_page = 20
    actions = None

    def has_delete_permission(self, request, obj=None):
        return False