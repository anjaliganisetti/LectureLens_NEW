import json
from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from models import Lecture, Quiz, QuizResult, db
from services.gemini_service import (
    AIServiceError,
    generate_mcq_questions,
    generate_short_answer_questions,
    generate_true_false_questions,
)

quiz_bp = Blueprint('quiz', __name__, url_prefix='/api')


@quiz_bp.route('/quizzes', methods=['GET'])
@jwt_required()
def list_all_quizzes():
    user_id = int(get_jwt_identity())
    lectures = Lecture.query.filter_by(user_id=user_id).all()
    lecture_ids = [lec.id for lec in lectures]
    if not lecture_ids:
        return jsonify({'quizzes': []}), 200
    quizzes = (
        Quiz.query.filter(Quiz.lecture_id.in_(lecture_ids))
        .order_by(Quiz.created_at.desc())
        .all()
    )
    return jsonify({'quizzes': [q.to_dict() for q in quizzes]}), 200


@quiz_bp.route('/lectures/<int:lecture_id>/quizzes', methods=['GET'])
@jwt_required()
def list_lecture_quizzes(lecture_id):
    user_id = int(get_jwt_identity())
    lecture = Lecture.query.filter_by(id=lecture_id, user_id=user_id).first()
    if not lecture:
        return jsonify({'error': 'Lecture not found.'}), 404
    quizzes = Quiz.query.filter_by(lecture_id=lecture.id).order_by(Quiz.created_at.desc()).all()
    return jsonify({'quizzes': [q.to_dict() for q in quizzes]}), 200


@quiz_bp.route('/lectures/<int:lecture_id>/quiz/generate', methods=['POST'])
@jwt_required()
def generate_quiz(lecture_id):
    user_id = int(get_jwt_identity())
    lecture = Lecture.query.filter_by(id=lecture_id, user_id=user_id).first()
    if not lecture:
        return jsonify({'error': 'Lecture not found.'}), 404
    if not lecture.transcript:
        return jsonify({'error': 'Please transcribe this lecture before generating a quiz.'}), 400

    data = request.get_json(silent=True) or {}
    num_questions = int(data.get('num_questions', 5))
    num_questions = max(1, min(num_questions, 20))
    difficulty = (data.get('difficulty') or 'Medium').strip()
    question_type = (data.get('question_type') or 'MCQ').strip()

    try:
        if question_type == 'True/False':
            questions = generate_true_false_questions(
                lecture.transcript.full_text, num_questions=num_questions, difficulty=difficulty
            )
        elif question_type == 'Short Answer':
            questions = generate_short_answer_questions(
                lecture.transcript.full_text, num_questions=num_questions, difficulty=difficulty
            )
        else:
            question_type = 'MCQ'
            questions = generate_mcq_questions(
                lecture.transcript.full_text, num_questions=num_questions, difficulty=difficulty
            )
    except AIServiceError as exc:
        return jsonify({'error': str(exc)}), 500

    quiz = Quiz(
        lecture_id=lecture.id,
        title=f'{lecture.title} — {question_type} Quiz ({difficulty})',
        difficulty=difficulty,
        question_type=question_type,
        questions_json=json.dumps(questions),
    )
    db.session.add(quiz)
    db.session.commit()

    return jsonify({
        'message': 'Quiz generated successfully.',
        'quiz': quiz.to_dict(),
    }), 201


@quiz_bp.route('/quizzes/<int:quiz_id>', methods=['GET'])
@jwt_required()
def get_quiz(quiz_id):
    user_id = int(get_jwt_identity())
    quiz = Quiz.query.get(quiz_id)
    if not quiz or not quiz.lecture or quiz.lecture.user_id != user_id:
        return jsonify({'error': 'Quiz not found.'}), 404
    return jsonify({'quiz': quiz.to_dict()}), 200


@quiz_bp.route('/quizzes/<int:quiz_id>/submit', methods=['POST'])
@jwt_required()
def submit_quiz(quiz_id):
    user_id = int(get_jwt_identity())
    quiz = Quiz.query.get(quiz_id)
    if not quiz or not quiz.lecture or quiz.lecture.user_id != user_id:
        return jsonify({'error': 'Quiz not found.'}), 404

    data = request.get_json(silent=True) or {}
    user_answers = data.get('answers') or {}

    questions = json.loads(quiz.questions_json or '[]')
    total = len(questions)
    correct_count = 0
    evaluated_answers = []

    for q in questions:
        qid = str(q.get('id'))
        user_answer = str(user_answers.get(qid, '')).strip()
        correct_answer = str(q.get('correct_answer', '')).strip()

        if q.get('type') == 'Short Answer':
            # Case-insensitive keyword/containment check for short answers
            u_norm = user_answer.lower()
            c_norm = correct_answer.lower()
            is_correct = bool(
                u_norm and (u_norm == c_norm or u_norm in c_norm or c_norm in u_norm)
            )
        else:
            is_correct = user_answer.lower() == correct_answer.lower()

        if is_correct:
            correct_count += 1

        evaluated_answers.append({
            'question_id': q.get('id'),
            'question': q.get('question'),
            'user_answer': user_answer,
            'correct_answer': correct_answer,
            'is_correct': is_correct,
            'explanation': q.get('explanation', ''),
        })

    percentage = (correct_count / total * 100.0) if total > 0 else 0.0

    result = QuizResult(
        user_id=user_id,
        quiz_id=quiz.id,
        lecture_id=quiz.lecture_id,
        score=correct_count,
        total_questions=total,
        percentage=percentage,
        answers_json=json.dumps(evaluated_answers),
    )
    db.session.add(result)
    db.session.commit()

    return jsonify({
        'message': 'Quiz submitted successfully.',
        'result': result.to_dict(),
    }), 201


@quiz_bp.route('/quiz-results', methods=['GET'])
@jwt_required()
def list_quiz_results():
    user_id = int(get_jwt_identity())
    results = (
        QuizResult.query.filter_by(user_id=user_id)
        .order_by(QuizResult.completed_at.desc())
        .all()
    )
    return jsonify({'results': [r.to_dict() for r in results]}), 200
