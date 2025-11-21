from flask import Flask, render_template, request, jsonify
import os, json, datetime

app = Flask(__name__)

DATA_DIR = "data"
QUESTIONS_FILE = os.path.join(DATA_DIR, "questions.json")
SCORES_FILE = os.path.join(DATA_DIR, "scores.json")

os.makedirs(DATA_DIR, exist_ok=True)


def load_json(path, default):
  if not os.path.exists(path):
    with open(path, "w", encoding="utf-8") as f:
      json.dump(default, f, indent=2, ensure_ascii=False)
    return default
  try:
    with open(path, "r", encoding="utf-8") as f:
      return json.load(f)
  except Exception:
    return default


def save_json(path, data):
  with open(path, "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2, ensure_ascii=False)


@app.route("/")
def home():
  return render_template("index.html")


@app.route("/quiz")
def quiz_page():
  return render_template("quiz.html")


@app.route("/result")
def result_page():
  return render_template("result.html")


@app.route("/admin")
def admin_page():
  return render_template("admin.html")


# ---------- API: Questions ----------

@app.route("/api/questions", methods=["GET", "POST", "DELETE"])
def api_questions():
  if request.method == "GET":
    questions = load_json(QUESTIONS_FILE, [])
    return jsonify(questions)

  if request.method == "POST":
    questions = load_json(QUESTIONS_FILE, [])
    data = request.get_json(force=True)
    if not data or "q" not in data or "a" not in data or "correct" not in data:
      return jsonify({"error": "Invalid question format"}), 400
    questions.append(data)
    save_json(QUESTIONS_FILE, questions)
    return jsonify({"status": "ok", "index": len(questions) - 1}), 201

  # DELETE all questions
  if request.method == "DELETE":
    save_json(QUESTIONS_FILE, [])
    return jsonify({"status": "all_deleted"})


@app.route("/api/questions/<int:index>", methods=["DELETE"])
def api_question_delete(index):
  questions = load_json(QUESTIONS_FILE, [])
  if index < 0 or index >= len(questions):
    return jsonify({"error": "index out of range"}), 400
  questions.pop(index)
  save_json(QUESTIONS_FILE, questions)
  return jsonify({"status": "deleted"})


@app.route("/api/questions/bulk", methods=["PUT"])
def api_questions_bulk():
  arr = request.get_json(force=True)
  if not isinstance(arr, list):
    return jsonify({"error": "Expected list of questions"}), 400
  save_json(QUESTIONS_FILE, arr)
  return jsonify({"status": "replaced", "count": len(arr)})


# ---------- API: Scores / Leaderboard ----------

@app.route("/api/scores", methods=["GET", "POST"])
def api_scores():
  if request.method == "GET":
    scores = load_json(SCORES_FILE, [])
    return jsonify(scores)

  if request.method == "POST":
    scores = load_json(SCORES_FILE, [])
    data = request.get_json(force=True)
    name = (data.get("name") or "Anonymous").strip()
    score = int(data.get("score", 0))
    total = int(data.get("total", 0))
    when = data.get("when") or datetime.datetime.utcnow().isoformat()
    entry = {"name": name, "score": score, "total": total, "when": when}
    scores.append(entry)
    # keep last 200
    if len(scores) > 200:
      scores = scores[-200:]
    save_json(SCORES_FILE, scores)
    return jsonify({"status": "saved"}), 201


if __name__ == "__main__":
  app.run(debug=True)
