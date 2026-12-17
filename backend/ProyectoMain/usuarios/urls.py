from django.urls import path

from .views import (
    RecuperarPasswordView,
    RegistroView,
    RestablecerPasswordView,
    UsuarioDetailView,
    UsuarioListView,
)


urlpatterns = [
    path('registro/', RegistroView.as_view(), name='usuario-registro'),
    path(
        'recuperar-password/',
        RecuperarPasswordView.as_view(),
        name='usuario-recuperar-password',
    ),
    path(
        'restablecer-password/',
        RestablecerPasswordView.as_view(),
        name='usuario-restablecer-password',
    ),
    path('', UsuarioListView.as_view(), name='usuario-list'),
    path('<int:usuario_id>/', UsuarioDetailView.as_view(), name='usuario-detail'),
]
