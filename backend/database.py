
import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).with_name("calculator.db")

def get_connection():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection

def init_db():
    with get_connection() as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS calculation_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                expression TEXT NOT NULL,
                result TEXT NOT NULL,
                mode TEXT DEFAULT 'DEG',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

def save_calculation(expression, result, mode="DEG"):
    with get_connection() as connection:
        connection.execute(
            """INSERT INTO calculation_history
            (expression, result, mode) VALUES (?, ?, ?)""",
            (expression, result, mode)
        )

def get_history():
    with get_connection() as connection:
        rows = connection.execute(
            "SELECT * FROM calculation_history ORDER BY id DESC LIMIT 100"
        ).fetchall()
        return [dict(row) for row in rows]

def clear_history():
    with get_connection() as connection:
        connection.execute("DELETE FROM calculation_history")
