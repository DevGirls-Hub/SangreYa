from rest_framework.throttling import SimpleRateThrottle


class MensajeriaThrottle(SimpleRateThrottle):
    scope = 'mensajeria'

    def get_rate(self):
        return '5/300s'

    def parse_rate(self, rate):
        cantidad, periodo = rate.split('/')

        return int(cantidad), 300

    def get_cache_key(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return None

        return self.cache_format % {
            'scope': self.scope,
            'ident': request.user.pk,
        }