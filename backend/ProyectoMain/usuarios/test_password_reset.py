from datetime import date
from urllib.parse import parse_qs, urlparse

from django.contrib.auth.tokens import default_token_generator
from django.core import mail
from django.core.cache import cache
from django.test import override_settings
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework.test import APITestCase
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken
from rest_framework_simplejwt.tokens import RefreshToken

from .models import RolChoices, Usuario


RESET_SETTINGS = {
    'DEFAULT_FROM_EMAIL': 'SangreYa <no-reply@example.test>',
    'EMAIL_BACKEND': 'django.core.mail.backends.locmem.EmailBackend',
    'PASSWORD_RESET_FRONTEND_URL': 'http://127.0.0.1:4300',
}


@override_settings(**RESET_SETTINGS)
class PasswordResetFlowTests(APITestCase):
    def setUp(self):
        cache.clear()
        mail.outbox = []
        self.user = Usuario.objects.create_user(
            username='donante',
            email='donante@example.com',
            password='Original123!',
            dni='12345678',
            nombre='Ana',
            apellido='Gomez',
            fecha_nacimiento=date(1990, 1, 1),
            rol=RolChoices.USUARIO_ESTANDAR,
        )

    def test_request_sends_link_without_disclosing_unknown_email(self):
        known_response = self.client.post(
            '/usuarios/recuperar-password/',
            {'email': self.user.email},
            format='json',
        )
        unknown_response = self.client.post(
            '/usuarios/recuperar-password/',
            {'email': 'inexistente@example.com'},
            format='json',
        )

        self.assertEqual(known_response.status_code, 200)
        self.assertEqual(unknown_response.status_code, 200)
        self.assertEqual(known_response.data, unknown_response.data)
        self.assertEqual(len(mail.outbox), 1)

        reset_url = next(
            line for line in mail.outbox[0].body.splitlines()
            if line.startswith(RESET_SETTINGS['PASSWORD_RESET_FRONTEND_URL'])
        )
        query = parse_qs(urlparse(reset_url).query)
        self.assertIn('uid', query)
        self.assertIn('token', query)

    def test_valid_reset_changes_password_and_invalidates_sessions_and_link(self):
        refresh = RefreshToken.for_user(self.user)
        uid = urlsafe_base64_encode(force_bytes(self.user.pk))
        token = default_token_generator.make_token(self.user)
        payload = {
            'uid': uid,
            'token': token,
            'password': 'NuevaClave123!',
            'password_confirmation': 'NuevaClave123!',
        }

        response = self.client.post(
            '/usuarios/restablecer-password/',
            payload,
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(payload['password']))
        self.assertTrue(
            BlacklistedToken.objects.filter(
                token__jti=str(refresh['jti']),
            ).exists()
        )

        reuse_response = self.client.post(
            '/usuarios/restablecer-password/',
            payload,
            format='json',
        )
        self.assertEqual(reuse_response.status_code, 400)

    def test_mismatched_confirmation_does_not_change_password(self):
        uid = urlsafe_base64_encode(force_bytes(self.user.pk))
        payload = {
            'uid': uid,
            'token': default_token_generator.make_token(self.user),
            'password': 'NuevaClave123!',
            'password_confirmation': 'OtraClave123!',
        }

        response = self.client.post(
            '/usuarios/restablecer-password/',
            payload,
            format='json',
        )

        self.assertEqual(response.status_code, 400)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('Original123!'))

    @override_settings(PASSWORD_RESET_FRONTEND_URL='')
    def test_request_reports_missing_email_configuration(self):
        response = self.client.post(
            '/usuarios/recuperar-password/',
            {'email': self.user.email},
            format='json',
        )

        self.assertEqual(response.status_code, 503)
        self.assertEqual(mail.outbox, [])
