from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework.validators import UniqueValidator
from django.core.validators import RegexValidator
from django.db import transaction
from .models import Usuario, RolChoices
from django.contrib.auth import authenticate
from ProyectoMain.security_log import LOGIN_FAILED, log_security_event, mask_email
from .session_security import change_password_and_revoke_sessions


VALIDADORES_PASSWORD = [
    RegexValidator(
        regex=r'[A-Z]',
        message='La contraseña debe contener al menos una mayúscula.'
    ),
    RegexValidator(
        regex=r'[a-z]',
        message='La contraseña debe contener al menos una minúscula.'
    ),
    RegexValidator(
        regex=r'[0-9]',
        message='La contraseña debe contener al menos un número.'
    ),
    RegexValidator(
        regex=r'[^A-Za-zÁÉÍÓÚáéíóúÑñÜü0-9\s]',
        message='La contraseña debe contener al menos un carácter especial.'
    ),
]


def campo_password():
    return serializers.CharField(
        write_only=True,
        min_length=10,
        error_messages={
            'min_length': 'La contraseña debe tener al menos 10 caracteres.'
        },
        validators=VALIDADORES_PASSWORD,
    )


class UsuarioSerializer(serializers.ModelSerializer):

    password = campo_password()
    email = serializers.EmailField(
        validators=[
            UniqueValidator(
                queryset=Usuario.objects.all(),
                message='El correo electrónico ya está registrado.',
            ),
        ],
    )
    dni = serializers.CharField(
        max_length=8,
        validators=[
            RegexValidator(
                regex=r'^\d{7,8}$',
                message='El DNI debe contener entre 7 y 8 dígitos.',
            ),
            UniqueValidator(
                queryset=Usuario.objects.all(),
                message='El DNI ya está registrado.',
            ),
        ],
    )

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if self.instance is not None:
            self.fields['password'].required = False

    class Meta:
        model = Usuario
        fields = [
            'id',
            'username',
            'email',
            'password',  
            'dni',
            'nombre',
            'apellido',
            'fecha_nacimiento',
            'fecha_registro',
            'rol',
        ]
        read_only_fields = [
            'rol',
        ]

    def create(self, validated_data):
        password = validated_data.pop('password')
        validated_data['rol'] = RolChoices.USUARIO_ESTANDAR
        user = Usuario(**validated_data)
        user.set_password(password)  
        user.save()
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        validated_data.pop('rol', None)
        with transaction.atomic():
            user = super().update(instance, validated_data)
            if password:
                change_password_and_revoke_sessions(user, password)

        return user


class SolicitarRecuperacionSerializer(serializers.Serializer):
    email = serializers.EmailField()


class RestablecerPasswordSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    password = campo_password()
    password_confirmation = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        if attrs['password'] != attrs['password_confirmation']:
            raise serializers.ValidationError({
                'password_confirmation': 'Las contraseñas no coinciden.',
            })
        return attrs


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):

    def validate(self, attrs):

        email = attrs.get('email')
        password = attrs.get('password')

        user = authenticate(
            username=email,
            password=password
        )

        if user is None:
            log_security_event(
                self.context.get('request'),
                LOGIN_FAILED,
                'invalid_credentials',
                detail=f'email={mask_email(email)}',
            )
            raise AuthenticationFailed(
                'Credenciales incorrectas',
                code='credenciales_incorrectas',
            )

        refresh = self.get_token(user)

        data = {
            'refresh': str(refresh),
            'access': str(refresh.access_token),

            'user': {
                'id': user.id,
                'email': user.email,
                'rol': user.rol
            }
        }

        return data

    @classmethod
    def get_token(cls, user):

        token = super().get_token(user)

        token['id'] = user.id
        token['email'] = user.email
        token['rol'] = user.rol
        token['token_version'] = user.token_version

        return token
