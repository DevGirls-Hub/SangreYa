from pathlib import Path
from django.db import transaction
from rest_framework import serializers
from campanias.models import Campania
from usuarios.models import Usuario, RolChoices
from .models import (Adjunto, Conversacion, EnvioMasivo, EnvioMasivoDestinatario, Mensaje, CategoriaConversacion, EstadoConversacion, Notificacion, Recordatorio, TipoNotificacion, TipoRecordatorio)

class AdjuntoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Adjunto
        fields = [
            'id',
            'nombre_original',
            'tipo_mime',
            'tamano',
            'subido_por',
            'fecha_subida',
        ]
        read_only_fields = fields


class SubirAdjuntosSerializer(serializers.Serializer):
    archivos = serializers.ListField(
        child=serializers.FileField(),
        allow_empty=False,
        write_only=True,
    )

    def validate_archivos(self, archivos):
        if len(archivos) > 3:
            raise serializers.ValidationError(
                'Podés adjuntar un máximo de 3 archivos por mensaje.'
            )

        extensiones_permitidas = {
            '.pdf': 'application/pdf',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.png': 'image/png',
        }

        limite_tamano = 10 * 1024 * 1024  # 10 MB

        for archivo in archivos:
            extension = Path(archivo.name).suffix.lower()

            if extension not in extensiones_permitidas:
                raise serializers.ValidationError(
                    f'El archivo {archivo.name} tiene un formato no permitido.'
                )

            if archivo.size > limite_tamano:
                raise serializers.ValidationError(
                    f'El archivo {archivo.name} supera el límite de 10 MB.'
                )

            # Comprobación de la firma real del archivo.
            archivo.seek(0)
            firma = archivo.read(8)
            archivo.seek(0)

            if extension == '.pdf':
                valido = firma.startswith(b'%PDF-')
            elif extension in ('.jpg', '.jpeg'):
                valido = firma.startswith(b'\xff\xd8\xff')
            elif extension == '.png':
                valido = firma.startswith(b'\x89PNG\r\n\x1a\n')
            else:
                valido = False

            if not valido:
                raise serializers.ValidationError(
                    f'El contenido de {archivo.name} no coincide con su formato.'
                )

            # Guardamos el MIME validado, no el declarado por el navegador.
            archivo.tipo_mime_validado = extensiones_permitidas[extension]

        return archivos
    

class MensajeSerializer(serializers.ModelSerializer):
    remitente_nombre = serializers.SerializerMethodField()
    es_mio = serializers.SerializerMethodField()
    adjuntos = AdjuntoSerializer(many=True, read_only=True)
    recordatorio = serializers.SerializerMethodField()
    
    class Meta:
        model = Mensaje
        fields = [
            'id',
            'conversacion',
            'remitente',
            'remitente_nombre',
            'contenido',
            'fecha_envio',
            'es_mio',
            'leido_por_usuario_en',
            'leido_por_admin_en',
            'adjuntos',
            'recordatorio',
        ]
        read_only_fields = fields

    def get_remitente_nombre(self, obj):
        return f'{obj.remitente.nombre} {obj.remitente.apellido}'

    def get_es_mio(self, obj):
        request = self.context.get('request')
        return request is not None and obj.remitente_id == request.user.id

    def get_recordatorio(self, obj):
        recordatorio = getattr(obj, 'recordatorio', None)

        if recordatorio:
            return RecordatorioSerializer(recordatorio).data

        return None

class ConversacionSerializer(serializers.ModelSerializer):
    usuario_nombre = serializers.SerializerMethodField()
    responsable_admin_nombre = serializers.SerializerMethodField()
    ultimo_mensaje = serializers.SerializerMethodField()

    class Meta:
        model = Conversacion
        fields = [
            'id',
            'usuario',
            'usuario_nombre',
            'asunto',
            'categoria',
            'estado',
            'solicitud_reapertura',
            'creada_por',
            'responsable_admin',
            'responsable_admin_nombre',
            'creada_en',
            'actualizada_en',
            'ultimo_mensaje',
        ]
        read_only_fields = fields

    def get_usuario_nombre(self, obj):
        return f'{obj.usuario.nombre} {obj.usuario.apellido}'

    def get_responsable_admin_nombre(self, obj):
        if obj.responsable_admin:
            return (
                f'{obj.responsable_admin.nombre} '
                f'{obj.responsable_admin.apellido}'
            )
        return None

    def get_ultimo_mensaje(self, obj):
        mensaje = obj.mensajes.order_by('-fecha_envio').first()
        if mensaje:
            return MensajeSerializer(
                mensaje,
                context=self.context,
            ).data
        return None


class CrearConversacionSerializer(serializers.Serializer):
    asunto = serializers.CharField(max_length=120)
    categoria = serializers.ChoiceField(
        choices=CategoriaConversacion.choices,
    )
    primer_mensaje = serializers.CharField()
    usuario_id = serializers.IntegerField(required=False)

    def validate_asunto(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError(
                'El asunto no puede estar vacío.'
            )
        return value

    def validate_primer_mensaje(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError(
                'El mensaje no puede estar vacío.'
            )
        return value

    def validate(self, attrs):
        request = self.context['request']
        usuario_actual = request.user

        if usuario_actual.rol == RolChoices.ADMINISTRADOR:
            usuario_id = attrs.get('usuario_id')

            if not usuario_id:
                raise serializers.ValidationError({
                    'usuario_id': 'Debés seleccionar un usuario destinatario.'
                })

            try:
                destinatario = Usuario.objects.get(
                    pk=usuario_id,
                    rol=RolChoices.USUARIO_ESTANDAR,
                )
            except Usuario.DoesNotExist:
                raise serializers.ValidationError({
                    'usuario_id': 'El usuario destinatario no existe.'
                })

            attrs['destinatario'] = destinatario

        elif usuario_actual.rol == RolChoices.USUARIO_ESTANDAR:
            attrs['destinatario'] = usuario_actual

        else:
            raise serializers.ValidationError(
                'No tenés permiso para crear conversaciones.'
            )

        return attrs

    @transaction.atomic
    def create(self, validated_data):
        request = self.context['request']
        usuario_actual = request.user
        destinatario = validated_data['destinatario']

        conversacion = Conversacion.objects.create(
            usuario=destinatario,
            asunto=validated_data['asunto'],
            categoria=validated_data['categoria'],
            creada_por=usuario_actual,
            responsable_admin=(
                usuario_actual
                if usuario_actual.rol == RolChoices.ADMINISTRADOR
                else None
            ),
        )

        Mensaje.objects.create(
            conversacion=conversacion,
            remitente=usuario_actual,
            contenido=validated_data['primer_mensaje'],
        )

        return conversacion


class EnviarMensajeSerializer(serializers.Serializer):
    contenido = serializers.CharField()

    def validate_contenido(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                'El mensaje no puede estar vacío.'
            )

        return value



class ReasignarResponsableSerializer(serializers.Serializer):
    administrador_id = serializers.IntegerField()

    def validate_administrador_id(self, value):
        try:
            administrador = Usuario.objects.get(
                pk=value,
                rol=RolChoices.ADMINISTRADOR,
                is_active=True,
            )
        except Usuario.DoesNotExist:
            raise serializers.ValidationError(
                'El administrador seleccionado no existe o no está activo.'
            )

        return administrador


class NotificacionSerializer(serializers.ModelSerializer):

    class Meta:
        model = Notificacion
        fields = [
            'id',
            'conversacion',
            'mensaje',
            'tipo',
            'titulo',
            'descripcion',
            'leida',
            'creada_en',
        ]
        read_only_fields = fields
        
        
        
class RecordatorioSerializer(serializers.ModelSerializer):
    campania_titulo = serializers.CharField(
        source='campania.titulo',
        read_only=True,
    )

    class Meta:
        model = Recordatorio
        fields = [
            'id',
            'mensaje',
            'tipo',
            'campania',
            'campania_titulo',
            'fecha_hora',
            'ubicacion',
            'detalles',
            'creado_en',
        ]
        read_only_fields = ['id', 'mensaje', 'creado_en']
        
        
        
        
class CrearRecordatorioSerializer(serializers.Serializer):
    tipo = serializers.ChoiceField(
        choices=TipoRecordatorio.choices,
    )

    contenido = serializers.CharField()

    campania = serializers.PrimaryKeyRelatedField(
        queryset=Campania.objects.all(),
        required=False,
        allow_null=True,
)

    fecha_hora = serializers.DateTimeField(
        required=False,
        allow_null=True,
    )

    ubicacion = serializers.CharField(
        max_length=150,
        required=False,
        allow_blank=True,
    )

    detalles = serializers.CharField(
        required=False,
        allow_blank=True,
    )

    def validate(self, attrs):
        tipo = attrs['tipo']

        contenido = attrs['contenido'].strip()
        if not contenido:
            raise serializers.ValidationError({
                'contenido': 'El mensaje no puede estar vacío.'
            })

        attrs['contenido'] = contenido

        if tipo == TipoRecordatorio.CAMPANIA:
            if not attrs.get('campania'):
                raise serializers.ValidationError({
                    'campania': 'Debés seleccionar una campaña.'
                })

        elif tipo == TipoRecordatorio.TURNO:
            if not attrs.get('fecha_hora'):
                raise serializers.ValidationError({
                    'fecha_hora': 'Debés indicar la fecha y hora.'
                })

            if not attrs.get('ubicacion', '').strip():
                raise serializers.ValidationError({
                    'ubicacion': 'Debés indicar el lugar.'
                })

        return attrs
    
    
class EnvioMasivoSerializer(serializers.Serializer):
    asunto = serializers.CharField(max_length=120)

    categoria = serializers.ChoiceField(
        choices=CategoriaConversacion.choices,
    )

    contenido = serializers.CharField()

    destinatarios = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Usuario.objects.filter(
            rol=RolChoices.USUARIO_ESTANDAR,
            is_active=True,
        ),
    )

    def validate_asunto(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                'El asunto no puede estar vacío.'
            )

        return value

    def validate_contenido(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                'El mensaje no puede estar vacío.'
            )

        return value

    def validate_destinatarios(self, value):
        if not value:
            raise serializers.ValidationError(
                'Debés seleccionar al menos un destinatario.'
            )

        if len(value) > 50:
            raise serializers.ValidationError(
                'Podés seleccionar un máximo de 50 destinatarios.'
            )

        ids = [usuario.id for usuario in value]

        if len(ids) != len(set(ids)):
            raise serializers.ValidationError(
                'No podés seleccionar un mismo usuario más de una vez.'
            )

        return value
    
    
class EnvioMasivoDestinatarioSerializer(serializers.ModelSerializer):
    usuario_nombre = serializers.SerializerMethodField()

    class Meta:
        model = EnvioMasivoDestinatario
        fields = [
            'id',
            'usuario',
            'usuario_nombre',
            'conversacion',
            'enviado_en',
        ]
        read_only_fields = fields

    def get_usuario_nombre(self, obj):
        return f'{obj.usuario.nombre} {obj.usuario.apellido}'


class HistorialEnvioMasivoSerializer(serializers.ModelSerializer):
    administrador_nombre = serializers.SerializerMethodField()
    destinatarios = EnvioMasivoDestinatarioSerializer(
        many=True,
        read_only=True,
    )

    class Meta:
        model = EnvioMasivo
        fields = [
            'id',
            'administrador',
            'administrador_nombre',
            'asunto',
            'categoria',
            'contenido',
            'cantidad_destinatarios',
            'creado_en',
            'destinatarios',
        ]
        read_only_fields = fields

    def get_administrador_nombre(self, obj):
        return (
            f'{obj.administrador.nombre} '
            f'{obj.administrador.apellido}'
        )