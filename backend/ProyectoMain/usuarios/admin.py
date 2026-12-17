from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import Usuario


@admin.register(Usuario)
class UsuarioAdmin(UserAdmin):
    model = Usuario

    list_display = (
        'id',
        'email',
        'nombre',
        'apellido',
        'dni',
        'rol',
        'is_active',
        'is_staff',
    )

    search_fields = (
        'email',
        'nombre',
        'apellido',
        'dni',
    )

    list_filter = (
        'rol',
        'is_active',
        'is_staff',
    )

    ordering = ('id',)
    readonly_fields = ('fecha_registro', 'token_version')

    fieldsets = (
        ('Datos de acceso', {
            'fields': ('email', 'username', 'password')
        }),
        ('Datos personales', {
            'fields': (
                'nombre',
                'apellido',
                'dni',
                'fecha_nacimiento',
                'fecha_registro',
            )
        }),
        ('Permisos y roles', {
            'fields': (
                'rol',
                'is_active',
                'is_staff',
                'is_superuser',
                'groups',
                'user_permissions',
            )
        }),
        ('Seguridad', {
            'fields': ('last_login', 'token_version')
        }),
    )

    actions = None

    def has_delete_permission(self, request, obj=None):
        return False

    def has_add_permission(self, request):
        return False