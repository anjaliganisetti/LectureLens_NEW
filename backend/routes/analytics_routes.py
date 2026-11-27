from collections import defaultdict
from datetime import datetime, timedelta, timezone
from flask import Blueprint, jsonify
from flask_jwt_extended import get_jwt_identity, jwt_required

from models import ChatHistory, Lecture, Note, QuizResult

analytics_bp = Blueprint('analytics', __name__, url_prefix='/api')


@analytics_bp.route('/analytics', methods=['GET'])
@jwt_required()
def get_analytics():
    user_id = int(get_jwt_identity())

    lectures = Lecture.query.filter_by(user_id=user_id).order_by(Lecture.created_at.desc()).all()
    notes_count = sum(1 for lec in lectures if lec.note is not None)
    quiz_results = (
        QuizResult.query.filter_by(user_id=user_id)
        .order_by(QuizResult.completed_at.desc())
        .all()
    )
    chat_messages = (
        ChatHistory.query.filter_by(user_id=user_id)
        .order_by(ChatHistory.created_at.desc())
        .limit(10)
        .all()
    )

    total_lectures = len(lectures)
    quizzes_completed = len(quiz_results)
    avg_score = (
        round(sum(r.percentage for r in quiz_results) / quizzes_completed, 1)
        if quizzes_completed > 0
        else 0.0
    )

    # Weekly activity buckets for the last 7 days
    today = datetime.now(timezone.utc).date()
    day_labels = [(today - timedelta(days=offset)) for offset in range(6, -1, -1)]
    activity_map = defaultdict(lambda: {'lectures': 0, 'quizzes': 0, 'notes': 0})

    for lec in lectures:
        if lec.created_at:
            d = lec.created_at.date()
            if d in [dl for dl in day_labels]:
                activity_map[d]['lectures'] += 1
            if lec.note and lec.note.created_at:
                nd = lec.note.created_at.date()
                if nd in [dl for dl in day_labels]:
                    activity_map[nd]['notes'] += 1

    for res in quiz_results:
        if res.completed_at:
            d = res.completed_at.date()
            if d in [dl for dl in day_labels]:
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

    # Quiz performance series (chronological up to last 10 attempts)
    quiz_performance = [
        {
            'name': (r.lecture.title[:18] + '…') if r.lecture and len(r.lecture.title) > 18 else (r.lecture.title if r.lecture else f'Quiz #{r.quiz_id}'),
            'score': round(r.percentage, 1),
            'date': r.completed_at.strftime('%b %d') if r.completed_at else '',
        }
        for r in reversed(quiz_results[:10])
    ]

    # Subject distribution
    subject_counts = defaultdict(int)
    for lec in lectures:
        subject_counts[lec.subject] += 1
    subject_breakdown = [
        {'subject': subj, 'count': cnt}
        for subj, cnt in sorted(subject_counts.items(), key=lambda x: x[1], reverse=True)
    ]

    # Unified recent activity feed
    activities = []
    for lec in lectures[:8]:
        activities.append({
            'id': f'lec-{lec.id}',
            'type': 'lecture',
            'title': f'Uploaded "{lec.title}"',
            'meta': lec.subject,
            'timestamp': lec.created_at.isoformat() if lec.created_at else '',
        })
        if lec.note:
            activities.append({
                'id': f'note-{lec.note.id}',
                'type': 'notes',
                'title': f'Generated study notes for "{lec.title}"',
                'meta': lec.subject,
                'timestamp': lec.note.created_at.isoformat() if lec.note.created_at else '',
            })
    for res in quiz_results[:8]:
        activities.append({
            'id': f'quiz-{res.id}',
            'type': 'quiz',
            'title': f'Completed quiz ({round(res.percentage)}%)',
            'meta': res.lecture.title if res.lecture else 'Quiz',
            'timestamp': res.completed_at.isoformat() if res.completed_at else '',
        })
    for msg in chat_messages[:5]:
        activities.append({
            'id': f'chat-{msg.id}',
            'type': 'chat',
            'title': f'Asked Lecture AI: "{msg.question[:48]}..."' if len(msg.question) > 48 else f'Asked Lecture AI: "{msg.question}"',
            'meta': 'Ask Lecture AI',
            'timestamp': msg.created_at.isoformat() if msg.created_at else '',
        })

    activities.sort(key=lambda item: item['timestamp'], reverse=True)

    return jsonify({
        'summary': {
            'total_lectures': total_lectures,
            'total_notes': notes_count,
            'quizzes_completed': quizzes_completed,
            'average_quiz_score': avg_score,
        },
        'weekly_activity': weekly_activity,
        'quiz_performance': quiz_performance,
        'subject_breakdown': subject_breakdown,
        'recent_activities': activities[:12],
        'recent_lectures': [lec.to_dict() for lec in lectures[:5]],
        'recent_quiz_results': [r.to_dict() for r in quiz_results[:10]],
    }), 200
