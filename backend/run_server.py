import base64
import email.parser
import email.policy
import hashlib
import hmac
import json
import os
import re
import shutil
import signal
import sqlite3
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE_DIR = os.path.abspath(os.path.dirname(__file__))


def load_env_file():
    env_path = os.path.join(BASE_DIR, '.env')
    if not os.path.exists(env_path):
        return
    with open(env_path, 'r', encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith('#') or '=' not in line:
                continue
            key, val = line.split('=', 1)
            key = key.strip()
            val = val.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = val


load_env_file()

# If Flask is installed (e.g. VS Code virtual environment), delegate to Flask app.py
try:
    import flask  # noqa: F401
    from app import app as flask_app

    if __name__ == '__main__':
        port = int(os.environ.get('FLASK_PORT', 5000))
        flask_app.run(
            host='0.0.0.0',
            port=port,
            debug=os.environ.get('FLASK_ENV') == 'development',
        )
        sys.exit(0)
except ImportError:
    pass


# Zero-dependency Python 3.11 stdlib runtime for environments without pip/Flask
DB_PATH = os.path.join(BASE_DIR, 'lecturelens.db')
UPLOAD_DIR = os.path.join(BASE_DIR, os.environ.get('UPLOAD_FOLDER', 'uploads'))
os.makedirs(UPLOAD_DIR, exist_ok=True)

JWT_SECRET = os.environ.get('JWT_SECRET_KEY', 'dev-jwt-secret-change-in-prod')
GEMINI_API_KEY = os.environ.get('GEMINI_API_KEY', '').strip()
GEMINI_TEXT_MODEL = os.environ.get('GEMINI_TEXT_MODEL', 'gemini-4-hydrogen')
GEMINI_TRANSCRIBE_MODEL = os.environ.get('GEMINI_TRANSCRIBE_MODEL', 'gemini-3.5-transcribe')

ALLOWED_EXTENSIONS = {'mp3', 'wav', 'm4a', 'ogg', 'flac', 'aac', 'webm', 'mp4', 'mov', 'mkv', 'avi'}
VIDEO_EXTENSIONS = {'mp4', 'mov', 'mkv', 'avi', 'webm'}
MIME_TYPES = {
    'mp3': 'audio/mpeg',
    'wav': 'audio/wav',
    'm4a': 'audio/mp4',
    'ogg': 'audio/ogg',
    'flac': 'audio/flac',
    'aac': 'audio/aac',
    'webm': 'audio/webm',
}


def utc_iso():
    return datetime.now(timezone.utc).isoformat()


def get_db():
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute('PRAGMA foreign_keys = ON')
    return conn


def init_db():
    conn = get_db()
    with conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                preferred_language TEXT NOT NULL DEFAULT 'English',
                email_notifications INTEGER NOT NULL DEFAULT 1,
                quiz_reminders INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS lectures (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                title TEXT NOT NULL,
                subject TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                file_name TEXT NOT NULL,
                file_path TEXT NOT NULL,
                file_size INTEGER NOT NULL DEFAULT 0,
                file_format TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'uploaded',
                processing_stage INTEGER NOT NULL DEFAULT 1,
                error_message TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS transcripts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                lecture_id INTEGER NOT NULL UNIQUE REFERENCES lectures(id) ON DELETE CASCADE,
                full_text TEXT NOT NULL,
                segments_json TEXT NOT NULL DEFAULT '[]',
                language TEXT NOT NULL DEFAULT 'English',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS notes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                lecture_id INTEGER NOT NULL UNIQUE REFERENCES lectures(id) ON DELETE CASCADE,
                short_summary TEXT NOT NULL,
                introduction TEXT NOT NULL DEFAULT '',
                main_topics_json TEXT NOT NULL DEFAULT '[]',
                detailed_explanation TEXT NOT NULL DEFAULT '',
                important_definitions_json TEXT NOT NULL DEFAULT '[]',
                key_points_json TEXT NOT NULL DEFAULT '[]',
                examples_json TEXT NOT NULL DEFAULT '[]',
                conclusion TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS quizzes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                lecture_id INTEGER NOT NULL REFERENCES lectures(id) ON DELETE CASCADE,
                title TEXT NOT NULL,
                difficulty TEXT NOT NULL DEFAULT 'Medium',
                question_type TEXT NOT NULL DEFAULT 'MCQ',
                questions_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS quiz_results (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                quiz_id INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
                lecture_id INTEGER NOT NULL REFERENCES lectures(id) ON DELETE CASCADE,
                score INTEGER NOT NULL,
                total_questions INTEGER NOT NULL,
                percentage REAL NOT NULL,
                answers_json TEXT NOT NULL DEFAULT '[]',
                completed_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS chat_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                lecture_id INTEGER NOT NULL REFERENCES lectures(id) ON DELETE CASCADE,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                question TEXT NOT NULL,
                answer TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            """
        )
    conn.close()


def hash_password(password: str) -> str:
    salt = os.urandom(16).hex()
    digest = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt.encode('utf-8'), 200000).hex()
    return f'pbkdf2:sha256${salt}${digest}'


def verify_password(password: str, stored: str) -> bool:
    try:
        scheme, salt, digest = stored.split('$', 2)
        if scheme != 'pbkdf2:sha256':
            return False
        calc = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt.encode('utf-8'), 200000).hex()
        return hmac.compare_digest(calc, digest)
    except Exception:
        return False


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b'=').decode('ascii')


def _b64url_decode(data: str) -> bytes:
    padding = '=' * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def create_jwt(user_id: int) -> str:
    header = _b64url_encode(json.dumps({'alg': 'HS256', 'typ': 'JWT'}).encode('utf-8'))
    exp = int((datetime.now(timezone.utc) + timedelta(days=7)).timestamp())
    payload = _b64url_encode(json.dumps({'sub': str(user_id), 'exp': exp}).encode('utf-8'))
    signing_input = f'{header}.{payload}'.encode('ascii')
    sig = hmac.new(JWT_SECRET.encode('utf-8'), signing_input, hashlib.sha256).digest()
    return f'{header}.{payload}.{_b64url_encode(sig)}'


def decode_jwt(token: str):
    try:
        parts = token.split('.')
        if len(parts) != 3:
            return None
        signing_input = f'{parts[0]}.{parts[1]}'.encode('ascii')
        expected = _b64url_encode(
            hmac.new(JWT_SECRET.encode('utf-8'), signing_input, hashlib.sha256).digest()
        )
        if not hmac.compare_digest(expected, parts[2]):
            return None
        payload = json.loads(_b64url_decode(parts[1]).decode('utf-8'))
        if int(payload.get('exp', 0)) < int(time.time()):
            return None
        return int(payload['sub'])
    except Exception:
        return None


def safe_filename(name: str) -> str:
    base = os.path.basename(name or 'upload.bin')
    cleaned = re.sub(r'[^A-Za-z0-9._-]', '_', base)
    return cleaned or 'upload.bin'


def user_to_dict(row):
    return {
        'id': row['id'],
        'full_name': row['full_name'],
        'email': row['email'],
        'preferred_language': row['preferred_language'],
        'email_notifications': bool(row['email_notifications']),
        'quiz_reminders': bool(row['quiz_reminders']),
        'created_at': row['created_at'],
    }


def note_to_dict(conn, row):
    lec = conn.execute('SELECT title, subject FROM lectures WHERE id = ?', (row['lecture_id'],)).fetchone()
    return {
        'id': row['id'],
        'lecture_id': row['lecture_id'],
        'lecture_title': lec['title'] if lec else None,
        'lecture_subject': lec['subject'] if lec else None,
        'short_summary': row['short_summary'],
        'introduction': row['introduction'],
        'main_topics': json.loads(row['main_topics_json'] or '[]'),
        'detailed_explanation': row['detailed_explanation'],
        'important_definitions': json.loads(row['important_definitions_json'] or '[]'),
        'key_points': json.loads(row['key_points_json'] or '[]'),
        'examples': json.loads(row['examples_json'] or '[]'),
        'conclusion': row['conclusion'],
        'created_at': row['created_at'],
        'updated_at': row['updated_at'],
    }


def transcript_to_dict(row):
    return {
        'id': row['id'],
        'lecture_id': row['lecture_id'],
        'full_text': row['full_text'],
        'segments': json.loads(row['segments_json'] or '[]'),
        'language': row['language'],
        'created_at': row['created_at'],
        'updated_at': row['updated_at'],
    }


def lecture_to_dict(conn, row, include_details=False):
    tr = conn.execute('SELECT * FROM transcripts WHERE lecture_id = ?', (row['id'],)).fetchone()
    nt = conn.execute('SELECT * FROM notes WHERE lecture_id = ?', (row['id'],)).fetchone()
    q_count = conn.execute('SELECT COUNT(*) AS c FROM quizzes WHERE lecture_id = ?', (row['id'],)).fetchone()['c']
    data = {
        'id': row['id'],
        'user_id': row['user_id'],
        'title': row['title'],
        'subject': row['subject'],
        'description': row['description'],
        'file_name': row['file_name'],
        'file_size': row['file_size'],
        'file_format': row['file_format'],
        'status': row['status'],
        'processing_stage': row['processing_stage'],
        'error_message': row['error_message'],
        'has_transcript': tr is not None,
        'has_notes': nt is not None,
        'quiz_count': q_count,
        'created_at': row['created_at'],
    }
    if include_details:
        data['transcript'] = transcript_to_dict(tr) if tr else None
        data['note'] = note_to_dict(conn, nt) if nt else None
    return data


def quiz_to_dict(conn, row):
    lec = conn.execute('SELECT title FROM lectures WHERE id = ?', (row['lecture_id'],)).fetchone()
    return {
        'id': row['id'],
        'lecture_id': row['lecture_id'],
        'lecture_title': lec['title'] if lec else None,
        'title': row['title'],
        'difficulty': row['difficulty'],
        'question_type': row['question_type'],
        'questions': json.loads(row['questions_json'] or '[]'),
        'created_at': row['created_at'],
    }


def quiz_result_to_dict(conn, row):
    lec = conn.execute('SELECT title FROM lectures WHERE id = ?', (row['lecture_id'],)).fetchone()
    qz = conn.execute('SELECT title FROM quizzes WHERE id = ?', (row['quiz_id'],)).fetchone()
    return {
        'id': row['id'],
        'user_id': row['user_id'],
        'quiz_id': row['quiz_id'],
        'lecture_id': row['lecture_id'],
        'lecture_title': lec['title'] if lec else None,
        'quiz_title': qz['title'] if qz else None,
        'score': row['score'],
        'total_questions': row['total_questions'],
        'percentage': round(float(row['percentage']), 1),
        'answers': json.loads(row['answers_json'] or '[]'),
        'completed_at': row['completed_at'],
    }


def _require_gemini_key():
    key = os.environ.get('GEMINI_API_KEY', '').strip() or GEMINI_API_KEY
    if not key:
        raise RuntimeError(
            'GEMINI_API_KEY is not configured. Set GEMINI_API_KEY in backend/.env or environment variables.'
        )
    return key


def gemini_generate_content(model: str, contents, system_instruction: str = None, response_schema: dict = None):
    api_key = _require_gemini_key()
    url = f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent'
    payload = {'contents': contents if isinstance(contents, list) else [{'parts': [{'text': contents}]}]}
    if system_instruction:
        payload['systemInstruction'] = {'parts': [{'text': system_instruction}]}
    if response_schema:
        payload['generationConfig'] = {
            'responseMimeType': 'application/json',
            'responseSchema': response_schema,
        }

    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode('utf-8'),
        headers={
            'Content-Type': 'application/json',
            'x-goog-api-key': api_key,
            'User-Agent': 'aistudio-build',
        },
        method='POST',
    )
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            body = json.loads(resp.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        err_text = e.read().decode('utf-8', errors='ignore')
        raise RuntimeError(f'Gemini API error ({e.code}): {err_text}') from e

    candidates = body.get('candidates') or []
    if not candidates:
        raise RuntimeError('Gemini API returned no candidates.')
    parts = candidates[0].get('content', {}).get('parts', [])
    text = ''.join(p.get('text', '') for p in parts).strip()
    if not text:
        raise RuntimeError('Gemini API returned an empty response.')
    return text


def transcribe_file_rest(file_path: str, file_format: str, preferred_language: str):
    api_key = _require_gemini_key()
    ext = (file_format or '').lower().lstrip('.')
    with tempfile.TemporaryDirectory() as work_dir:
        audio_path = file_path
        if ext in VIDEO_EXTENSIONS:
            ffmpeg_bin = shutil.which('ffmpeg')
            if not ffmpeg_bin:
                raise RuntimeError('ffmpeg is required to extract audio from video files.')
            audio_path = os.path.join(work_dir, 'audio.mp3')
            res = subprocess.run(
                [ffmpeg_bin, '-y', '-i', file_path, '-vn', '-acodec', 'libmp3lame', '-b:a', '64k', audio_path],
                capture_output=True,
                text=True,
                check=False,
            )
            if res.returncode != 0 or not os.path.exists(audio_path):
                raise RuntimeError(f'ffmpeg audio extraction failed: {res.stderr}')
            ext = 'mp3'

        mime_type = MIME_TYPES.get(ext, 'audio/mpeg')
        with open(audio_path, 'rb') as f:
            audio_bytes = f.read()

        # Upload via Gemini Files API or inlineData if <= 15 MB
        if len(audio_bytes) <= 15 * 1024 * 1024:
            b64 = base64.b64encode(audio_bytes).decode('ascii')
            contents = [
                {
                    'parts': [
                        {'inlineData': {'mimeType': mime_type, 'data': b64}},
                        {
                            'text': (
                                'Transcribe this lecture recording accurately and completely. '
                                f'Expected language (auto-detect if different): {preferred_language}. '
                                'Return strict JSON with keys: "language", "paragraphs" (string array), '
                                'and "segments" (array of {timestamp: "MM:SS", text: string}).'
                            )
                        },
                    ]
                }
            ]
        else:
            upload_req = urllib.request.Request(
                'https://generativelanguage.googleapis.com/upload/v1beta/files',
                data=audio_bytes,
                headers={
                    'x-goog-api-key': api_key,
                    'X-Goog-Upload-Protocol': 'raw',
                    'Content-Type': mime_type,
                },
                method='POST',
            )
            with urllib.request.urlopen(upload_req, timeout=180) as up_resp:
                up_json = json.loads(up_resp.read().decode('utf-8'))
            file_uri = up_json['file']['uri']
            contents = [
                {
                    'parts': [
                        {'fileData': {'mimeType': mime_type, 'fileUri': file_uri}},
                        {
                            'text': (
                                'Transcribe this lecture recording accurately and completely. '
                                f'Expected language (auto-detect if different): {preferred_language}. '
                                'Return strict JSON with keys: "language", "paragraphs" (string array), '
                                'and "segments" (array of {timestamp: "MM:SS", text: string}).'
                            )
                        },
                    ]
                }
            ]

        schema = {
            'type': 'OBJECT',
            'required': ['language', 'paragraphs', 'segments'],
            'properties': {
                'language': {'type': 'STRING'},
                'paragraphs': {'type': 'ARRAY', 'items': {'type': 'STRING'}},
                'segments': {
                    'type': 'ARRAY',
                    'items': {
                        'type': 'OBJECT',
                        'required': ['timestamp', 'text'],
                        'properties': {
                            'timestamp': {'type': 'STRING'},
                            'text': {'type': 'STRING'},
                        },
                    },
                },
            },
        }
        parsed = json.loads(gemini_generate_content(GEMINI_TRANSCRIBE_MODEL, contents, response_schema=schema))
        paragraphs = [str(p).strip() for p in parsed.get('paragraphs', []) if str(p).strip()]
        segments = parsed.get('segments', [])
        full_text = '\n\n'.join(paragraphs) or '\n\n'.join(s.get('text', '') for s in segments)
        if not full_text.strip():
            raise RuntimeError('No speech could be transcribed from this recording.')
        return {
            'full_text': full_text.strip(),
            'segments': segments,
            'language': parsed.get('language') or preferred_language or 'English',
        }


def generate_notes_rest(transcript_text: str, lecture_title: str, subject: str):
    schema = {
        'type': 'OBJECT',
        'required': [
            'short_summary',
            'introduction',
            'main_topics',
            'detailed_explanation',
            'important_definitions',
            'key_points',
            'examples',
            'conclusion',
        ],
        'properties': {
            'short_summary': {'type': 'STRING'},
            'introduction': {'type': 'STRING'},
            'main_topics': {
                'type': 'ARRAY',
                'items': {
                    'type': 'OBJECT',
                    'required': ['title', 'subheadings', 'content'],
                    'properties': {
                        'title': {'type': 'STRING'},
                        'subheadings': {'type': 'ARRAY', 'items': {'type': 'STRING'}},
                        'content': {'type': 'STRING'},
                    },
                },
            },
            'detailed_explanation': {'type': 'STRING'},
            'important_definitions': {
                'type': 'ARRAY',
                'items': {
                    'type': 'OBJECT',
                    'required': ['term', 'definition'],
                    'properties': {
                        'term': {'type': 'STRING'},
                        'definition': {'type': 'STRING'},
                    },
                },
            },
            'key_points': {'type': 'ARRAY', 'items': {'type': 'STRING'}},
            'examples': {'type': 'ARRAY', 'items': {'type': 'STRING'}},
            'conclusion': {'type': 'STRING'},
        },
    }
    raw = gemini_generate_content(
        GEMINI_TEXT_MODEL,
        (
            f'Lecture Title: {lecture_title}\nSubject: {subject}\n\n'
            f'Transcript:\n{transcript_text}\n\n'
            'Generate structured, well-organized study notes strictly grounded in this transcript.'
        ),
        system_instruction='You are an expert university note-taker. Never invent facts outside the transcript.',
        response_schema=schema,
    )
    return json.loads(raw)


def generate_quiz_rest(transcript_text: str, question_type: str, num_questions: int, difficulty: str):
    schema = {
        'type': 'OBJECT',
        'required': ['questions'],
        'properties': {
            'questions': {
                'type': 'ARRAY',
                'items': {
                    'type': 'OBJECT',
                    'required': ['id', 'type', 'question', 'options', 'correct_answer', 'explanation'],
                    'properties': {
                        'id': {'type': 'INTEGER'},
                        'type': {'type': 'STRING'},
                        'question': {'type': 'STRING'},
                        'options': {'type': 'ARRAY', 'items': {'type': 'STRING'}},
                        'correct_answer': {'type': 'STRING'},
                        'explanation': {'type': 'STRING'},
                    },
                },
            }
        },
    }
    type_instruction = {
        'MCQ': 'Create MCQs with exactly 4 options and correct_answer matching one option exactly.',
        'True/False': 'Create True/False questions with options ["True", "False"] and correct_answer "True" or "False".',
        'Short Answer': 'Create short-answer questions with options [] and a concise correct_answer.',
    }.get(question_type, 'Create MCQs.')
    raw = gemini_generate_content(
        GEMINI_TEXT_MODEL,
        (
            f'Transcript:\n{transcript_text}\n\n'
            f'Generate {num_questions} {difficulty}-difficulty {question_type} questions. {type_instruction}'
        ),
        system_instruction='Every question, answer, and explanation must come strictly from the transcript.',
        response_schema=schema,
    )
    questions = json.loads(raw).get('questions', [])
    for idx, q in enumerate(questions, start=1):
        q['id'] = idx
        q['type'] = question_type
    return questions


class APIHandler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, format, *args):
        pass

    def _send_json(self, status_code: int, payload: dict):
        body = json.dumps(payload).encode('utf-8')
        self.send_response(status_code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
        self.end_headers()
        self.wfile.write(body)

    def _read_body(self) -> bytes:
        length = int(self.headers.get('Content-Length', 0))
        return self.rfile.read(length) if length > 0 else b''

    def _read_json(self) -> dict:
        raw = self._read_body()
        if not raw:
            return {}
        try:
            return json.loads(raw.decode('utf-8'))
        except Exception:
            return {}

    def _auth_user_id(self):
        auth = self.headers.get('Authorization', '')
        if not auth.startswith('Bearer '):
            return None
        return decode_jwt(auth[7:].strip())

    def do_OPTIONS(self):
        self._send_json(200, {'ok': True})

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path.rstrip('/') or '/'
        qs = urllib.parse.parse_qs(parsed.query)
        conn = get_db()
        try:
            if path == '/api/health':
                return self._send_json(200, {
                    'status': 'ok',
                    'service': 'LectureLens AI Python Backend',
                    'gemini_configured': bool(os.environ.get('GEMINI_API_KEY') or GEMINI_API_KEY),
                })

            user_id = self._auth_user_id()
            if not user_id:
                return self._send_json(401, {'error': 'Missing or invalid authorization token.'})

            if path == '/api/auth/profile':
                user = conn.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
                if not user:
                    return self._send_json(404, {'error': 'User not found.'})
                return self._send_json(200, {'user': user_to_dict(user)})

            if path == '/api/lectures':
                search = (qs.get('search', [''])[0]).strip().lower()
                subject = (qs.get('subject', [''])[0]).strip()
                status = (qs.get('status', [''])[0]).strip().lower()
                sort = (qs.get('sort', ['newest'])[0]).strip().lower()

                sql = 'SELECT * FROM lectures WHERE user_id = ?'
                params = [user_id]
                if subject and subject.lower() != 'all':
                    sql += ' AND subject = ?'
                    params.append(subject)
                if status and status != 'all':
                    sql += ' AND status = ?'
                    params.append(status)
                sql += ' ORDER BY created_at ASC' if sort == 'oldest' else ' ORDER BY created_at DESC'

                rows = conn.execute(sql, params).fetchall()
                if search:
                    rows = [
                        r for r in rows
                        if search in r['title'].lower()
                        or search in r['subject'].lower()
                        or search in r['file_name'].lower()
                    ]
                return self._send_json(200, {'lectures': [lecture_to_dict(conn, r) for r in rows]})

            m = re.fullmatch(r'/api/lectures/(\d+)', path)
            if m:
                lec_id = int(m.group(1))
                lec = conn.execute('SELECT * FROM lectures WHERE id = ? AND user_id = ?', (lec_id, user_id)).fetchone()
                if not lec:
                    return self._send_json(404, {'error': 'Lecture not found.'})
                return self._send_json(200, {'lecture': lecture_to_dict(conn, lec, include_details=True)})

            m = re.fullmatch(r'/api/lectures/(\d+)/transcript', path)
            if m:
                lec_id = int(m.group(1))
                lec = conn.execute('SELECT * FROM lectures WHERE id = ? AND user_id = ?', (lec_id, user_id)).fetchone()
                if not lec:
                    return self._send_json(404, {'error': 'Lecture not found.'})
                tr = conn.execute('SELECT * FROM transcripts WHERE lecture_id = ?', (lec_id,)).fetchone()
                if not tr:
                    return self._send_json(404, {'error': 'Transcript not found.'})
                return self._send_json(200, {'lecture': lecture_to_dict(conn, lec), 'transcript': transcript_to_dict(tr)})

            if path == '/api/notes':
                lecs = conn.execute('SELECT id FROM lectures WHERE user_id = ? ORDER BY created_at DESC', (user_id,)).fetchall()
                notes_list = []
                for l in lecs:
                    nt = conn.execute('SELECT * FROM notes WHERE lecture_id = ?', (l['id'],)).fetchone()
                    if nt:
                        notes_list.append(note_to_dict(conn, nt))
                return self._send_json(200, {'notes': notes_list})

            m = re.fullmatch(r'/api/lectures/(\d+)/notes', path)
            if m:
                lec_id = int(m.group(1))
                lec = conn.execute('SELECT * FROM lectures WHERE id = ? AND user_id = ?', (lec_id, user_id)).fetchone()
                if not lec:
                    return self._send_json(404, {'error': 'Lecture not found.'})
                nt = conn.execute('SELECT * FROM notes WHERE lecture_id = ?', (lec_id,)).fetchone()
                if not nt:
                    return self._send_json(404, {'error': 'Notes have not been generated for this lecture yet.'})
                return self._send_json(200, {'lecture': lecture_to_dict(conn, lec), 'note': note_to_dict(conn, nt)})

            if path == '/api/quizzes':
                rows = conn.execute(
                    'SELECT q.* FROM quizzes q JOIN lectures l ON q.lecture_id = l.id WHERE l.user_id = ? ORDER BY q.created_at DESC',
                    (user_id,),
                ).fetchall()
                return self._send_json(200, {'quizzes': [quiz_to_dict(conn, r) for r in rows]})

            m = re.fullmatch(r'/api/lectures/(\d+)/quizzes', path)
            if m:
                lec_id = int(m.group(1))
                lec = conn.execute('SELECT * FROM lectures WHERE id = ? AND user_id = ?', (lec_id, user_id)).fetchone()
                if not lec:
                    return self._send_json(404, {'error': 'Lecture not found.'})
                rows = conn.execute('SELECT * FROM quizzes WHERE lecture_id = ? ORDER BY created_at DESC', (lec_id,)).fetchall()
                return self._send_json(200, {'quizzes': [quiz_to_dict(conn, r) for r in rows]})

            m = re.fullmatch(r'/api/quizzes/(\d+)', path)
            if m:
                qid = int(m.group(1))
                q = conn.execute(
                    'SELECT q.* FROM quizzes q JOIN lectures l ON q.lecture_id = l.id WHERE q.id = ? AND l.user_id = ?',
                    (qid, user_id),
                ).fetchone()
                if not q:
                    return self._send_json(404, {'error': 'Quiz not found.'})
                return self._send_json(200, {'quiz': quiz_to_dict(conn, q)})

            if path == '/api/quiz-results':
                rows = conn.execute('SELECT * FROM quiz_results WHERE user_id = ? ORDER BY completed_at DESC', (user_id,)).fetchall()
                return self._send_json(200, {'results': [quiz_result_to_dict(conn, r) for r in rows]})

            m = re.fullmatch(r'/api/lectures/(\d+)/chat-history', path)
            if m:
                lec_id = int(m.group(1))
                lec = conn.execute('SELECT * FROM lectures WHERE id = ? AND user_id = ?', (lec_id, user_id)).fetchone()
                if not lec:
                    return self._send_json(404, {'error': 'Lecture not found.'})
                msgs = conn.execute(
                    'SELECT * FROM chat_history WHERE lecture_id = ? AND user_id = ? ORDER BY created_at ASC',
                    (lec_id, user_id),
                ).fetchall()
                return self._send_json(200, {'messages': [dict(msg) for msg in msgs]})

            if path == '/api/analytics':
                lecs = conn.execute('SELECT * FROM lectures WHERE user_id = ? ORDER BY created_at DESC', (user_id,)).fetchall()
                notes_rows = conn.execute(
                    'SELECT n.* FROM notes n JOIN lectures l ON n.lecture_id = l.id WHERE l.user_id = ?',
                    (user_id,),
                ).fetchall()
                q_results = conn.execute('SELECT * FROM quiz_results WHERE user_id = ? ORDER BY completed_at DESC', (user_id,)).fetchall()
                chats = conn.execute('SELECT * FROM chat_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 10', (user_id,)).fetchall()

                total_lectures = len(lecs)
                notes_count = len(notes_rows)
                quizzes_completed = len(q_results)
                avg_score = round(sum(float(r['percentage']) for r in q_results) / quizzes_completed, 1) if quizzes_completed else 0.0

                today = datetime.now(timezone.utc).date()
                day_labels = [today - timedelta(days=offset) for offset in range(6, -1, -1)]
                activity_map = defaultdict(lambda: {'lectures': 0, 'quizzes': 0, 'notes': 0})

                for lec in lecs:
                    d = datetime.fromisoformat(lec['created_at']).date()
                    if d in day_labels:
                        activity_map[d]['lectures'] += 1
                for nt in notes_rows:
                    d = datetime.fromisoformat(nt['created_at']).date()
                    if d in day_labels:
                        activity_map[d]['notes'] += 1
                for res in q_results:
                    d = datetime.fromisoformat(res['completed_at']).date()
                    if d in day_labels:
                        activity_map[d]['quizzes'] += 1

                weekly_activity = [
                    {
                        'day': d.strftime('%a'),
                        'date': d.isoformat(),
                        'lectures': activity_map[d]['lectures'],
                        'notes': activity_map[d]['notes'],
                        'quizzes': activity_map[d]['quizzes'],
                    }
                    for d in day_labels
                ]

                quiz_perf = []
                for r in reversed(q_results[:10]):
                    rd = quiz_result_to_dict(conn, r)
                    title = rd['lecture_title'] or f"Quiz #{r['quiz_id']}"
                    quiz_perf.append({
                        'name': title[:18] + '…' if len(title) > 18 else title,
                        'score': rd['percentage'],
                        'date': datetime.fromisoformat(r['completed_at']).strftime('%b %d'),
                    })

                activities = []
                for lec in lecs[:8]:
                    activities.append({
                        'id': f"lec-{lec['id']}",
                        'type': 'lecture',
                        'title': f"Uploaded \"{lec['title']}\"",
                        'meta': lec['subject'],
                        'timestamp': lec['created_at'],
                    })
                for res in q_results[:8]:
                    rd = quiz_result_to_dict(conn, res)
                    activities.append({
                        'id': f"quiz-{res['id']}",
                        'type': 'quiz',
                        'title': f"Completed quiz ({round(float(res['percentage']))}%)",
                        'meta': rd['lecture_title'] or 'Quiz',
                        'timestamp': res['completed_at'],
                    })
                for msg in chats[:5]:
                    qtxt = msg['question']
                    activities.append({
                        'id': f"chat-{msg['id']}",
                        'type': 'chat',
                        'title': f'Asked Lecture AI: "{qtxt[:48]}..."' if len(qtxt) > 48 else f'Asked Lecture AI: "{qtxt}"',
                        'meta': 'Ask Lecture AI',
                        'timestamp': msg['created_at'],
                    })
                activities.sort(key=lambda item: item['timestamp'], reverse=True)

                return self._send_json(200, {
                    'summary': {
                        'total_lectures': total_lectures,
                        'total_notes': notes_count,
                        'quizzes_completed': quizzes_completed,
                        'average_quiz_score': avg_score,
                    },
                    'weekly_activity': weekly_activity,
                    'quiz_performance': quiz_perf,
                    'recent_activities': activities[:12],
                    'recent_lectures': [lecture_to_dict(conn, l) for l in lecs[:5]],
                    'recent_quiz_results': [quiz_result_to_dict(conn, r) for r in q_results[:10]],
                })

            return self._send_json(404, {'error': 'Endpoint not found.'})
        finally:
            conn.close()

    def do_POST(self):
        path = urllib.parse.urlparse(self.path).path.rstrip('/') or '/'
        conn = get_db()
        try:
            if path == '/api/auth/register':
                data = self._read_json()
                full_name = (data.get('full_name') or '').strip()
                email_addr = (data.get('email') or '').strip().lower()
                password = data.get('password') or ''
                confirm = data.get('confirm_password')

                if not full_name or not email_addr or not password:
                    return self._send_json(400, {'error': 'Full name, email, and password are required.'})
                if len(password) < 6:
                    return self._send_json(400, {'error': 'Password must be at least 6 characters long.'})
                if confirm is not None and password != confirm:
                    return self._send_json(400, {'error': 'Passwords do not match.'})
                if conn.execute('SELECT id FROM users WHERE email = ?', (email_addr,)).fetchone():
                    return self._send_json(409, {'error': 'An account with this email already exists.'})

                now = utc_iso()
                with conn:
                    cur = conn.execute(
                        'INSERT INTO users (full_name, email, password_hash, created_at) VALUES (?, ?, ?, ?)',
                        (full_name, email_addr, hash_password(password), now),
                    )
                    user = conn.execute('SELECT * FROM users WHERE id = ?', (cur.lastrowid,)).fetchone()
                return self._send_json(201, {
                    'message': 'Account created successfully.',
                    'access_token': create_jwt(user['id']),
                    'user': user_to_dict(user),
                })

            if path == '/api/auth/login':
                data = self._read_json()
                email_addr = (data.get('email') or '').strip().lower()
                password = data.get('password') or ''
                if not email_addr or not password:
                    return self._send_json(400, {'error': 'Email and password are required.'})
                user = conn.execute('SELECT * FROM users WHERE email = ?', (email_addr,)).fetchone()
                if not user or not verify_password(password, user['password_hash']):
                    return self._send_json(401, {'error': 'Invalid email or password.'})
                return self._send_json(200, {
                    'message': 'Logged in successfully.',
                    'access_token': create_jwt(user['id']),
                    'user': user_to_dict(user),
                })

            user_id = self._auth_user_id()
            if not user_id:
                return self._send_json(401, {'error': 'Missing or invalid authorization token.'})

            if path == '/api/lectures/upload':
                ct = self.headers.get('Content-Type', '')
                if 'multipart/form-data' not in ct:
                    return self._send_json(400, {'error': 'Multipart form-data required.'})
                raw_body = self._read_body()
                msg_bytes = f'Content-Type: {ct}\r\nMIME-Version: 1.0\r\n\r\n'.encode('utf-8') + raw_body
                parsed_msg = email.parser.BytesParser(policy=email.policy.default).parsebytes(msg_bytes)

                fields = {}
                file_bytes = None
                orig_name = ''
                for part in parsed_msg.iter_parts():
                    disp_name = part.get_param('name', header='content-disposition')
                    fname = part.get_filename()
                    if fname:
                        orig_name = safe_filename(fname)
                        file_bytes = part.get_payload(decode=True)
                    elif disp_name:
                        fields[disp_name] = part.get_content()

                if not orig_name or file_bytes is None:
                    return self._send_json(400, {'error': 'Please attach a lecture audio or video file.'})
                ext = orig_name.rsplit('.', 1)[1].lower() if '.' in orig_name else ''
                if ext not in ALLOWED_EXTENSIONS:
                    return self._send_json(400, {'error': 'Unsupported file format.'})

                title = (fields.get('title') or '').strip() or os.path.splitext(orig_name)[0]
                subject = (fields.get('subject') or '').strip() or 'General Studies'
                description = (fields.get('description') or '').strip()

                save_path = os.path.join(UPLOAD_DIR, f'{uuid.uuid4().hex}_{orig_name}')
                with open(save_path, 'wb') as out:
                    out.write(file_bytes)

                now = utc_iso()
                with conn:
                    cur = conn.execute(
                        '''INSERT INTO lectures (user_id, title, subject, description, file_name, file_path, file_size, file_format, status, processing_stage, created_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'uploaded', 1, ?)''',
                        (user_id, title, subject, description, orig_name, save_path, len(file_bytes), ext.upper(), now),
                    )
                    lec = conn.execute('SELECT * FROM lectures WHERE id = ?', (cur.lastrowid,)).fetchone()
                return self._send_json(201, {'message': 'Lecture uploaded successfully.', 'lecture': lecture_to_dict(conn, lec)})

            m = re.fullmatch(r'/api/lectures/(\d+)/process', path)
            if m:
                lec_id = int(m.group(1))
                lec = conn.execute('SELECT * FROM lectures WHERE id = ? AND user_id = ?', (lec_id, user_id)).fetchone()
                if not lec:
                    return self._send_json(404, {'error': 'Lecture not found.'})
                user = conn.execute('SELECT preferred_language FROM users WHERE id = ?', (user_id,)).fetchone()
                pref_lang = user['preferred_language'] if user else 'English'

                with conn:
                    conn.execute("UPDATE lectures SET status = 'processing', processing_stage = 3, error_message = NULL WHERE id = ?", (lec_id,))

                try:
                    tr_data = transcribe_file_rest(lec['file_path'], lec['file_format'], pref_lang)
                    now = utc_iso()
                    with conn:
                        existing_tr = conn.execute('SELECT id FROM transcripts WHERE lecture_id = ?', (lec_id,)).fetchone()
                        if existing_tr:
                            conn.execute(
                                'UPDATE transcripts SET full_text = ?, segments_json = ?, language = ?, updated_at = ? WHERE lecture_id = ?',
                                (tr_data['full_text'], json.dumps(tr_data['segments']), tr_data['language'], now, lec_id),
                            )
                        else:
                            conn.execute(
                                'INSERT INTO transcripts (lecture_id, full_text, segments_json, language, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
                                (lec_id, tr_data['full_text'], json.dumps(tr_data['segments']), tr_data['language'], now, now),
                            )
                        conn.execute('UPDATE lectures SET processing_stage = 4 WHERE id = ?', (lec_id,))

                    notes_data = generate_notes_rest(tr_data['full_text'], lec['title'], lec['subject'])
                    with conn:
                        existing_nt = conn.execute('SELECT id FROM notes WHERE lecture_id = ?', (lec_id,)).fetchone()
                        if existing_nt:
                            conn.execute(
                                '''UPDATE notes SET short_summary=?, introduction=?, main_topics_json=?, detailed_explanation=?,
                                   important_definitions_json=?, key_points_json=?, examples_json=?, conclusion=?, updated_at=? WHERE lecture_id=?''',
                                (
                                    notes_data.get('short_summary', ''),
                                    notes_data.get('introduction', ''),
                                    json.dumps(notes_data.get('main_topics', [])),
                                    notes_data.get('detailed_explanation', ''),
                                    json.dumps(notes_data.get('important_definitions', [])),
                                    json.dumps(notes_data.get('key_points', [])),
                                    json.dumps(notes_data.get('examples', [])),
                                    notes_data.get('conclusion', ''),
                                    now,
                                    lec_id,
                                ),
                            )
                        else:
                            conn.execute(
                                '''INSERT INTO notes (lecture_id, short_summary, introduction, main_topics_json, detailed_explanation,
                                   important_definitions_json, key_points_json, examples_json, conclusion, created_at, updated_at)
                                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)''',
                                (
                                    lec_id,
                                    notes_data.get('short_summary', ''),
                                    notes_data.get('introduction', ''),
                                    json.dumps(notes_data.get('main_topics', [])),
                                    notes_data.get('detailed_explanation', ''),
                                    json.dumps(notes_data.get('important_definitions', [])),
                                    json.dumps(notes_data.get('key_points', [])),
                                    json.dumps(notes_data.get('examples', [])),
                                    notes_data.get('conclusion', ''),
                                    now,
                                    now,
                                ),
                            )
                        conn.execute("UPDATE lectures SET status = 'completed', processing_stage = 6 WHERE id = ?", (lec_id,))
                    lec = conn.execute('SELECT * FROM lectures WHERE id = ?', (lec_id,)).fetchone()
                    return self._send_json(200, {'message': 'Lecture processed successfully.', 'lecture': lecture_to_dict(conn, lec, include_details=True)})
                except Exception as exc:
                    with conn:
                        conn.execute("UPDATE lectures SET status = 'failed', error_message = ? WHERE id = ?", (str(exc), lec_id))
                    lec = conn.execute('SELECT * FROM lectures WHERE id = ?', (lec_id,)).fetchone()
                    return self._send_json(500, {'error': str(exc), 'lecture': lecture_to_dict(conn, lec)})

            m = re.fullmatch(r'/api/lectures/(\d+)/summarize', path)
            if m:
                lec_id = int(m.group(1))
                lec = conn.execute('SELECT * FROM lectures WHERE id = ? AND user_id = ?', (lec_id, user_id)).fetchone()
                tr = conn.execute('SELECT * FROM transcripts WHERE lecture_id = ?', (lec_id,)).fetchone() if lec else None
                if not tr:
                    return self._send_json(404, {'error': 'Lecture transcript is required.'})
                try:
                    summary = gemini_generate_content(
                        GEMINI_TEXT_MODEL,
                        f"Lecture: {lec['title']} ({lec['subject']})\nTranscript:\n{tr['full_text']}\n\nWrite a concise 3-5 sentence summary.",
                    )
                    return self._send_json(200, {'summary': summary})
                except Exception as exc:
                    return self._send_json(500, {'error': str(exc)})

            m = re.fullmatch(r'/api/lectures/(\d+)/notes/generate', path)
            if m:
                lec_id = int(m.group(1))
                lec = conn.execute('SELECT * FROM lectures WHERE id = ? AND user_id = ?', (lec_id, user_id)).fetchone()
                tr = conn.execute('SELECT * FROM transcripts WHERE lecture_id = ?', (lec_id,)).fetchone() if lec else None
                if not tr:
                    return self._send_json(400, {'error': 'Please transcribe this lecture before generating notes.'})
                try:
                    notes_data = generate_notes_rest(tr['full_text'], lec['title'], lec['subject'])
                except Exception as exc:
                    return self._send_json(500, {'error': str(exc)})
                now = utc_iso()
                with conn:
                    existing = conn.execute('SELECT id FROM notes WHERE lecture_id = ?', (lec_id,)).fetchone()
                    if existing:
                        conn.execute(
                            '''UPDATE notes SET short_summary=?, introduction=?, main_topics_json=?, detailed_explanation=?,
                               important_definitions_json=?, key_points_json=?, examples_json=?, conclusion=?, updated_at=? WHERE lecture_id=?''',
                            (
                                notes_data.get('short_summary', ''),
                                notes_data.get('introduction', ''),
                                json.dumps(notes_data.get('main_topics', [])),
                                notes_data.get('detailed_explanation', ''),
                                json.dumps(notes_data.get('important_definitions', [])),
                                json.dumps(notes_data.get('key_points', [])),
                                json.dumps(notes_data.get('examples', [])),
                                notes_data.get('conclusion', ''),
                                now,
                                lec_id,
                            ),
                        )
                    else:
                        conn.execute(
                            '''INSERT INTO notes (lecture_id, short_summary, introduction, main_topics_json, detailed_explanation,
                               important_definitions_json, key_points_json, examples_json, conclusion, created_at, updated_at)
                               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)''',
                            (
                                lec_id,
                                notes_data.get('short_summary', ''),
                                notes_data.get('introduction', ''),
                                json.dumps(notes_data.get('main_topics', [])),
                                notes_data.get('detailed_explanation', ''),
                                json.dumps(notes_data.get('important_definitions', [])),
                                json.dumps(notes_data.get('key_points', [])),
                                json.dumps(notes_data.get('examples', [])),
                                notes_data.get('conclusion', ''),
                                now,
                                now,
                            ),
                        )
                nt = conn.execute('SELECT * FROM notes WHERE lecture_id = ?', (lec_id,)).fetchone()
                return self._send_json(200, {'message': 'Notes generated successfully.', 'note': note_to_dict(conn, nt)})

            m = re.fullmatch(r'/api/lectures/(\d+)/quiz/generate', path)
            if m:
                lec_id = int(m.group(1))
                lec = conn.execute('SELECT * FROM lectures WHERE id = ? AND user_id = ?', (lec_id, user_id)).fetchone()
                tr = conn.execute('SELECT * FROM transcripts WHERE lecture_id = ?', (lec_id,)).fetchone() if lec else None
                if not tr:
                    return self._send_json(400, {'error': 'Please transcribe this lecture before generating a quiz.'})
                data = self._read_json()
                num_q = max(1, min(int(data.get('num_questions', 5)), 20))
                difficulty = (data.get('difficulty') or 'Medium').strip()
                q_type = (data.get('question_type') or 'MCQ').strip()
                try:
                    questions = generate_quiz_rest(tr['full_text'], q_type, num_q, difficulty)
                except Exception as exc:
                    return self._send_json(500, {'error': str(exc)})
                now = utc_iso()
                with conn:
                    cur = conn.execute(
                        'INSERT INTO quizzes (lecture_id, title, difficulty, question_type, questions_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
                        (lec_id, f"{lec['title']} — {q_type} Quiz ({difficulty})", difficulty, q_type, json.dumps(questions), now),
                    )
                    qz = conn.execute('SELECT * FROM quizzes WHERE id = ?', (cur.lastrowid,)).fetchone()
                return self._send_json(201, {'message': 'Quiz generated successfully.', 'quiz': quiz_to_dict(conn, qz)})

            m = re.fullmatch(r'/api/quizzes/(\d+)/submit', path)
            if m:
                qid = int(m.group(1))
                qz = conn.execute(
                    'SELECT q.* FROM quizzes q JOIN lectures l ON q.lecture_id = l.id WHERE q.id = ? AND l.user_id = ?',
                    (qid, user_id),
                ).fetchone()
                if not qz:
                    return self._send_json(404, {'error': 'Quiz not found.'})
                data = self._read_json()
                user_answers = data.get('answers') or {}
                questions = json.loads(qz['questions_json'] or '[]')
                total = len(questions)
                correct = 0
                evaluated = []
                for q in questions:
                    ua = str(user_answers.get(str(q.get('id')), '')).strip()
                    ca = str(q.get('correct_answer', '')).strip()
                    if q.get('type') == 'Short Answer':
                        is_c = bool(ua and (ua.lower() == ca.lower() or ua.lower() in ca.lower() or ca.lower() in ua.lower()))
                    else:
                        is_c = ua.lower() == ca.lower()
                    if is_c:
                        correct += 1
                    evaluated.append({
                        'question_id': q.get('id'),
                        'question': q.get('question'),
                        'user_answer': ua,
                        'correct_answer': ca,
                        'is_correct': is_c,
                        'explanation': q.get('explanation', ''),
                    })
                pct = (correct / total * 100.0) if total else 0.0
                now = utc_iso()
                with conn:
                    cur = conn.execute(
                        'INSERT INTO quiz_results (user_id, quiz_id, lecture_id, score, total_questions, percentage, answers_json, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                        (user_id, qid, qz['lecture_id'], correct, total, pct, json.dumps(evaluated), now),
                    )
                    res_row = conn.execute('SELECT * FROM quiz_results WHERE id = ?', (cur.lastrowid,)).fetchone()
                return self._send_json(201, {'message': 'Quiz submitted successfully.', 'result': quiz_result_to_dict(conn, res_row)})

            m = re.fullmatch(r'/api/lectures/(\d+)/chat', path)
            if m:
                lec_id = int(m.group(1))
                lec = conn.execute('SELECT * FROM lectures WHERE id = ? AND user_id = ?', (lec_id, user_id)).fetchone()
                tr = conn.execute('SELECT * FROM transcripts WHERE lecture_id = ?', (lec_id,)).fetchone() if lec else None
                if not tr:
                    return self._send_json(400, {'error': 'Please transcribe this lecture before asking questions.'})
                data = self._read_json()
                q_text = (data.get('question') or '').strip()
                if not q_text:
                    return self._send_json(400, {'error': 'Please enter a question.'})
                try:
                    answer = gemini_generate_content(
                        GEMINI_TEXT_MODEL,
                        f"Lecture: {lec['title']}\nTranscript:\n{tr['full_text']}\n\nStudent Question: {q_text}",
                        system_instruction=(
                            'Answer in simple English strictly using the provided lecture transcript. '
                            'If the transcript does not cover the question, clearly say so.'
                        ),
                    )
                except Exception as exc:
                    return self._send_json(500, {'error': str(exc)})
                now = utc_iso()
                with conn:
                    cur = conn.execute(
                        'INSERT INTO chat_history (lecture_id, user_id, question, answer, created_at) VALUES (?, ?, ?, ?, ?)',
                        (lec_id, user_id, q_text, answer, now),
                    )
                    rec = conn.execute('SELECT * FROM chat_history WHERE id = ?', (cur.lastrowid,)).fetchone()
                return self._send_json(201, {'message': dict(rec)})

            return self._send_json(404, {'error': 'Endpoint not found.'})
        finally:
            conn.close()

    def do_PUT(self):
        path = urllib.parse.urlparse(self.path).path.rstrip('/') or '/'
        user_id = self._auth_user_id()
        if not user_id:
            return self._send_json(401, {'error': 'Missing or invalid authorization token.'})
        data = self._read_json()
        conn = get_db()
        try:
            if path == '/api/auth/profile':
                user = conn.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
                if not user:
                    return self._send_json(404, {'error': 'User not found.'})
                full_name = (data.get('full_name') or '').strip() or user['full_name']
                pref_lang = (data.get('preferred_language') or '').strip() or user['preferred_language']
                email_notif = 1 if data.get('email_notifications', user['email_notifications']) else 0
                quiz_rem = 1 if data.get('quiz_reminders', user['quiz_reminders']) else 0
                with conn:
                    conn.execute(
                        'UPDATE users SET full_name=?, preferred_language=?, email_notifications=?, quiz_reminders=? WHERE id=?',
                        (full_name, pref_lang, email_notif, quiz_rem, user_id),
                    )
                updated = conn.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
                return self._send_json(200, {'message': 'Profile updated.', 'user': user_to_dict(updated)})

            if path == '/api/auth/password':
                user = conn.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
                if not user:
                    return self._send_json(404, {'error': 'User not found.'})
                cur_pw = data.get('current_password') or ''
                new_pw = data.get('new_password') or ''
                if len(new_pw) < 6:
                    return self._send_json(400, {'error': 'New password must be at least 6 characters long.'})
                if not verify_password(cur_pw, user['password_hash']):
                    return self._send_json(401, {'error': 'Current password is incorrect.'})
                with conn:
                    conn.execute('UPDATE users SET password_hash = ? WHERE id = ?', (hash_password(new_pw), user_id))
                return self._send_json(200, {'message': 'Password updated successfully.'})

            m = re.fullmatch(r'/api/lectures/(\d+)/transcript', path)
            if m:
                lec_id = int(m.group(1))
                lec = conn.execute('SELECT id FROM lectures WHERE id = ? AND user_id = ?', (lec_id, user_id)).fetchone()
                if not lec:
                    return self._send_json(404, {'error': 'Transcript not found.'})
                full_text = (data.get('full_text') or '').strip()
                if not full_text:
                    return self._send_json(400, {'error': 'Transcript text cannot be empty.'})
                with conn:
                    conn.execute('UPDATE transcripts SET full_text = ?, updated_at = ? WHERE lecture_id = ?', (full_text, utc_iso(), lec_id))
                tr = conn.execute('SELECT * FROM transcripts WHERE lecture_id = ?', (lec_id,)).fetchone()
                return self._send_json(200, {'message': 'Transcript updated.', 'transcript': transcript_to_dict(tr)})

            m = re.fullmatch(r'/api/notes/(\d+)', path)
            if m:
                note_id = int(m.group(1))
                nt = conn.execute(
                    'SELECT n.* FROM notes n JOIN lectures l ON n.lecture_id = l.id WHERE n.id = ? AND l.user_id = ?',
                    (note_id, user_id),
                ).fetchone()
                if not nt:
                    return self._send_json(404, {'error': 'Notes not found.'})
                with conn:
                    conn.execute(
                        '''UPDATE notes SET short_summary=?, introduction=?, main_topics_json=?, detailed_explanation=?,
                           important_definitions_json=?, key_points_json=?, examples_json=?, conclusion=?, updated_at=? WHERE id=?''',
                        (
                            data.get('short_summary', nt['short_summary']),
                            data.get('introduction', nt['introduction']),
                            json.dumps(data.get('main_topics', json.loads(nt['main_topics_json']))),
                            data.get('detailed_explanation', nt['detailed_explanation']),
                            json.dumps(data.get('important_definitions', json.loads(nt['important_definitions_json']))),
                            json.dumps(data.get('key_points', json.loads(nt['key_points_json']))),
                            json.dumps(data.get('examples', json.loads(nt['examples_json']))),
                            data.get('conclusion', nt['conclusion']),
                            utc_iso(),
                            note_id,
                        ),
                    )
                updated = conn.execute('SELECT * FROM notes WHERE id = ?', (note_id,)).fetchone()
                return self._send_json(200, {'message': 'Notes saved successfully.', 'note': note_to_dict(conn, updated)})

            return self._send_json(404, {'error': 'Endpoint not found.'})
        finally:
            conn.close()

    def do_DELETE(self):
        path = urllib.parse.urlparse(self.path).path.rstrip('/') or '/'
        user_id = self._auth_user_id()
        if not user_id:
            return self._send_json(401, {'error': 'Missing or invalid authorization token.'})
        conn = get_db()
        try:
            m = re.fullmatch(r'/api/lectures/(\d+)', path)
            if m:
                lec_id = int(m.group(1))
                lec = conn.execute('SELECT * FROM lectures WHERE id = ? AND user_id = ?', (lec_id, user_id)).fetchone()
                if not lec:
                    return self._send_json(404, {'error': 'Lecture not found.'})
                if lec['file_path'] and os.path.exists(lec['file_path']):
                    try:
                        os.remove(lec['file_path'])
                    except OSError:
                        pass
                with conn:
                    conn.execute('DELETE FROM lectures WHERE id = ?', (lec_id,))
                return self._send_json(200, {'message': 'Lecture deleted successfully.'})

            m = re.fullmatch(r'/api/lectures/(\d+)/chat-history', path)
            if m:
                lec_id = int(m.group(1))
                with conn:
                    conn.execute('DELETE FROM chat_history WHERE lecture_id = ? AND user_id = ?', (lec_id, user_id))
                return self._send_json(200, {'message': 'Chat history cleared.'})

            return self._send_json(404, {'error': 'Endpoint not found.'})
        finally:
            conn.close()


class ReusableThreadingHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True


def main():
    init_db()
    port = int(os.environ.get('FLASK_PORT', 5000))
    server = ReusableThreadingHTTPServer(('127.0.0.1', port), APIHandler)

    def _shutdown(_sig, _frame):
        server.server_close()
        sys.exit(0)

    signal.signal(signal.SIGTERM, _shutdown)
    signal.signal(signal.SIGINT, _shutdown)

    print(f'LectureLens AI Python backend listening on http://127.0.0.1:{port}')
    server.serve_forever()


if __name__ == '__main__':
    main()
