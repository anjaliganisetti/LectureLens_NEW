import json
import os
import uuid
from flask import Blueprint, current_app, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required
from werkzeug.utils import secure_filename

from models import Lecture, Note, Transcript, User, db
from services.gemini_service import AIServiceError, generate_detailed_notes, generate_lecture_summary
from services.transcription_service import TranscriptionError, transcribe_lecture_file

lectures_bp = Blueprint('lectures', __name__, url_prefix='/api/lectures')


def _allowed_file(filename: str) -> bool:
    if '.' not in filename:
        return False
    ext = filename.rsplit('.', 1)[1].lower()
    return ext in current_app.config['ALLOWED_EXTENSIONS']


@lectures_bp.route('/upload', methods=['POST'])
@jwt_required()
def upload_lecture():
    user_id = int(get_jwt_identity())
    if 'file' not in request.files:
        return jsonify({'error': 'Please attach a lecture audio or video file.'}), 400

    file = request.files['file']
    if not file or not file.filename:
        return jsonify({'error': 'No file was selected.'}), 400
    if not _allowed_file(file.filename):
        return jsonify({'error': 'Unsupported file format. Supported: MP3, WAV, M4A, MP4, MOV, MKV, WEBM, OGG.'}), 400

    title = (request.form.get('title') or '').strip()
    subject = (request.form.get('subject') or '').strip() or 'General Studies'
    description = (request.form.get('description') or '').strip()

    if not title:
        title = os.path.splitext(file.filename)[0].replace('_', ' ').replace('-', ' ').strip() or 'Untitled Lecture'

    original_name = secure_filename(file.filename)
    ext = original_name.rsplit('.', 1)[1].lower()
    unique_name = f'{uuid.uuid4().hex}_{original_name}'
    upload_dir = current_app.config['UPLOAD_FOLDER']
    os.makedirs(upload_dir, exist_ok=True)
    save_path = os.path.join(upload_dir, unique_name)
    file.save(save_path)
    file_size = os.path.getsize(save_path)

    lecture = Lecture(
        user_id=user_id,
        title=title,
        subject=subject,
        description=description,
        file_name=original_name,
        file_path=save_path,
        file_size=file_size,
        file_format=ext.upper(),
        status='uploaded',
        processing_stage=1,
    )
    db.session.add(lecture)
    db.session.commit()

    return jsonify({
        'message': 'Lecture uploaded successfully.',
        'lecture': lecture.to_dict(),
    }), 201


@lectures_bp.route('', methods=['GET'])
@jwt_required()
def list_lectures():
    user_id = int(get_jwt_identity())
    query = Lecture.query.filter_by(user_id=user_id)

    search = (request.args.get('search') or '').strip().lower()
    subject = (request.args.get('subject') or '').strip()
    status = (request.args.get('status') or '').strip().lower()
    sort = (request.args.get('sort') or 'newest').strip().lower()

    if subject and subject.lower() != 'all':
        query = query.filter(Lecture.subject == subject)
    if status and status != 'all':
        query = query.filter(Lecture.status == status)

    if sort == 'oldest':
        query = query.order_by(Lecture.created_at.asc())
    else:
        query = query.order_by(Lecture.created_at.desc())

    lectures = query.all()
    if search:
        lectures = [
            lec for lec in lectures
            if search in lec.title.lower()
            or search in lec.subject.lower()
            or search in lec.file_name.lower()
        ]

    return jsonify({'lectures': [lec.to_dict() for lec in lectures]}), 200


@lectures_bp.route('/<int:lecture_id>', methods=['GET'])
@jwt_required()
def get_lecture(lecture_id):
    user_id = int(get_jwt_identity())
    lecture = Lecture.query.filter_by(id=lecture_id, user_id=user_id).first()
    if not lecture:
        return jsonify({'error': 'Lecture not found.'}), 404
    return jsonify({'lecture': lecture.to_dict(include_details=True)}), 200


@lectures_bp.route('/<int:lecture_id>', methods=['DELETE'])
@jwt_required()
def delete_lecture(lecture_id):
    user_id = int(get_jwt_identity())
    lecture = Lecture.query.filter_by(id=lecture_id, user_id=user_id).first()
    if not lecture:
        return jsonify({'error': 'Lecture not found.'}), 404

    if lecture.file_path and os.path.exists(lecture.file_path):
        try:
            os.remove(lecture.file_path)
        except OSError:
            pass

    db.session.delete(lecture)
    db.session.commit()
    return jsonify({'message': 'Lecture deleted successfully.'}), 200


@lectures_bp.route('/<int:lecture_id>/process', methods=['POST'])
@jwt_required()
def process_lecture(lecture_id):
    user_id = int(get_jwt_identity())
    lecture = Lecture.query.filter_by(id=lecture_id, user_id=user_id).first()
    if not lecture:
        return jsonify({'error': 'Lecture not found.'}), 404

    user = User.query.get(user_id)
    preferred_language = user.preferred_language if user else 'English'

    lecture.status = 'processing'
    lecture.processing_stage = 2
    lecture.error_message = None
    db.session.commit()

    try:
        # Stage 2 & 3: Audio extraction + Speech-to-Text transcription
        lecture.processing_stage = 3
        db.session.commit()
        transcript_data = transcribe_lecture_file(
            file_path=lecture.file_path,
            file_format=lecture.file_format,
            preferred_language=preferred_language,
        )

        transcript = Transcript.query.filter_by(lecture_id=lecture.id).first()
        if not transcript:
            transcript = Transcript(lecture_id=lecture.id, full_text='')
            db.session.add(transcript)

        transcript.full_text = transcript_data['full_text']
        transcript.segments_json = json.dumps(transcript_data.get('segments', []))
        transcript.language = transcript_data.get('language', preferred_language)

        # Stage 4 & 5: AI content analysis + structured notes generation
        lecture.processing_stage = 4
        db.session.commit()

        notes_data = generate_detailed_notes(
            transcript_text=transcript.full_text,
            lecture_title=lecture.title,
            subject=lecture.subject,
        )

        lecture.processing_stage = 5
        db.session.commit()

        note = Note.query.filter_by(lecture_id=lecture.id).first()
        if not note:
            note = Note(lecture_id=lecture.id, short_summary='')
            db.session.add(note)

        note.short_summary = notes_data.get('short_summary', '')
        note.introduction = notes_data.get('introduction', '')
        note.main_topics_json = json.dumps(notes_data.get('main_topics', []))
        note.detailed_explanation = notes_data.get('detailed_explanation', '')
        note.important_definitions_json = json.dumps(notes_data.get('important_definitions', []))
        note.key_points_json = json.dumps(notes_data.get('key_points', []))
        note.examples_json = json.dumps(notes_data.get('examples', []))
        note.conclusion = notes_data.get('conclusion', '')

        # Stage 6: Processing Completed
        lecture.status = 'completed'
        lecture.processing_stage = 6
        db.session.commit()

        return jsonify({
            'message': 'Lecture processed successfully.',
            'lecture': lecture.to_dict(include_details=True),
        }), 200

    except (TranscriptionError, AIServiceError) as exc:
        lecture.status = 'failed'
        lecture.error_message = str(exc)
        db.session.commit()
        return jsonify({
            'error': str(exc),
            'lecture': lecture.to_dict(),
        }), 500
    except Exception as exc:
        lecture.status = 'failed'
        lecture.error_message = f'Unexpected processing error: {str(exc)}'
        db.session.commit()
        return jsonify({
            'error': lecture.error_message,
            'lecture': lecture.to_dict(),
        }), 500


@lectures_bp.route('/<int:lecture_id>/transcript', methods=['GET'])
@jwt_required()
def get_transcript(lecture_id):
    user_id = int(get_jwt_identity())
    lecture = Lecture.query.filter_by(id=lecture_id, user_id=user_id).first()
    if not lecture:
        return jsonify({'error': 'Lecture not found.'}), 404
    if not lecture.transcript:
        return jsonify({'error': 'Transcript has not been generated for this lecture yet.'}), 404
    return jsonify({
        'lecture': lecture.to_dict(),
        'transcript': lecture.transcript.to_dict(),
    }), 200


@lectures_bp.route('/<int:lecture_id>/transcript', methods=['PUT'])
@jwt_required()
def update_transcript(lecture_id):
    user_id = int(get_jwt_identity())
    lecture = Lecture.query.filter_by(id=lecture_id, user_id=user_id).first()
    if not lecture or not lecture.transcript:
        return jsonify({'error': 'Transcript not found.'}), 404

    data = request.get_json(silent=True) or {}
    full_text = (data.get('full_text') or '').strip()
    if not full_text:
        return jsonify({'error': 'Transcript text cannot be empty.'}), 400

    lecture.transcript.full_text = full_text
    if 'segments' in data and isinstance(data['segments'], list):
        lecture.transcript.segments_json = json.dumps(data['segments'])
    db.session.commit()

    return jsonify({
        'message': 'Transcript updated successfully.',
        'transcript': lecture.transcript.to_dict(),
    }), 200


@lectures_bp.route('/<int:lecture_id>/summarize', methods=['POST'])
@jwt_required()
def summarize_lecture(lecture_id):
    user_id = int(get_jwt_identity())
    lecture = Lecture.query.filter_by(id=lecture_id, user_id=user_id).first()
    if not lecture or not lecture.transcript:
        return jsonify({'error': 'Lecture transcript is required before summarizing.'}), 404

    try:
        summary = generate_lecture_summary(
            transcript_text=lecture.transcript.full_text,
            lecture_title=lecture.title,
            subject=lecture.subject,
        )
        return jsonify({'summary': summary}), 200
    except AIServiceError as exc:
        return jsonify({'error': str(exc)}), 500
