import json
import os
import time
from typing import Any, Dict, List, Optional

from flask import current_app
from google import genai
from google.genai import types


class AIServiceError(Exception):
    """Raised when Gemini AI generation fails or is unconfigured."""


def _get_client() -> genai.Client:
    api_key = current_app.config.get('GEMINI_API_KEY') or os.environ.get('GEMINI_API_KEY', '')
    if not api_key:
        raise AIServiceError(
            'GEMINI_API_KEY is missing. Please add your Gemini API key to backend/.env.'
        )
    return genai.Client(api_key=api_key)


def _get_text_model() -> str:
    return current_app.config.get('GEMINI_TEXT_MODEL', 'gemini-4-hydrogen')


def _call_with_retry(fn, max_attempts: int = 3):
    last_error = None
    for attempt in range(max_attempts):
        try:
            return fn()
        except Exception as exc:
            last_error = exc
            message = str(exc).lower()
            is_transient = any(
                token in message for token in ('429', 'resource_exhausted', '503', 'timeout', 'temporarily')
            )
            if not is_transient or attempt == max_attempts - 1:
                break
            time.sleep(1.5 * (2 ** attempt))
    raise AIServiceError(f'Gemini AI request failed: {str(last_error)}') from last_error


def generate_lecture_summary(transcript_text: str, lecture_title: str = '', subject: str = '') -> str:
    """Generates a concise, readable summary grounded strictly in the lecture transcript."""
    if not transcript_text or not transcript_text.strip():
        raise AIServiceError('Cannot summarize an empty transcript.')

    client = _get_client()
    model = _get_text_model()

    def _run():
        response = client.models.generate_content(
            model=model,
            contents=(
                f'Lecture Title: {lecture_title}\nSubject: {subject}\n\n'
                f'Transcript:\n{transcript_text}\n\n'
                'Write a clear, concise 3-5 sentence academic summary strictly based on this lecture.'
            ),
            config=types.GenerateContentConfig(
                system_instruction=(
                    'You are an expert academic study assistant. Summarize only facts explicitly '
                    'covered in the provided lecture transcript.'
                )
            ),
        )
        text = (response.text or '').strip()
        if not text:
            raise AIServiceError('Gemini returned an empty summary.')
        return text

    return _call_with_retry(_run)


def extract_important_topics(transcript_text: str) -> List[Dict[str, str]]:
    """Extracts major lecture topics and concise overviews from the transcript."""
    if not transcript_text or not transcript_text.strip():
        raise AIServiceError('Cannot extract topics from an empty transcript.')

    client = _get_client()
    model = _get_text_model()

    def _run():
        response = client.models.generate_content(
            model=model,
            contents=f'Extract the core topics discussed in this lecture transcript:\n\n{transcript_text}',
            config=types.GenerateContentConfig(
                response_mime_type='application/json',
                response_schema=types.Schema(
                    type=types.Type.OBJECT,
                    required=['topics'],
                    properties={
                        'topics': types.Schema(
                            type=types.Type.ARRAY,
                            items=types.Schema(
                                type=types.Type.OBJECT,
                                required=['heading', 'summary'],
                                properties={
                                    'heading': types.Schema(type=types.Type.STRING),
                                    'summary': types.Schema(type=types.Type.STRING),
                                },
                            ),
                        )
                    },
                ),
            ),
        )
        parsed = json.loads((response.text or '{}').strip())
        topics = parsed.get('topics', [])
        if not isinstance(topics, list):
            raise AIServiceError('Invalid topics format returned by Gemini.')
        return topics

    return _call_with_retry(_run)


def generate_detailed_notes(transcript_text: str, lecture_title: str = '', subject: str = '') -> Dict[str, Any]:
    """Generates complete structured academic study notes matching the document template."""
    if not transcript_text or not transcript_text.strip():
        raise AIServiceError('Cannot generate notes without a transcript.')

    client = _get_client()
    model = _get_text_model()

    schema = types.Schema(
        type=types.Type.OBJECT,
        required=[
            'short_summary',
            'introduction',
            'main_topics',
            'detailed_explanation',
            'important_definitions',
            'key_points',
            'examples',
            'conclusion',
        ],
        properties={
            'short_summary': types.Schema(type=types.Type.STRING),
            'introduction': types.Schema(type=types.Type.STRING),
            'main_topics': types.Schema(
                type=types.Type.ARRAY,
                items=types.Schema(
                    type=types.Type.OBJECT,
                    required=['title', 'subheadings', 'content'],
                    properties={
                        'title': types.Schema(type=types.Type.STRING),
                        'subheadings': types.Schema(
                            type=types.Type.ARRAY,
                            items=types.Schema(type=types.Type.STRING),
                        ),
                        'content': types.Schema(type=types.Type.STRING),
                    },
                ),
            ),
            'detailed_explanation': types.Schema(type=types.Type.STRING),
            'important_definitions': types.Schema(
                type=types.Type.ARRAY,
                items=types.Schema(
                    type=types.Type.OBJECT,
                    required=['term', 'definition'],
                    properties={
                        'term': types.Schema(type=types.Type.STRING),
                        'definition': types.Schema(type=types.Type.STRING),
                    },
                ),
            ),
            'key_points': types.Schema(
                type=types.Type.ARRAY,
                items=types.Schema(type=types.Type.STRING),
            ),
            'examples': types.Schema(
                type=types.Type.ARRAY,
                items=types.Schema(type=types.Type.STRING),
            ),
            'conclusion': types.Schema(type=types.Type.STRING),
        },
    )

    def _run():
        response = client.models.generate_content(
            model=model,
            contents=(
                f'Lecture Title: {lecture_title}\nSubject: {subject}\n\n'
                f'Transcript:\n{transcript_text}\n\n'
                'Generate structured, well-organized study notes strictly grounded in this transcript.'
            ),
            config=types.GenerateContentConfig(
                system_instruction=(
                    'You are an expert university note-taker. Produce comprehensive, accurate, '
                    'structured notes strictly based on the provided transcript. Never invent facts.'
                ),
                response_mime_type='application/json',
                response_schema=schema,
            ),
        )
        raw = (response.text or '').strip()
        if not raw:
            raise AIServiceError('Gemini returned empty study notes.')
        parsed = json.loads(raw)
        return parsed

    return _call_with_retry(_run)


def _generate_questions_by_type(
    transcript_text: str,
    question_type: str,
    num_questions: int,
    difficulty: str,
) -> List[Dict[str, Any]]:
    if not transcript_text or not transcript_text.strip():
        raise AIServiceError('Cannot generate quiz questions without a lecture transcript.')

    client = _get_client()
    model = _get_text_model()

    question_schema = types.Schema(
        type=types.Type.OBJECT,
        required=['questions'],
        properties={
            'questions': types.Schema(
                type=types.Type.ARRAY,
                items=types.Schema(
                    type=types.Type.OBJECT,
                    required=['id', 'type', 'question', 'options', 'correct_answer', 'explanation'],
                    properties={
                        'id': types.Schema(type=types.Type.INTEGER),
                        'type': types.Schema(type=types.Type.STRING),
                        'question': types.Schema(type=types.Type.STRING),
                        'options': types.Schema(
                            type=types.Type.ARRAY,
                            items=types.Schema(type=types.Type.STRING),
                        ),
                        'correct_answer': types.Schema(type=types.Type.STRING),
                        'explanation': types.Schema(type=types.Type.STRING),
                    },
                ),
            )
        },
    )

    type_instruction = {
        'MCQ': 'Create multiple-choice questions, each with exactly 4 distinct options in "options" and the exact matching option text in "correct_answer".',
        'True/False': 'Create True/False questions, each with "options": ["True", "False"] and "correct_answer" equal to either "True" or "False".',
        'Short Answer': 'Create short-answer questions with "options": [] and a concise, accurate expected answer in "correct_answer".',
    }.get(question_type, 'Create multiple-choice questions.')

    def _run():
        response = client.models.generate_content(
            model=model,
            contents=(
                f'Transcript:\n{transcript_text}\n\n'
                f'Generate exactly {num_questions} {difficulty}-difficulty {question_type} quiz questions '
                f'based strictly on this lecture. {type_instruction} '
                'Include a clear explanation for every answer.'
            ),
            config=types.GenerateContentConfig(
                system_instruction=(
                    'You are an academic assessment designer. Every question, answer, and explanation '
                    'must be strictly supported by the provided lecture transcript.'
                ),
                response_mime_type='application/json',
                response_schema=question_schema,
            ),
        )
        raw = (response.text or '').strip()
        if not raw:
            raise AIServiceError('Gemini returned an empty quiz.')
        parsed = json.loads(raw)
        questions = parsed.get('questions', [])
        if not isinstance(questions, list) or len(questions) == 0:
            raise AIServiceError('Gemini did not return valid quiz questions.')
        for idx, q in enumerate(questions, start=1):
            q['id'] = idx
            q['type'] = question_type
        return questions

    return _call_with_retry(_run)


def generate_mcq_questions(transcript_text: str, num_questions: int = 5, difficulty: str = 'Medium') -> List[Dict[str, Any]]:
    return _generate_questions_by_type(transcript_text, 'MCQ', num_questions, difficulty)


def generate_true_false_questions(transcript_text: str, num_questions: int = 5, difficulty: str = 'Medium') -> List[Dict[str, Any]]:
    return _generate_questions_by_type(transcript_text, 'True/False', num_questions, difficulty)


def generate_short_answer_questions(transcript_text: str, num_questions: int = 5, difficulty: str = 'Medium') -> List[Dict[str, Any]]:
    return _generate_questions_by_type(transcript_text, 'Short Answer', num_questions, difficulty)


def answer_lecture_question(
    transcript_text: str,
    question: str,
    lecture_title: str = '',
    chat_history: Optional[List[Dict[str, str]]] = None,
) -> str:
    """Answers a student question strictly grounded in the uploaded lecture transcript."""
    if not transcript_text or not transcript_text.strip():
        raise AIServiceError('This lecture has not been transcribed yet.')
    if not question or not question.strip():
        raise AIServiceError('Please enter a question.')

    client = _get_client()
    model = _get_text_model()

    history_block = ''
    if chat_history:
        recent = chat_history[-6:]
        history_block = '\n'.join(
            f"Student: {m.get('question', '')}\nAssistant: {m.get('answer', '')}"
            for m in recent
        )

    def _run():
        response = client.models.generate_content(
            model=model,
            contents=(
                f'Lecture Title: {lecture_title}\n\n'
                f'Lecture Transcript:\n{transcript_text}\n\n'
                + (f'Recent Conversation:\n{history_block}\n\n' if history_block else '')
                + f'Student Question: {question}'
            ),
            config=types.GenerateContentConfig(
                system_instruction=(
                    'You are LectureLens AI, a helpful tutor answering questions about a specific lecture. '
                    'Answer in clear, simple English strictly using the provided lecture transcript. '
                    'Cite relevant topic concepts or timestamps from the transcript when available. '
                    'If the transcript does not contain the answer, clearly state that the uploaded lecture '
                    'does not cover that information—never make up or guess unsupported answers.'
                )
            ),
        )
        text = (response.text or '').strip()
        if not text:
            raise AIServiceError('Gemini returned an empty answer.')
        return text

    return _call_with_retry(_run)
