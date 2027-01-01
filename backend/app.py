from flask import Flask, g
from werkzeug.exceptions import HTTPException
from core import auth
from routes import staff, candidate

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 160 * 1024 * 1024
app.register_blueprint(staff.bp, url_prefix="/api")
app.register_blueprint(candidate.bp, url_prefix="/api")

@app.get("/api/me")
@auth()
def me():
    return g.user

@app.errorhandler(Exception)
def failed(e):
    if isinstance(e, HTTPException):
        return {"error": e.description}, e.code
    app.logger.exception(e)
    return {"error": "Something failed on the server. Try again."}, 500

if __name__ == "__main__":
    app.run(port=5000)
