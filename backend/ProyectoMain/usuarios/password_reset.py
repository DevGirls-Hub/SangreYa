import logging
from smtplib import SMTPException
from urllib.parse import urlencode

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework.exceptions import APIException, ValidationError

from .models import Usuario
from .session_security import change_password_and_revoke_sessions


logger = logging.getLogger(__name__)

GENERIC_REQUEST_MESSAGE = (
    'Si existe una cuenta asociada a ese email, se intentará enviar un enlace '
    'para restablecer la contraseña.'
)
INVALID_TOKEN_MESSAGE = 'El enlace no es válido o ya expiró. Solicitá uno nuevo.'


class PasswordResetUnavailable(APIException):
    status_code = 503
    default_detail = 'El servicio de recuperación no está configurado.'
    default_code = 'recuperacion_no_disponible'


def _email_delivery_is_configured():
    if (
        not settings.PASSWORD_RESET_FRONTEND_URL
        or not settings.DEFAULT_FROM_EMAIL
        or not settings.EMAIL_BACKEND
    ):
        return False

    if (
        settings.EMAIL_BACKEND.endswith('.smtp.EmailBackend')
        and not settings.EMAIL_HOST
    ):
        return False

    if settings.EMAIL_USE_TLS and settings.EMAIL_USE_SSL:
        return False

    return True


def request_password_reset(email):
    if not _email_delivery_is_configured():
        raise PasswordResetUnavailable()

    user = Usuario.objects.filter(email__iexact=email, is_active=True).first()
    if user is None:
        return GENERIC_REQUEST_MESSAGE

    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    query = urlencode({'uid': uid, 'token': token})
    reset_url = (
        f'{settings.PASSWORD_RESET_FRONTEND_URL}/recuperar-password?{query}'
    )
    message = (
        'Recibimos una solicitud para restablecer la contraseña de tu cuenta '
        f'de SangreYa.\n\nAbrí este enlace para elegir una nueva contraseña:\n'
        f'{reset_url}\n\nSi no solicitaste este cambio, ignorá este correo.'
    )

    try:
        sent = send_mail(
            'Restablecé tu contraseña de SangreYa',
            message,
            settings.DEFAULT_FROM_EMAIL,
            [user.email],
            fail_silently=False,
        )
    except (OSError, SMTPException):
        logger.exception('No se pudo enviar un correo de recuperación.')
        # Keep the response identical for known and unknown accounts.
        return GENERIC_REQUEST_MESSAGE

    if sent != 1:
        logger.error('El backend de correo no aceptó el mensaje de recuperación.')

    return GENERIC_REQUEST_MESSAGE


def confirm_password_reset(uid, token, password):
    try:
        user_id = force_str(urlsafe_base64_decode(uid))
        user = Usuario.objects.get(pk=user_id, is_active=True)
    except (OverflowError, TypeError, ValueError, Usuario.DoesNotExist):
        raise ValidationError({'token': INVALID_TOKEN_MESSAGE})

    if not default_token_generator.check_token(user, token):
        raise ValidationError({'token': INVALID_TOKEN_MESSAGE})

    change_password_and_revoke_sessions(user, password)
