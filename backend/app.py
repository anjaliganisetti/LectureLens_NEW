import os
from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager

from config import Config
from models import db
from routes.analytics_routes import analytics_bp
from routes.auth_routes import auth_bp
from routes.chat_routes import chat_bp
from routes.lecture_routes import lectures_bp
from routes.notes_routes import notes_bp
from routes.quiz_routes import quiz_bp


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

    CORS(
        app,
        resources={r'/api/*': {'origins': app.config['CORS_ORIGINS']}},
        supports_credentials=True,
    )
    db.init_app(app)
    JWTManager(app)

    app.register_blueprint(auth_bp)
    app.register_blueprint(lectures_bp)
    app.register_blueprint(notes_bp)
    app.register_blueprint(quiz_bp)
    app.register_blueprint(chat_bp)
    app.register_blueprint(analytics_bp)

    @app.route('/api/health', methods=['GET'])
    def health():
        return jsonify({
            'status': 'ok',
            'service': 'LectureLens AI Flask Backend',
            'gemini_configured': bool(app.config.get('GEMINI_API_KEY')),
        }), 200

    @app.errorhandler(413)
    def file_too_large(_err):
        return jsonify({'error': 'Uploaded file exceeds the 500 MB size limit.'}), 413

    with app.app_context():
        db.create_all()

    return app


app = create_app()

if __name__ == '__main__':
    port = int(os.environ.get('FLASK_PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=os.environ.get('FLASK_ENV') == 'development')
