
const display = document.getElementById("display");
const statusText = document.getElementById("status");
const stepsText = document.getElementById("steps");
const historyList = document.getElementById("historyList");
const historyPanel = document.getElementById("historyPanel");

let expression = "";
let angleMode = "DEG";
let historyItems = [];

function updateDisplay() {
    display.value = expression;
}

function formatNumber(value) {
    if (!Number.isFinite(value)) throw new Error("Math error");
    return String(Number(value.toPrecision(12)));
}

function factorial(n) {
    if (!Number.isInteger(n) || n < 0 || n > 170) {
        throw new Error("Factorial requires an integer from 0 to 170");
    }

    let result = 1;
    for (let i = 2; i <= n; i++) result *= i;
    return result;
}

// Safe parser: does not use eval() or Function().
function calculateExpression(input) {
    const tokens = input.match(
        /(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|pi|sqrt|sin|cos|tan|asin|acos|atan|log|ln|fact|abs|e|[()+\-*/^!]/gi
    );

    if (!tokens || tokens.join("").toLowerCase() !== input.replace(/\s+/g, "").toLowerCase()) {
        throw new Error("Invalid expression");
    }

    let pos = 0;
    const peek = () => tokens[pos];
    const take = () => tokens[pos++];

    function primary() {
        const token = take();
        if (token === undefined) throw new Error("Incomplete expression");

        if (token === "(") {
            const value = addSub();
            if (take() !== ")") throw new Error("Missing closing bracket");
            return value;
        }

        if (/^(?:\d|\.)/.test(token)) return Number(token);

        const name = token.toLowerCase();
        if (name === "pi") return Math.PI;
        if (name === "e") return Math.E;

        if (["sqrt", "sin", "cos", "tan", "asin", "acos", "atan",
             "log", "ln", "fact", "abs"].includes(name)) {
            let value;
            if (peek() === "(") {
                take();
                value = addSub();
                if (take() !== ")") throw new Error("Missing closing bracket");
            } else {
                value = primary();
            }

            switch (name) {
                case "sqrt": return Math.sqrt(value);
                case "sin": return Math.sin(angleMode === "DEG" ? value * Math.PI / 180 : value);
                case "cos": return Math.cos(angleMode === "DEG" ? value * Math.PI / 180 : value);
                case "tan": return Math.tan(angleMode === "DEG" ? value * Math.PI / 180 : value);
                case "asin": return angleMode === "DEG" ? Math.asin(value) * 180 / Math.PI : Math.asin(value);
                case "acos": return angleMode === "DEG" ? Math.acos(value) * 180 / Math.PI : Math.acos(value);
                case "atan": return angleMode === "DEG" ? Math.atan(value) * 180 / Math.PI : Math.atan(value);
                case "log": return Math.log10(value);
                case "ln": return Math.log(value);
                case "fact": return factorial(value);
                case "abs": return Math.abs(value);
            }
        }

        throw new Error("Unknown value: " + token);
    }

    function postfix() {
        let value = primary();
        while (peek() === "!") {
            take();
            value = factorial(value);
        }
        return value;
    }

    function power() {
        let value = postfix();
        if (peek() === "^") {
            take();
            value = value ** unary();
        }
        return value;
    }

    function unary() {
        if (peek() === "+") {
            take();
            return unary();
        }
        if (peek() === "-") {
            take();
            return -unary();
        }
        return power();
    }

    function multiplyDivide() {
        let value = unary();
        while (["*", "/"].includes(peek())) {
            const op = take();
            const right = unary();
            value = op === "*" ? value * right : value / right;
        }
        return value;
    }

    function addSub() {
        let value = multiplyDivide();
        while (peek() === "+" || peek() === "-") {
            const op = take();
            const right = multiplyDivide();
            value = op === "+" ? value + right : value - right;
        }
        return value;
    }

    const result = addSub();
    if (pos !== tokens.length || !Number.isFinite(result)) {
        throw new Error("Invalid expression or math error");
    }
    return result;
}

function normalizeInput(text) {
    return text
        .replace(/×/g, "*")
        .replace(/÷/g, "/")
        .replace(/−/g, "-")
        .replace(/π/g, "pi");
}

function renderHistory() {
    historyList.replaceChildren();

    if (historyItems.length === 0) {
        const empty = document.createElement("li");
        empty.className = "empty-history";
        empty.textContent = "Your calculations will appear here.";
        historyList.appendChild(empty);
        return;
    }

    historyItems.forEach(item => {
        const li = document.createElement("li");
        li.textContent = `${item.expression} = ${item.result}`;
        li.title = "Click to reuse this result";
        li.addEventListener("click", () => {
            expression = String(item.result);
            updateDisplay();
            statusText.textContent = "History result restored";
        });
        historyList.appendChild(li);
    });
}

function saveHistory(original, result) {
    historyItems.unshift({ expression: original, result });
    historyItems = historyItems.slice(0, 30);
    renderHistory();

    try {
        localStorage.setItem("neonCalculatorHistory", JSON.stringify(historyItems));
    } catch {
        // History remains available during this page session.
    }
}

function calculate() {
    if (!expression.trim()) return;

    const original = expression;

    try {
        const result = formatNumber(
            calculateExpression(normalizeInput(expression))
        );

        expression = result;
        updateDisplay();
        statusText.textContent = "Calculation successful";
        stepsText.textContent =
            `Expression: ${original}. Angle mode: ${angleMode}. ` +
            `The expression was evaluated according to mathematical operator precedence. ` +
            `Final result: ${result}.`;

        saveHistory(original, result);
    } catch (error) {
        display.value = "Error";
        statusText.textContent = error.message;
        expression = "";
    }
}

function applyFunction(fn) {
    if (!expression.trim()) {
        statusText.textContent = "Enter a number first";
        return;
    }

    const original = expression;

    try {
        const value = calculateExpression(normalizeInput(expression));
        let result;

        switch (fn) {
            case "sin": result = Math.sin(angleMode === "DEG" ? value * Math.PI / 180 : value); break;
            case "cos": result = Math.cos(angleMode === "DEG" ? value * Math.PI / 180 : value); break;
            case "tan": result = Math.tan(angleMode === "DEG" ? value * Math.PI / 180 : value); break;
            case "asin": result = angleMode === "DEG" ? Math.asin(value) * 180 / Math.PI : Math.asin(value); break;
            case "acos": result = angleMode === "DEG" ? Math.acos(value) * 180 / Math.PI : Math.acos(value); break;
            case "atan": result = angleMode === "DEG" ? Math.atan(value) * 180 / Math.PI : Math.atan(value); break;
            case "sqrt": result = Math.sqrt(value); break;
            case "log": result = Math.log10(value); break;
            case "ln": result = Math.log(value); break;
            case "square": result = value ** 2; break;
            case "factorial": result = factorial(value); break;
            default: return;
        }

        result = formatNumber(result);
        expression = result;
        updateDisplay();
        statusText.textContent = `${fn} calculated successfully`;
        stepsText.textContent =
            `Applied ${fn} to ${original}. Angle mode: ${angleMode}. Result: ${result}.`;
        saveHistory(`${fn}(${original})`, result);
    } catch (error) {
        display.value = "Error";
        statusText.textContent = error.message;
        expression = "";
    }
}

document.querySelectorAll(".buttons button").forEach(button => {
    button.addEventListener("click", () => {
        const value = button.dataset.value;
        const action = button.dataset.action;
        const fn = button.dataset.function;

        if (action === "clear") {
            expression = "";
            updateDisplay();
            statusText.textContent = "Cleared";
            return;
        }

        if (action === "delete") {
            expression = expression.slice(0, -1);
            updateDisplay();
            return;
        }

        if (action === "equals") {
            calculate();
            return;
        }

        if (action === "sign") {
            if (expression) expression = `-(${expression})`;
            updateDisplay();
            return;
        }

        if (fn) {
            applyFunction(fn);
            return;
        }

        if (value !== undefined) {
            expression += value;
            updateDisplay();
            statusText.textContent = "Ready to calculate";
        }
    });
});

// Angle mode
document.getElementById("angleMode").addEventListener("click", event => {
    angleMode = angleMode === "DEG" ? "RAD" : "DEG";
    event.currentTarget.textContent = angleMode;
    statusText.textContent = `Angle mode: ${angleMode}`;
});

// History panel
document.getElementById("historyToggle").addEventListener("click", () => {
    historyPanel.hidden = !historyPanel.hidden;
});

document.getElementById("clearHistory").addEventListener("click", () => {
    historyItems = [];
    renderHistory();
    try {
        localStorage.removeItem("neonCalculatorHistory");
    } catch {}
});

try {
    const saved = JSON.parse(localStorage.getItem("neonCalculatorHistory") || "[]");
    if (Array.isArray(saved)) {
        historyItems = saved.filter(item =>
            item && typeof item.expression === "string" &&
            typeof item.result === "string"
        ).slice(0, 30);
    }
} catch {
    historyItems = [];
}
renderHistory();

// Voice input: requires browser support and microphone permission.
document.getElementById("voiceButton").addEventListener("click", () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        statusText.textContent = "Voice input is not supported here. Try Chrome.";
        return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    statusText.textContent = "Listening… say a calculation";

    recognition.onresult = event => {
        let spoken = event.results[0][0].transcript.toLowerCase();

        spoken = spoken
            .replace(/multiplied by|times/g, "*")
            .replace(/divided by/g, "/")
            .replace(/plus/g, "+")
            .replace(/minus/g, "-")
            .replace(/point/g, ".")
            .replace(/power of/g, "^")
            .replace(/[^0-9a-z.+*/^()\- ]/g, "")
            .replace(/\s+/g, "");

        expression = spoken;
        updateDisplay();
        statusText.textContent = "Voice captured. Press = to calculate.";
    };

    recognition.onerror = () => {
        statusText.textContent = "Voice input failed. Check microphone permission.";
    };

    recognition.start();
});
