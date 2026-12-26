
from flask import Flask, request, jsonify
from flask_cors import CORS
import math
from database import init_db, save_calculation, get_history, clear_history

app = Flask(__name__)
CORS(app)

init_db()

@app.route("/")
def home():
    return jsonify({"message": "Scientific Calculator Backend Running"})

@app.route("/api/health")
def health():
    return jsonify({"status": "ok"})

@app.route("/api/calculate", methods=["POST"])
def calculate():
    data = request.get_json()
    expression = data.get("expression", "")
    mode = data.get("mode", "DEG")

    try:
        allowed_functions = {
            "sin": math.sin,
            "cos": math.cos,
            "tan": math.tan,
            "sqrt": math.sqrt,
            "log": math.log10,
            "ln": math.log,
            "pi": math.pi,
            "e": math.e
        }

        import ast

        expression = expression.replace("^", "**")
        expression = expression.replace("π", "pi")

        def calculate_node(node):
            if isinstance(node, ast.Expression):
                return calculate_node(node.body)

            if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
                return node.value

            if isinstance(node, ast.Name):
                if node.id in ("pi", "e"):
                    return allowed_functions[node.id]
                raise ValueError("Invalid constant")

            if isinstance(node, ast.BinOp):
                a = calculate_node(node.left)
                b = calculate_node(node.right)

                if isinstance(node.op, ast.Add):
                    return a + b
                if isinstance(node.op, ast.Sub):
                    return a - b
                if isinstance(node.op, ast.Mult):
                    return a * b
                if isinstance(node.op, ast.Div):
                    return a / b
                if isinstance(node.op, ast.Pow):
                    return a ** b

            if isinstance(node, ast.UnaryOp):
                value = calculate_node(node.operand)
                if isinstance(node.op, ast.USub):
                    return -value
                if isinstance(node.op, ast.UAdd):
                    return value

            if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
                name = node.func.id
                if name not in allowed_functions or name in ("pi", "e"):
                    raise ValueError("Unsupported function")

                value = calculate_node(node.args[0])

                if name in ("sin", "cos", "tan") and mode == "DEG":
                    value = math.radians(value)

                return allowed_functions[name](value)

            raise ValueError("Invalid expression")

        result = calculate_node(ast.parse(expression, mode="eval"))

        if isinstance(result, complex) or not math.isfinite(float(result)):
            raise ValueError("Invalid result")

        save_calculation(expression, str(result), mode)

        return jsonify({
            "success": True,
            "expression": expression,
            "result": result
        })

    except Exception as error:
        return jsonify({
            "success": False,
            "error": str(error)
        }), 400


@app.route("/api/history", methods=["GET"])
def history():
    return jsonify({
        "success": True,
        "history": get_history()
    })


@app.route("/api/history", methods=["DELETE"])
def delete_history():
    clear_history()
    return jsonify({"success": True})


if __name__ == "__main__":
    app.run(debug=True)
