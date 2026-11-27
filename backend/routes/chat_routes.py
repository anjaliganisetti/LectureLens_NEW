from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from models import ChatHistory, Lecture, db
from services.gemini_service import AIServiceError, answer_lecture_question

chat_bp = Blueprint('chat', __name__, url_prefix='/api/lectures')


@chat_bp.route('/<int:lecture_id>/chat-history', methods=['GET'])
@jwt_required()
def get_chat_history(lecture_id):
    user_id = int(get_jwt_identity())
    lecture = Lecture.query.filter_by(id=lecture_id, user_id=user_id).first()
    if not lecture:
        return jsonify({'error': 'Lecture not found.'}), 404

    messages = (
        ChatHistory.query.filter_by(lecture_id=lecture.id, user_id=user_id)
        .order_by(ChatHistory.created_at.asc())
        .all()
    )
    return jsonify({'messages': [m.to_dict() for m in messages]}), 200


@chat_bp.route('/<int:lecture_id>/chat', methods=['POST'])
@jwt_required()
def ask_lecture_ai(lecture_id):
    user_id = int(get_jwt_identity())
    lecture = Lecture.query.filter_by(id=lecture_id, user_id=user_id).first()
    if not lecture:
        return jsonify({'error': 'Lecture not found.'}), 404
    if not lecture.transcript:
        return jsonify({'error': 'Please transcribe this lecture before asking questions.'}), 400

    data = request.get_json(silent=True) or {}
    question = (data.get('question') or '').strip()
    if not question:
        return jsonify({'error': 'Please enter a question.'}), 400

    previous = (
        ChatHistory.query.filter_by(lecture_id=lecture.id, user_id=user_id)
        .order_by(ChatHistory.created_at.asc())
        .all()
    )
    history_payload = [{'question': m.question, 'answer': m.answer} for m in previous]

    try:
        answer = answer_lecture_question(
            transcript_text=lecture.transcript.full_text,
            question=question,
            lecture_title=lecture.title,
            chat_history=history_payload,
        )
    except AIServiceError as exc:
        return jsonify({'error': str(exc)}), 500

    record = ChatHistory(
        lecture_id=lecture.id,
        user_id=user_id,
        question=question,
        answer=answer,
    )
    db.session.add(record)
    db.session.commit()

    return jsonify({'message': record.to_dict()}), 201


@chat_bp.route('/<int:lecture_id>/chat-history', methods=['DELETE'])
@jwt_required()
def clear_chat_history(lecture_id):
    user_id = int(get_jwt_identity())
    lecture = Lecture.query.filter_by(id=lecture_id, user_id=user_id).first()
    if not lecture:
        return jsonify({'error': 'Lecture not found.'}), 404

    ChatHistory.query.filter_by(lecture_id=lecture.id, user_id=user_id).delete()
    db.session.commit()
    return jsonify({'message': 'Chat history cleared.'}), 200
