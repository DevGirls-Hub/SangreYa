from rest_framework.permissions import BasePermission
from usuarios.models import RolChoices


class EsAdministradorOMiembro(BasePermission):
    """
    Permite el acceso al administrador o al usuario propietario
    de la conversación.
    """

    def has_permission(self, request, view):
        return request.user.is_authenticated

    def has_object_permission(self, request, view, obj):
        if request.user.rol == RolChoices.ADMINISTRADOR:
            return True

        return obj.usuario_id == request.user.id
