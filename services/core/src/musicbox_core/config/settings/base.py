from __future__ import annotations

from django.core.exceptions import ImproperlyConfigured

from musicbox_common.logging import configure
from musicbox_core.config.env import CoreEnv

ENV = CoreEnv()  # type: ignore[call-arg]  # fails fast, naming the missing variable

configure("core", ENV.log_level)

SECRET_KEY = ENV.secret_key.get_secret_value()
DEBUG = ENV.env == "dev"
ALLOWED_HOSTS = [h.strip() for h in ENV.allowed_hosts.split(",") if h.strip()] + ["127.0.0.1"]
ROOT_URLCONF = "musicbox_core.config.urls"
WSGI_APPLICATION = "musicbox_core.config.wsgi.application"

INSTALLED_APPS = [
    "django.contrib.contenttypes",
    "rest_framework",
    "drf_spectacular",
    "musicbox_core.apps.platform",
    "musicbox_core.apps.users",
    "musicbox_core.apps.catalog",
    "musicbox_core.apps.ratings",
    "musicbox_core.apps.reviews",
    "musicbox_core.apps.diary",
    "musicbox_core.apps.posts",
    "musicbox_core.apps.social",
    "musicbox_core.apps.interactions",
    "musicbox_core.apps.feed",
    "musicbox_core.apps.moderation",
    "musicbox_core.apps.profiles",
    "musicbox_core.apps.demo",
]

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "APP_DIRS": True,
    }
]

MIDDLEWARE = [
    "musicbox_common.adapters.django.RequestContextMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.common.CommonMiddleware",
]

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.mysql",
        "HOST": ENV.db_host,
        "PORT": ENV.db_port,
        "NAME": ENV.db_name,
        "USER": ENV.db_user,
        "PASSWORD": ENV.db_password.get_secret_value(),
        "CONN_MAX_AGE": 60,
        "CONN_HEALTH_CHECKS": True,
        "OPTIONS": {
            "charset": "utf8mb4",
            "binary_prefix": True,
            "init_command": "SET sql_mode='STRICT_TRANS_TABLES', time_zone='+00:00'",
            "isolation_level": "read committed",
        },
        "TEST": {
            "NAME": f"test_{ENV.db_name}",
            "CHARSET": "utf8mb4",
            "COLLATION": "utf8mb4_0900_ai_ci",
        },
    }
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

USE_TZ = True
TIME_ZONE = "UTC"
LANGUAGE_CODE = "en"
USE_I18N = False

APPEND_SLASH = False

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "musicbox_core.apps.platform.authentication.JwtAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.AllowAny"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": ["rest_framework.parsers.JSONParser"],
    "EXCEPTION_HANDLER": "musicbox_common.adapters.django.problem_exception_handler",
    "DEFAULT_SCHEMA_CLASS": "musicbox_core.apps.platform.schema.MusicboxAutoSchema",
    "UNAUTHENTICATED_USER": None,
}

SPECTACULAR_SETTINGS = {
    "TITLE": "Musicbox Core API",
    "DESCRIPTION": "Public profiles, follows and (later) the music catalog, content and feed.",
    "VERSION": "0.2.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "SCHEMA_PATH_PREFIX": "/api/v1",
    "COMPONENT_SPLIT_REQUEST": True,
}

ERASURE_SWEEP_SECONDS = 15.0

CELERY_BROKER_URL = ENV.celery_broker_url
CELERY_TASK_DEFAULT_QUEUE = "core"
CELERY_TASK_IGNORE_RESULT = True
CELERY_TASK_ACKS_LATE = True
CELERY_WORKER_PREFETCH_MULTIPLIER = 1
CELERY_BROKER_CONNECTION_RETRY_ON_STARTUP = True
CELERY_TIMEZONE = "UTC"
CELERY_BEAT_SCHEDULER = "celery.beat:Scheduler"
CELERY_BEAT_SCHEDULE = {
    "publish-outbox": {
        "task": "platform.publish_outbox",
        "schedule": ENV.outbox_sweep_seconds,
        "options": {"expires": ENV.outbox_sweep_seconds},
    },
    "sweep-erasures": {
        "task": "users.sweep_erasures",
        "schedule": ERASURE_SWEEP_SECONDS,
        "options": {"expires": ERASURE_SWEEP_SECONDS},
    },
}

MUSICBOX_JWKS_URL = ENV.jwks_url
MUSICBOX_JWT_ISSUER = ENV.jwt_issuer
MUSICBOX_JWT_AUDIENCE = ENV.jwt_audience
MUSICBOX_REDIS_AUTH_URL = ENV.redis_auth_url
MUSICBOX_AMQP_URL = ENV.amqp_url.get_secret_value()
MUSICBOX_CONSUMER_HEARTBEAT_FILE = ENV.consumer_heartbeat_file
MUSICBOX_CATALOG_MODE = ENV.catalog_mode
MUSICBOX_REDIS_CACHE_URL = ENV.redis_cache_url
MUSICBOX_MB_USER_AGENT_CONTACT = ENV.mb_user_agent_contact
MUSICBOX_MB_TTL_DAYS = ENV.mb_ttl_days

if MUSICBOX_CATALOG_MODE == "live" and not MUSICBOX_MB_USER_AGENT_CONTACT.strip():
    raise ImproperlyConfigured(
        "CORE_MB_USER_AGENT_CONTACT is required when CORE_CATALOG_MODE=live (NFR-061)."
    )

LOGGING_CONFIG = None

SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "same-origin"
USE_X_FORWARDED_HOST = False
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
