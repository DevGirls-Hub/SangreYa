from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.http import FileResponse
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from usuarios.models import RolChoices, Usuario
from .models import Adjunto, Conversacion, EnvioMasivo, EnvioMasivoDestinatario, Mensaje, EstadoConversacion, Notificacion, Recordatorio, TipoNotificacion
from .serializers import (ConversacionSerializer, CrearRecordatorioSerializer, EnvioMasivoSerializer, HistorialEnvioMasivoSerializer, MensajeSerializer, CrearConversacionSerializer, EnviarMensajeSerializer, NotificacionSerializer, ReasignarResponsableSerializer, AdjuntoSerializer, RecordatorioSerializer, SubirAdjuntosSerializer)
from .throttles import MensajeriaThrottle

def notificar_administradores(
    conversacion,
    tipo,
    titulo,
    descripcion,
    mensaje=None,
):
    administradores = Usuario.objects.filter(
        rol=RolChoices.ADMINISTRADOR,
        is_active=True,
    )

    Notificacion.objects.bulk_create([
        Notificacion(
            destinatario=administrador,
            conversacion=conversacion,
            mensaje=mensaje,
            tipo=tipo,
            titulo=titulo,
            descripcion=descripcion,
        )
        for administrador in administradores
    ])
    

class ConversacionQuerysetMixin:
    """
    Los administradores pueden consultar todas las conversaciones.
    Los usuarios estándar solamente pueden consultar las propias.
    """

    def get_queryset(self, request):
        queryset = Conversacion.objects.select_related(
            'usuario',
            'creada_por',
            'responsable_admin',
        )

        if request.user.rol == RolChoices.ADMINISTRADOR:
            return queryset

        return queryset.filter(usuario=request.user)

    def get_conversacion(self, request, conversacion_id):
        return get_object_or_404(
            self.get_queryset(request),
            pk=conversacion_id,
        )


class ConversacionListCreateView(
    ConversacionQuerysetMixin,
    APIView,
):
    def get(self, request):
        conversaciones = self.get_queryset(request)

        serializer = ConversacionSerializer(
            conversaciones,
            many=True,
            context={'request': request},
        )

        return Response(serializer.data)

    def post(self, request):
        serializer = CrearConversacionSerializer(
            data=request.data,
            context={'request': request},
        )

        serializer.is_valid(raise_exception=True)
        conversacion = serializer.save()
        
        mensaje_inicial = conversacion.mensajes.order_by(
            '-fecha_envio'
        ).first()

        if request.user.rol == RolChoices.ADMINISTRADOR:

            Notificacion.objects.create(
                destinatario=conversacion.usuario,
                conversacion=conversacion,
                mensaje=mensaje_inicial,
                tipo=TipoNotificacion.NUEVA_CONVERSACION,
                titulo='Nueva conversación',
                descripcion='Un administrador inició una conversación con vos.',
            )

        else:

            notificar_administradores(
                conversacion=conversacion,
                tipo=TipoNotificacion.NUEVA_CONVERSACION,
                titulo='Nueva conversación',
                descripcion=(
                    f'{conversacion.usuario.nombre} '
                    f'{conversacion.usuario.apellido} inició una conversación.'
                ),
                mensaje=mensaje_inicial,
            )
    

        return Response(
            ConversacionSerializer(
                conversacion,
                context={'request': request},
            ).data,
            status=status.HTTP_201_CREATED,
        )


class ConversacionDetailView(
    ConversacionQuerysetMixin,
    APIView,
):
    def get(self, request, conversacion_id):
        conversacion = self.get_conversacion(
            request,
            conversacion_id,
        )

        # El primer administrador que abre la conversación
        # queda asignado automáticamente como responsable.
        if (
            request.user.rol == RolChoices.ADMINISTRADOR
            and conversacion.responsable_admin is None
        ):
            conversacion.responsable_admin = request.user
            conversacion.save(update_fields=['responsable_admin'])

        serializer = ConversacionSerializer(
            conversacion,
            context={'request': request},
        )

        return Response(serializer.data)


class MensajeListCreateView(
    ConversacionQuerysetMixin,
    APIView,
):
    def get(self, request, conversacion_id):
        conversacion = self.get_conversacion(
            request,
            conversacion_id,
        )

        mensajes = conversacion.mensajes.select_related(
            'remitente',
        ).order_by('fecha_envio')

        serializer = MensajeSerializer(
            mensajes,
            many=True,
            context={'request': request},
        )

        return Response(serializer.data)

    @transaction.atomic
    def post(self, request, conversacion_id):
        conversacion = self.get_conversacion(
            request,
            conversacion_id,
        )

        if conversacion.estado == EstadoConversacion.FINALIZADA:
            return Response(
                {
                    'detail': (
                        'Esta conversación está finalizada '
                        'y no admite nuevos mensajes.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = EnviarMensajeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        mensaje = Mensaje.objects.create(
            conversacion=conversacion,
            remitente=request.user,
            contenido=serializer.validated_data['contenido'],
        )

        # Si responde un administrador y todavía no hay
        # responsable asignado, se lo asigna automáticamente.
        if (
            request.user.rol == RolChoices.ADMINISTRADOR
            and conversacion.responsable_admin is None
        ):
            conversacion.responsable_admin = request.user

        conversacion.save()
        
        if request.user.rol == RolChoices.ADMINISTRADOR:

            Notificacion.objects.create(
                destinatario=conversacion.usuario,
                conversacion=conversacion,
                mensaje=mensaje,
                tipo=TipoNotificacion.NUEVO_MENSAJE,
                titulo='Nuevo mensaje',
                descripcion='Recibiste una respuesta del equipo de SangreYa.',
            )

        else:

            if conversacion.responsable_admin:

                Notificacion.objects.create(
                    destinatario=conversacion.responsable_admin,
                    conversacion=conversacion,
                    mensaje=mensaje,
                    tipo=TipoNotificacion.NUEVO_MENSAJE,
                    titulo='Nuevo mensaje',
                    descripcion=(
                        f'{conversacion.usuario.nombre} '
                        f'{conversacion.usuario.apellido} te envió un mensaje.'
                    ),
                )

            else:

                notificar_administradores(
                    conversacion=conversacion,
                    tipo=TipoNotificacion.NUEVO_MENSAJE,
                    titulo='Nuevo mensaje',
                    descripcion=(
                        f'{conversacion.usuario.nombre} '
                        f'{conversacion.usuario.apellido} envió un mensaje.'
                    ),
                    mensaje=mensaje,
                )

        return Response(
            MensajeSerializer(
                mensaje,
                context={'request': request},
            ).data,
            status=status.HTTP_201_CREATED,)
        
    def get_throttles(self):
                if self.request.method == 'POST':
                    return [MensajeriaThrottle()]

                return []



class FinalizarConversacionView(ConversacionQuerysetMixin, APIView):
    def post(self, request, conversacion_id):
        if request.user.rol != RolChoices.ADMINISTRADOR:
            return Response(
                {'detail': 'Solo un administrador puede finalizar conversaciones.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        conversacion = self.get_conversacion(request, conversacion_id)

        if conversacion.estado == EstadoConversacion.FINALIZADA:
            return Response(
                {'detail': 'La conversación ya está finalizada.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        conversacion.estado = EstadoConversacion.FINALIZADA
        conversacion.solicitud_reapertura = False
        conversacion.save()

        return Response({
            'detail': 'Conversación finalizada correctamente.',
            'estado': conversacion.estado,
        })


class SolicitarReaperturaView(ConversacionQuerysetMixin, APIView):
    def post(self, request, conversacion_id):
        if request.user.rol != RolChoices.USUARIO_ESTANDAR:
            return Response(
                {'detail': 'Solo un usuario puede solicitar la reapertura.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        conversacion = self.get_conversacion(request, conversacion_id)

        if conversacion.estado != EstadoConversacion.FINALIZADA:
            return Response(
                {'detail': 'Solo se pueden reabrir conversaciones finalizadas.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if conversacion.solicitud_reapertura:
            return Response(
                {'detail': 'Ya existe una solicitud de reapertura pendiente.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        conversacion.solicitud_reapertura = True
        conversacion.save(update_fields=['solicitud_reapertura'])


        notificar_administradores(
            conversacion=conversacion,
            tipo=TipoNotificacion.SOLICITUD_REAPERTURA,
            titulo='Solicitud de reapertura',
            descripcion=(
                f'{conversacion.usuario.nombre} '
                f'{conversacion.usuario.apellido} solicita reabrir '
                f'la conversación "{conversacion.asunto}".'
            ),
)
        
        return Response({
            'detail': 'Solicitud de reapertura enviada correctamente.',
            'solicitud_reapertura': True,
        })


class ResolverReaperturaView(ConversacionQuerysetMixin, APIView):
    def post(self, request, conversacion_id):
        if request.user.rol != RolChoices.ADMINISTRADOR:
            return Response(
                {'detail': 'Solo un administrador puede resolver solicitudes.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        conversacion = self.get_conversacion(request, conversacion_id)

        if not conversacion.solicitud_reapertura:
            return Response(
                {'detail': 'No hay ninguna solicitud de reapertura pendiente.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        aprobar = request.data.get('aprobar')

        if not isinstance(aprobar, bool):
            return Response(
                {'detail': 'Debés indicar aprobar como true o false.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if aprobar:
            conversacion.estado = EstadoConversacion.ABIERTA

        conversacion.solicitud_reapertura = False
        conversacion.save()

        return Response({
            'detail': (
                'Solicitud aprobada. La conversación fue reabierta.'
                if aprobar
                else 'Solicitud rechazada. La conversación continúa finalizada.'
            ),
            'estado': conversacion.estado,
            'solicitud_reapertura': False,
        })



class ReasignarConversacionView(ConversacionQuerysetMixin, APIView):
    def post(self, request, conversacion_id):
        if request.user.rol != RolChoices.ADMINISTRADOR:
            return Response(
                {'detail': 'Solo un administrador puede reasignar conversaciones.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        conversacion = self.get_conversacion(
            request,
            conversacion_id,
        )

        serializer = ReasignarResponsableSerializer(
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)

        conversacion.responsable_admin = (
            serializer.validated_data['administrador_id']
        )
        conversacion.save(update_fields=['responsable_admin'])

        return Response({
            'detail': 'Conversación reasignada correctamente.',
            'responsable_admin': conversacion.responsable_admin_id,
            'responsable_admin_nombre': (
                f'{conversacion.responsable_admin.nombre} '
                f'{conversacion.responsable_admin.apellido}'
            ),
        })


class MarcarMensajesLeidosView(ConversacionQuerysetMixin, APIView):

    def post(self, request, conversacion_id):
        conversacion = self.get_conversacion(
            request,
            conversacion_id,
        )

        ahora = timezone.now()

        if request.user.rol == RolChoices.USUARIO_ESTANDAR:

            mensajes = conversacion.mensajes.filter(
                remitente__rol=RolChoices.ADMINISTRADOR,
                leido_por_usuario_en__isnull=True,
            )

            cantidad = mensajes.update(
                leido_por_usuario_en=ahora,
            )

        elif request.user.rol == RolChoices.ADMINISTRADOR:

            mensajes = conversacion.mensajes.filter(
                remitente__rol=RolChoices.USUARIO_ESTANDAR,
                leido_por_admin_en__isnull=True,
            )

            cantidad = mensajes.update(
                leido_por_admin_en=ahora,
            )

        else:
            return Response(
                {'detail': 'No tenés permiso para realizar esta acción.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        return Response({
            'detail': 'Mensajes marcados como leídos.',
            'mensajes_actualizados': cantidad,
        })
        
        
        
class ResumenMensajeriaView(ConversacionQuerysetMixin, APIView):

        def get(self, request):
            conversaciones = self.get_queryset(request)

            if request.user.rol == RolChoices.USUARIO_ESTANDAR:
                mensajes_no_leidos = Mensaje.objects.filter(
                    conversacion__in=conversaciones,
                    remitente__rol=RolChoices.ADMINISTRADOR,
                    leido_por_usuario_en__isnull=True,
                )

            elif request.user.rol == RolChoices.ADMINISTRADOR:
                mensajes_no_leidos = Mensaje.objects.filter(
                    conversacion__in=conversaciones,
                    remitente__rol=RolChoices.USUARIO_ESTANDAR,
                    leido_por_admin_en__isnull=True,
                )

            else:
                return Response(
                    {'detail': 'No tenés permiso para consultar este resumen.'},
                    status=status.HTTP_403_FORBIDDEN,
                )

            return Response({
                'mensajes_no_leidos': mensajes_no_leidos.count(),
                'conversaciones_no_leidas': (
                    mensajes_no_leidos
                    .values('conversacion_id')
                    .distinct()
                    .count()
                ),
            })
            
            
class NotificacionListView(APIView):

    def get(self, request):
        notificaciones = Notificacion.objects.filter(
            destinatario=request.user
        ).order_by('-creada_en')

        serializer = NotificacionSerializer(
            notificaciones,
            many=True,
        )

        return Response({
            'total': notificaciones.count(),
            'no_leidas': notificaciones.filter(leida=False).count(),
            'notificaciones': serializer.data,
        })


class MarcarNotificacionLeidaView(APIView):

    def post(self, request, notificacion_id):
        notificacion = get_object_or_404(
            Notificacion,
            pk=notificacion_id,
            destinatario=request.user,
        )

        if not notificacion.leida:
            notificacion.leida = True
            notificacion.save(update_fields=['leida'])

        return Response({
            'detail': 'Notificación marcada como leída.',
            'leida': True,
        })
        
class SubirAdjuntosView(ConversacionQuerysetMixin, APIView):

    @transaction.atomic
    def post(self, request, mensaje_id):

        # Solo los administradores pueden adjuntar archivos.
        if request.user.rol != RolChoices.ADMINISTRADOR:
            return Response(
                {
                    'detail': 'Solo los administradores pueden adjuntar archivos.'
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        mensaje = get_object_or_404(
            Mensaje.objects.select_related(
                'conversacion',
                'remitente',
            ),
            pk=mensaje_id,
        )

        conversacion = self.get_conversacion(
            request,
            mensaje.conversacion_id,
        )

        if conversacion.estado == EstadoConversacion.FINALIZADA:
            return Response(
                {
                    'detail': 'No se pueden adjuntar archivos a una conversación finalizada.'
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if mensaje.remitente.rol != RolChoices.ADMINISTRADOR:
            return Response(
                {
                    'detail': 'Solo se pueden adjuntar archivos a mensajes enviados por administradores.'
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = SubirAdjuntosSerializer(
            data=request.data,
        )

        serializer.is_valid(raise_exception=True)

        archivos = serializer.validated_data['archivos']

        cantidad_existente = mensaje.adjuntos.count()

        if cantidad_existente + len(archivos) > 3:
            return Response(
                {
                    'detail': 'Un mensaje no puede tener más de 3 archivos adjuntos.'
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        adjuntos_creados = []

        for archivo in archivos:
            adjunto = Adjunto.objects.create(
                mensaje=mensaje,
                archivo=archivo,
                nombre_original=archivo.name,
                tipo_mime=archivo.tipo_mime_validado,
                tamano=archivo.size,
                subido_por=request.user,
            )

            adjuntos_creados.append(adjunto)

        return Response(
            {
                'detail': 'Archivos adjuntados correctamente.',
                'adjuntos': AdjuntoSerializer(
                    adjuntos_creados,
                    many=True,
                ).data,
            },
            status=status.HTTP_201_CREATED,
        )


class DescargarAdjuntoView(ConversacionQuerysetMixin, APIView):

    def get(self, request, adjunto_id):

        adjunto = get_object_or_404(
            Adjunto.objects.select_related(
                'mensaje__conversacion',
            ),
            pk=adjunto_id,
        )

        # Verifica que el usuario tenga acceso a la conversación.
        self.get_conversacion(
            request,
            adjunto.mensaje.conversacion_id,
        )

        respuesta = FileResponse(
            adjunto.archivo.open('rb'),
            as_attachment=True,
            filename=adjunto.nombre_original,
            content_type=adjunto.tipo_mime,
        )

        return respuesta
    
    
class MarcarNotificacionNoLeidaView(APIView):

    def post(self, request, notificacion_id):
        notificacion = get_object_or_404(
            Notificacion,
            pk=notificacion_id,
            destinatario=request.user,
        )

        if not notificacion.leida:
            return Response({
                'detail': 'La notificación ya estaba marcada como no leída.',
                'leida': False,
            })

        notificacion.leida = False
        notificacion.save(update_fields=['leida'])

        return Response({
            'detail': 'Notificación marcada como no leída.',
            'leida': False,
        })
        
        
        


class CrearRecordatorioView(ConversacionQuerysetMixin, APIView):

    @transaction.atomic
    def post(self, request, conversacion_id):

        # Solo los administradores pueden enviar recordatorios.
        if request.user.rol != RolChoices.ADMINISTRADOR:
            return Response(
                {'detail': 'Solo los administradores pueden enviar recordatorios.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        conversacion = self.get_conversacion(
            request,
            conversacion_id,
        )

        if conversacion.estado == EstadoConversacion.FINALIZADA:
            return Response(
                {'detail': 'No se pueden enviar recordatorios en una conversación finalizada.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = CrearRecordatorioSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        datos = serializer.validated_data

        # Crear el mensaje que recibirá el usuario.
        mensaje = Mensaje.objects.create(
            conversacion=conversacion,
            remitente=request.user,
            contenido=datos['contenido'],
        )

        # Crear el registro del recordatorio.
        recordatorio = Recordatorio.objects.create(
            mensaje=mensaje,
            tipo=datos['tipo'],
            campania=datos.get('campania'),
            fecha_hora=datos.get('fecha_hora'),
            ubicacion=datos.get('ubicacion', ''),
            detalles=datos.get('detalles', ''),
        )

        # Asignar responsable si todavía no existe.
        if conversacion.responsable_admin is None:
            conversacion.responsable_admin = request.user

        conversacion.save()

        # Notificar al usuario destinatario.
        Notificacion.objects.create(
            destinatario=conversacion.usuario,
            conversacion=conversacion,
            mensaje=mensaje,
            tipo=TipoNotificacion.NUEVO_MENSAJE,
            titulo='Nuevo recordatorio',
            descripcion='Recibiste un nuevo recordatorio del equipo de SangreYa.',
        )

        return Response(
            {
                'detail': 'Recordatorio enviado correctamente.',
                'mensaje': MensajeSerializer(
                    mensaje,
                    context={'request': request},
                ).data,
                'recordatorio': RecordatorioSerializer(recordatorio).data,
            },
            status=status.HTTP_201_CREATED,
        )
        
        
class EnvioMasivoView(APIView):

    @transaction.atomic
    def post(self, request):

        # Solo los administradores pueden realizar envíos masivos.
        if request.user.rol != RolChoices.ADMINISTRADOR:
            return Response(
                {
                    'detail': 'Solo los administradores pueden realizar envíos masivos.'
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = EnvioMasivoSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        datos = serializer.validated_data
        destinatarios = datos['destinatarios']

        # Registrar el envío masivo.
        envio = EnvioMasivo.objects.create(
            administrador=request.user,
            asunto=datos['asunto'],
            categoria=datos['categoria'],
            contenido=datos['contenido'],
            cantidad_destinatarios=len(destinatarios),
        )

        registros_destinatarios = []
        notificaciones = []

        # Crear una conversación privada para cada destinatario.
        for usuario in destinatarios:

            conversacion = Conversacion.objects.create(
                usuario=usuario,
                asunto=datos['asunto'],
                categoria=datos['categoria'],
                creada_por=request.user,
                responsable_admin=request.user,
            )

            mensaje = Mensaje.objects.create(
                conversacion=conversacion,
                remitente=request.user,
                contenido=datos['contenido'],
            )

            registros_destinatarios.append(
                EnvioMasivoDestinatario(
                    envio=envio,
                    usuario=usuario,
                    conversacion=conversacion,
                )
            )

            notificaciones.append(
                Notificacion(
                    destinatario=usuario,
                    conversacion=conversacion,
                    mensaje=mensaje,
                    tipo=TipoNotificacion.NUEVA_CONVERSACION,
                    titulo='Nuevo mensaje de SangreYa',
                    descripcion=(
                        'Recibiste una comunicación del equipo de SangreYa.'
                    ),
                )
            )

        # Guardar los registros de destinatarios y notificaciones.
        EnvioMasivoDestinatario.objects.bulk_create(
            registros_destinatarios
        )

        Notificacion.objects.bulk_create(notificaciones)

        return Response(
            {
                'detail': 'Envío masivo realizado correctamente.',
                'envio_id': envio.id,
                'cantidad_destinatarios': envio.cantidad_destinatarios,
                'conversaciones_creadas': len(registros_destinatarios),
            },
            status=status.HTTP_201_CREATED,
        )
        
        
class HistorialEnviosMasivosView(APIView):

    def get(self, request):

        if request.user.rol != RolChoices.ADMINISTRADOR:
            return Response(
                {
                    'detail': 'Solo los administradores pueden consultar el historial.'
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        envios = EnvioMasivo.objects.select_related(
            'administrador',
        ).prefetch_related(
            'destinatarios__usuario',
        ).order_by('-creado_en')

        serializer = HistorialEnvioMasivoSerializer(
            envios,
            many=True,
        )

        return Response({
            'total_envios': envios.count(),
            'envios': serializer.data,
        })