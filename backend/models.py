import json
from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


def utc_now():
    return datetime.now(timezone.utc)


class User(db.Model):
    __tablename__ = 'users'

    id = db.Column(db.Integer, primary_key=True)
    full_name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    preferred_language = db.Column(db.String(64), default='English', nullable=False)
    email_notifications = db.Column(db.Boolean, default=True, nullable=False)
    quiz_reminders = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime, default=utc_now, nullable=False)

    lectures = db.relationship('Lecture', backref='user', lazy=True, cascade='all, delete-orphan')
    quiz_results = db.relationship('QuizResult', backref='user', lazy=True, cascade='all, delete-orphan')
    chat_messages = db.relationship('ChatHistory', backref='user', lazy=True, cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id': self.id,
            'full_name': self.full_name,
            'email': self.email,
            'preferred_language': self.preferred_language,
            'email_notifications': self.email_notifications,
            'quiz_reminders': self.quiz_reminders,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class Lecture(db.Model):
    __tablename__ = 'lectures'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    title = db.Column(db.String(255), nullable=False)
    subject = db.Column(db.String(120), nullable=False)
    description = db.Column(db.Text, default='', nullable=False)
    file_name = db.Column(db.String(255), nullable=False)
    file_path = db.Column(db.String(500), nullable=False)
    file_size = db.Column(db.Integer, default=0, nullable=False)
    file_format = db.Column(db.String(32), nullable=False)
    status = db.Column(db.String(32), default='uploaded', nullable=False)  # uploaded | processing | completed | failed
    processing_stage = db.Column(db.Integer, default=1, nullable=False)  # 1..6
    error_message = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=utc_now, nullable=False)

    transcript = db.relationship('Transcript', backref='lecture', uselist=False, cascade='all, delete-orphan')
    note = db.relationship('Note', backref='lecture', uselist=False, cascade='all, delete-orphan')
    quizzes = db.relationship('Quiz', backref='lecture', lazy=True, cascade='all, delete-orphan')
    quiz_results = db.relationship('QuizResult', backref='lecture', lazy=True, cascade='all, delete-orphan')
    chat_messages = db.relationship('ChatHistory', backref='lecture', lazy=True, cascade='all, delete-orphan')

    def to_dict(self, include_details=False):
        data = {
            'id': self.id,
            'user_id': self.user_id,
            'title': self.title,
            'subject': self.subject,
            'description': self.description,
            'file_name': self.file_name,
            'file_size': self.file_size,
            'file_format': self.file_format,
            'status': self.status,
            'processing_stage': self.processing_stage,
            'error_message': self.error_message,
            'has_transcript': self.transcript is not None,
            'has_notes': self.note is not None,
            'quiz_count': len(self.quizzes) if self.quizzes else 0,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }
        if include_details:
            data['transcript'] = self.transcript.to_dict() if self.transcript else None
            data['note'] = self.note.to_dict() if self.note else None
        return data


class Transcript(db.Model):
    __tablename__ = 'transcripts'

    id = db.Column(db.Integer, primary_key=True)
    lecture_id = db.Column(db.Integer, db.ForeignKey('lectures.id'), nullable=False, unique=True, index=True)
    full_text = db.Column(db.Text, nullable=False)
    segments_json = db.Column(db.Text, default='[]', nullable=False)
    language = db.Column(db.String(64), default='English', nullable=False)
    created_at = db.Column(db.DateTime, default=utc_now, nullable=False)
    updated_at = db.Column(db.DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    def to_dict(self):
        try:
            segments = json.loads(self.segments_json or '[]')
        except json.JSONDecodeError:
            segments = []
        return {
            'id': self.id,
            'lecture_id': self.lecture_id,
            'full_text': self.full_text,
            'segments': segments,
            'language': self.language,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }


class Note(db.Model):
    __tablename__ = 'notes'

    id = db.Column(db.Integer, primary_key=True)
    lecture_id = db.Column(db.Integer, db.ForeignKey('lectures.id'), nullable=False, unique=True, index=True)
    short_summary = db.Column(db.Text, nullable=False)
    introduction = db.Column(db.Text, default='', nullable=False)
    main_topics_json = db.Column(db.Text, default='[]', nullable=False)
    detailed_explanation = db.Column(db.Text, default='', nullable=False)
    important_definitions_json = db.Column(db.Text, default='[]', nullable=False)
    key_points_json = db.Column(db.Text, default='[]', nullable=False)
    examples_json = db.Column(db.Text, default='[]', nullable=False)
    conclusion = db.Column(db.Text, default='', nullable=False)
    created_at = db.Column(db.DateTime, default=utc_now, nullable=False)
    updated_at = db.Column(db.DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    def to_dict(self):
        def parse_list(raw):
            try:
                val = json.loads(raw or '[]')
                return val if isinstance(val, list) else []
            except json.JSONDecodeError:
                return []

        return {
            'id': self.id,
            'lecture_id': self.lecture_id,
            'lecture_title': self.lecture.title if self.lecture else None,
            'lecture_subject': self.lecture.subject if self.lecture else None,
            'short_summary': self.short_summary,
            'introduction': self.introduction,
            'main_topics': parse_list(self.main_topics_json),
            'detailed_explanation': self.detailed_explanation,
            'important_definitions': parse_list(self.important_definitions_json),
            'key_points': parse_list(self.key_points_json),
            'examples': parse_list(self.examples_json),
            'conclusion': self.conclusion,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }


class Quiz(db.Model):
    __tablename__ = 'quizzes'

    id = db.Column(db.Integer, primary_key=True)
    lecture_id = db.Column(db.Integer, db.ForeignKey('lectures.id'), nullable=False, index=True)
    title = db.Column(db.String(255), nullable=False)
    difficulty = db.Column(db.String(32), default='Medium', nullable=False)
    question_type = db.Column(db.String(32), default='MCQ', nullable=False)
    questions_json = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=utc_now, nullable=False)

    results = db.relationship('QuizResult', backref='quiz', lazy=True, cascade='all, delete-orphan')

    def to_dict(self):
        try:
            questions = json.loads(self.questions_json or '[]')
        except json.JSONDecodeError:
            questions = []
        return {
            'id': self.id,
            'lecture_id': self.lecture_id,
            'lecture_title': self.lecture.title if self.lecture else None,
            'title': self.title,
            'difficulty': self.difficulty,
            'question_type': self.question_type,
            'questions': questions,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class QuizResult(db.Model):
    __tablename__ = 'quiz_results'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    quiz_id = db.Column(db.Integer, db.ForeignKey('quizzes.id'), nullable=False, index=True)
    lecture_id = db.Column(db.Integer, db.ForeignKey('lectures.id'), nullable=False, index=True)
    score = db.Column(db.Integer, nullable=False)
    total_questions = db.Column(db.Integer, nullable=False)
    percentage = db.Column(db.Float, nullable=False)
    answers_json = db.Column(db.Text, default='[]', nullable=False)
    completed_at = db.Column(db.DateTime, default=utc_now, nullable=False)

    def to_dict(self):
        try:
            answers = json.loads(self.answers_json or '[]')
        except json.JSONDecodeError:
            answers = []
        return {
            'id': self.id,
            'user_id': self.user_id,
            'quiz_id': self.quiz_id,
            'lecture_id': self.lecture_id,
            'lecture_title': self.lecture.title if self.lecture else None,
            'quiz_title': self.quiz.title if self.quiz else None,
            'score': self.score,
            'total_questions': self.total_questions,
            'percentage': round(self.percentage, 1),
            'answers': answers,
            'completed_at': self.completed_at.isoformat() if self.completed_at else None,
        }


class ChatHistory(db.Model):
    __tablename__ = 'chat_history'

    id = db.Column(db.Integer, primary_key=True)
    lecture_id = db.Column(db.Integer, db.ForeignKey('lectures.id'), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    question = db.Column(db.Text, nullable=False)
    answer = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=utc_now, nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'lecture_id': self.lecture_id,
            'user_id': self.user_id,
            'question': self.question,
            'answer': self.answer,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }
