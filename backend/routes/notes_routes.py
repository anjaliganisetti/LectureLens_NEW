import json
from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from models import Lecture, Note, db
from services.gemini_service import AIServiceError, generate_detailed_notes

notes_bp = Blueprint('notes', __name__, url_prefix='/api')


@notes_bp.route('/notes', methods=['GET'])
@jwt_required()
def list_notes():
    user_id = int(get_jwt_identity())
    lectures = (
        Lecture.query.filter_by(user_id=user_id)
        .order_by(Lecture.created_at.desc())
        .all()
    )
    notes = [lec.note.to_dict() for lec in lectures if lec.note is not None]
    return jsonify({'notes': notes}), 200


@notes_bp.route('/lectures/<int:lecture_id>/notes', methods=['GET'])
@jwt_required()
def get_lecture_notes(lecture_id):
    user_id = int(get_jwt_identity())
    lecture = Lecture.query.filter_by(id=lecture_id, user_id=user_id).first()
    if not lecture:
        return jsonify({'error': 'Lecture not found.'}), 404
    if not lecture.note:
        return jsonify({'error': 'Notes have not been generated for this lecture yet.'}), 404
    return jsonify({
        'lecture': lecture.to_dict(),
        'note': lecture.note.to_dict(),
    }), 200


@notes_bp.route('/lectures/<int:lecture_id>/notes/generate', methods=['POST'])
@jwt_required()
def generate_lecture_notes(lecture_id):
    user_id = int(get_jwt_identity())
    lecture = Lecture.query.filter_by(id=lecture_id, user_id=user_id).first()
    if not lecture:
        return jsonify({'error': 'Lecture not found.'}), 404
    if not lecture.transcript:
        return jsonify({'error': 'Please transcribe this lecture before generating notes.'}), 400

    try:
        notes_data = generate_detailed_notes(
            transcript_text=lecture.transcript.full_text,
            lecture_title=lecture.title,
            subject=lecture.subject,
        )
    except AIServiceError as exc:
        return jsonify({'error': str(exc)}), 500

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
    db.session.commit()

    return jsonify({
        'message': 'Notes generated successfully.',
        'note': note.to_dict(),
    }), 200


@notes_bp.route('/notes/<int:note_id>', methods=['PUT'])
@jwt_required()
def update_note(note_id):
    user_id = int(get_jwt_identity())
    note = Note.query.get(note_id)
    if not note or not note.lecture or note.lecture.user_id != user_id:
        return jsonify({'error': 'Notes not found.'}), 404

    data = request.get_json(silent=True) or {}
    if 'short_summary' in data:
        note.short_summary = str(data['short_summary'])
    if 'introduction' in data:
        note.introduction = str(data['introduction'])
    if 'main_topics' in data and isinstance(data['main_topics'], list):
        note.main_topics_json = json.dumps(data['main_topics'])
    if 'detailed_explanation' in data:
        note.detailed_explanation = str(data['detailed_explanation'])
    if 'important_definitions' in data and isinstance(data['important_definitions'], list):
        note.important_definitions_json = json.dumps(data['important_definitions'])
    if 'key_points' in data and isinstance(data['key_points'], list):
        note.key_points_json = json.dumps(data['key_points'])
    if 'examples' in data and isinstance(data['examples'], list):
        note.examples_json = json.dumps(data['examples'])
    if 'conclusion' in data:
        note.conclusion = str(data['conclusion'])

    db.session.commit()
    return jsonify({'message': 'Notes saved successfully.', 'note': note.to_dict()}), 200
