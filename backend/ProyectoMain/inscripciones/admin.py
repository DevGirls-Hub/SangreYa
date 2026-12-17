from django.contrib import admin
from .models import Inscripcion


@admin.register(Inscripcion)
class InscripcionAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'usuario',
        'campania',
        'fecha_inscripcion',
    )

    search_fields = (
        'usuario__email',
        'usuario__nombre',
        'usuario__apellido',
        'campania__titulo',
    )

    list_filter = (
        'fecha_inscripcion',
    )

    ordering = ('-fecha_inscripcion',)
    list_select_related = ('usuario', 'campania')
    list_per_page = 20
    actions = None

    def has_delete_permission(self, request, obj=None):
        return False