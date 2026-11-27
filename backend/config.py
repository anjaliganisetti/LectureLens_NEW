import os
from datetime import timedelta
from dotenv import load_dotenv

BASE_DIR = os.path.abspath(os.path.dirname(__file__))
load_dotenv(os.path.join(BASE_DIR, '.env'))


class Config:
    SECRET_KEY = os.environ.get('FLASK_SECRET_KEY', 'dev-secret-key-change-in-prod')
    JWT_SECRET_KEY = os.environ.get('JWT_SECRET_KEY', 'dev-jwt-secret-change-in-prod')
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(days=7)

    SQLALCHEMY_DATABASE_URI = os.environ.get(
        'SQLALCHEMY_DATABASE_URI',
        f"sqlite:///{os.path.join(BASE_DIR, 'lecturelens.db')}"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    UPLOAD_FOLDER = os.path.join(
        BASE_DIR,
        os.environ.get('UPLOAD_FOLDER', 'uploads')
    )
    MAX_CONTENT_LENGTH = 500 * 1024 * 1024  # 500 MB max upload size

    ALLOWED_AUDIO_EXTENSIONS = {'mp3', 'wav', 'm4a', 'ogg', 'flac', 'aac', 'webm'}
    ALLOWED_VIDEO_EXTENSIONS = {'mp4', 'mov', 'mkv', 'avi', 'webm'}
    ALLOWED_EXTENSIONS = ALLOWED_AUDIO_EXTENSIONS | ALLOWED_VIDEO_EXTENSIONS

    CORS_ORIGINS = [
        origin.strip()
        for origin in os.environ.get(
            'CORS_ORIGINS',
            'http://localhost:3000,http://127.0.0.1:3000'
        ).split(',')
        if origin.strip()
    ]

    GEMINI_API_KEY = os.environ.get('GEMINI_API_KEY', '').strip()
    GEMINI_TEXT_MODEL = os.environ.get('GEMINI_TEXT_MODEL', 'gemini-4-hydrogen')
    GEMINI_TRANSCRIBE_MODEL = os.environ.get('GEMINI_TRANSCRIBE_MODEL', 'gemini-3.5-transcribe')
    TRANSCRIPTION_PROVIDER = os.environ.get('TRANSCRIPTION_PROVIDER', 'gemini').lower()
