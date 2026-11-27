import json
import os
import shutil
import subprocess
import tempfile
from typing import Any, Dict, List

from flask import current_app
from google import genai
from google.genai import types


class TranscriptionError(Exception):
    """Raised when audio extraction or speech-to-text transcription fails."""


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


def _get_gemini_client() -> genai.Client:
    api_key = current_app.config.get('GEMINI_API_KEY') or os.environ.get('GEMINI_API_KEY', '')
    if not api_key:
        raise TranscriptionError(
            'GEMINI_API_KEY is not configured on the backend server. '
            'Add GEMINI_API_KEY to backend/.env before processing lectures.'
        )
    return genai.Client(api_key=api_key)


def extract_audio_if_needed(file_path: str, file_format: str, work_dir: str) -> str:
    """Extracts WAV audio from video files using ffmpeg, or returns the original audio path."""
    ext = (file_format or '').lower().lstrip('.')
    if ext not in VIDEO_EXTENSIONS:
        return file_path

    ffmpeg_bin = shutil.which('ffmpeg')
    if not ffmpeg_bin:
        raise TranscriptionError(
            'ffmpeg is required to extract audio from video uploads. '
            'Please install ffmpeg and ensure it is on your system PATH.'
        )

    output_wav = os.path.join(work_dir, 'extracted_audio.wav')
    cmd = [
        ffmpeg_bin,
        '-y',
        '-i',
        file_path,
        '-vn',
        '-acodec',
        'pcm_s16le',
        '-ar',
        '16000',
        '-ac',
        '1',
        output_wav,
    ]
    result = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if result.returncode != 0 or not os.path.exists(output_wav):
        raise TranscriptionError(
            f'Failed to extract audio from video file: {result.stderr.strip() or "Unknown ffmpeg error"}'
        )
    return output_wav


def split_audio_into_chunks(audio_path: str, work_dir: str, chunk_seconds: int = 600) -> List[Dict[str, Any]]:
    """Splits long audio into ordered segments if ffmpeg is available; otherwise returns single file."""
    ffmpeg_bin = shutil.which('ffmpeg')
    ffprobe_bin = shutil.which('ffprobe')

    if not ffmpeg_bin or not ffprobe_bin:
        return [{'path': audio_path, 'offset_seconds': 0}]

    probe_cmd = [
        ffprobe_bin,
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        audio_path,
    ]
    probe = subprocess.run(probe_cmd, capture_output=True, text=True, check=False)
    try:
        duration = float(probe.stdout.strip())
    except ValueError:
        duration = 0.0

    if duration <= chunk_seconds:
        return [{'path': audio_path, 'offset_seconds': 0}]

    chunk_pattern = os.path.join(work_dir, 'chunk_%03d.mp3')
    split_cmd = [
        ffmpeg_bin,
        '-y',
        '-i',
        audio_path,
        '-f',
        'segment',
        '-segment_time',
        str(chunk_seconds),
        '-c:a',
        'libmp3lame',
        '-b:a',
        '64k',
        chunk_pattern,
    ]
    split_res = subprocess.run(split_cmd, capture_output=True, text=True, check=False)
    if split_res.returncode != 0:
        return [{'path': audio_path, 'offset_seconds': 0}]

    chunks = []
    chunk_files = sorted(f for f in os.listdir(work_dir) if f.startswith('chunk_') and f.endswith('.mp3'))
    for idx, fname in enumerate(chunk_files):
        chunks.append({
            'path': os.path.join(work_dir, fname),
            'offset_seconds': idx * chunk_seconds,
        })
    return chunks or [{'path': audio_path, 'offset_seconds': 0}]


def _format_timestamp(total_seconds: int) -> str:
    minutes, seconds = divmod(max(0, int(total_seconds)), 60)
    hours, minutes = divmod(minutes, 60)
    if hours > 0:
        return f'{hours:02d}:{minutes:02d}:{seconds:02d}'
    return f'{minutes:02d}:{seconds:02d}'


def _parse_timestamp_to_seconds(ts: str) -> int:
    parts = [int(p) for p in ts.strip().split(':') if p.isdigit()]
    if len(parts) == 2:
        return parts[0] * 60 + parts[1]
    if len(parts) == 3:
        return parts[0] * 3600 + parts[1] * 60 + parts[2]
    return 0


def _transcribe_chunk_with_gemini(client: genai.Client, chunk_path: str, offset_seconds: int, preferred_language: str) -> Dict[str, Any]:
    model_name = current_app.config.get('GEMINI_TRANSCRIBE_MODEL', 'gemini-3.5-transcribe')
    ext = os.path.splitext(chunk_path)[1].lower().lstrip('.')
    mime_type = MIME_TYPES.get(ext, 'audio/mpeg')

    uploaded_file = None
    try:
        uploaded_file = client.files.upload(
            file=chunk_path,
            config=types.UploadFileConfig(mime_type=mime_type),
        )
        prompt = (
            'Transcribe this lecture recording accurately and completely. '
            f'Primary expected language (auto-detect if spoken in another language): {preferred_language}. '
            'Return strict JSON with keys: '
            '"language" (detected spoken language name), '
            '"paragraphs" (array of well-punctuated paragraph strings), and '
            '"segments" (array of objects with "timestamp" in "MM:SS" relative to this clip start and "text"). '
            'Do not invent or add words not spoken in the audio.'
        )
        response = client.models.generate_content(
            model=model_name,
            contents=[uploaded_file, prompt],
            config=types.GenerateContentConfig(
                response_mime_type='application/json',
                response_schema=types.Schema(
                    type=types.Type.OBJECT,
                    required=['language', 'paragraphs', 'segments'],
                    properties={
                        'language': types.Schema(type=types.Type.STRING),
                        'paragraphs': types.Schema(
                            type=types.Type.ARRAY,
                            items=types.Schema(type=types.Type.STRING),
                        ),
                        'segments': types.Schema(
                            type=types.Type.ARRAY,
                            items=types.Schema(
                                type=types.Type.OBJECT,
                                required=['timestamp', 'text'],
                                properties={
                                    'timestamp': types.Schema(type=types.Type.STRING),
                                    'text': types.Schema(type=types.Type.STRING),
                                },
                            ),
                        ),
                    },
                ),
            ),
        )
        raw_text = (response.text or '').strip()
        if not raw_text:
            raise TranscriptionError('Transcription model returned an empty response.')
        parsed = json.loads(raw_text)
    except TranscriptionError:
        raise
    except Exception as exc:
        raise TranscriptionError(f'Gemini audio transcription failed: {str(exc)}') from exc
    finally:
        if uploaded_file is not None:
            try:
                client.files.delete(name=uploaded_file.name)
            except Exception:
                pass

    adjusted_segments = []
    for seg in parsed.get('segments', []):
        rel_sec = _parse_timestamp_to_seconds(str(seg.get('timestamp', '00:00')))
        text = str(seg.get('text', '')).strip()
        if text:
            adjusted_segments.append({
                'timestamp': _format_timestamp(offset_seconds + rel_sec),
                'text': text,
            })

    paragraphs = [str(p).strip() for p in parsed.get('paragraphs', []) if str(p).strip()]
    if not paragraphs and adjusted_segments:
        paragraphs = [s['text'] for s in adjusted_segments]

    return {
        'language': str(parsed.get('language') or preferred_language or 'English'),
        'paragraphs': paragraphs,
        'segments': adjusted_segments,
    }


def transcribe_lecture_file(file_path: str, file_format: str, preferred_language: str = 'English') -> Dict[str, Any]:
    """Full modular pipeline: extract audio (if video), split long audio, transcribe segments, combine cleanly."""
    if not os.path.exists(file_path):
        raise TranscriptionError('Uploaded lecture file could not be found on disk.')

    client = _get_gemini_client()

    with tempfile.TemporaryDirectory() as work_dir:
        audio_path = extract_audio_if_needed(file_path, file_format, work_dir)
        chunks = split_audio_into_chunks(audio_path, work_dir)

        all_paragraphs: List[str] = []
        all_segments: List[Dict[str, str]] = []
        detected_language = preferred_language or 'English'

        for idx, chunk in enumerate(chunks):
            chunk_result = _transcribe_chunk_with_gemini(
                client=client,
                chunk_path=chunk['path'],
                offset_seconds=chunk['offset_seconds'],
                preferred_language=preferred_language,
            )
            if idx == 0 and chunk_result.get('language'):
                detected_language = chunk_result['language']
            all_paragraphs.extend(chunk_result.get('paragraphs', []))
            all_segments.extend(chunk_result.get('segments', []))

    full_text = '\n\n'.join(all_paragraphs).strip()
    if not full_text:
        raise TranscriptionError('No speech could be transcribed from the uploaded recording.')

    return {
        'full_text': full_text,
        'segments': all_segments,
        'language': detected_language,
    }
