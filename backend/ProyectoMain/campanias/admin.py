from django.contrib import admin
from .models import Campania


@admin.register(Campania)
class CampaniaAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'titulo',
        'centro_salud',
        'ubicacion',
        'fecha_inicio',
        'fecha_fin',
        'estado_campania',
        'cupo_maximo',
    )

    search_fields = (
        'titulo',
        'descripcion',
        'ubicacion',
        'centro_salud__nombre',
    )

    list_filter = (
        'estado_campania',
        'fecha_inicio',
        'fecha_fin',
    )

    ordering = ('-fecha_inicio',)
    list_per_page = 20
    actions = None

    def has_delete_permission(self, request, obj=None):
        return False