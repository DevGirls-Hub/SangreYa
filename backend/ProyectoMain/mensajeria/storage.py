from django.conf import settings
from django.core.files.storage import FileSystemStorage


class AlmacenamientoPrivado(FileSystemStorage):
    def __init__(self, *args, **kwargs):
        kwargs['location'] = settings.PRIVATE_MEDIA_ROOT
        kwargs['base_url'] = None
        super().__init__(*args, **kwargs)

    def url(self, name):
        raise ValueError(
            'Los archivos privados no tienen URL pública.'
        )
