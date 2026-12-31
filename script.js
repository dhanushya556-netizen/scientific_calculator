
// ==========================================
// NOVA 2.0 - SCIENTIFIC MATHS TOOLKIT
// ==========================================

const display = document.getElementById("display");
const statusText = document.getElementById("status");
const steps = document.getElementById("steps");

let angleMode = "DEG";
let lastAnswer = 0;
let history = [];
let voiceRecognition = null;
let memoryValue = Number(localStorage.getItem("novaMemory") || 0);
if (!Number.isFinite(memoryValue)) memoryValue = 0;
let secondFunctionActive = false;

// ==========================================
// 1. SAFE MATHEMATICAL EXPRESSION PARSER
// No eval() or Function()
// ==========================================

function tokenize(expression) {
    const tokens = [];
    let i = 0;

    while (i < expression.length) {
        const remaining = expression.slice(i);

        if (/^\s+/.test(remaining)) {
            i += remaining.match(/^\s+/)[0].length;
            continue;
        }

        const number = remaining.match(/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i);

        if (number) {
            tokens.push({ type: "number", value: Number(number[0]) });
            i += number[0].length;
            continue;
        }

        const identifier = remaining.match(/^[a-zA-Z]+/);

        if (identifier) {
            tokens.push({
                type: "identifier",
                value: identifier[0].toLowerCase()
            });
            i += identifier[0].length;
            continue;
        }

        const char = expression[i];

        if ("+-*/^()%!".includes(char)) {
            tokens.push({ type: "operator", value: char });
            i++;
            continue;
        }

        throw new Error("Invalid character: " + char);
    }

    return tokens;
}

function parseExpression(expression, xValue = null) {
    const tokens = tokenize(expression);
    let position = 0;

    function peek() {
        return tokens[position];
    }

    function consume(value) {
        if (peek() && peek().value === value) {
            position++;
            return true;
        }
        return false;
    }

    function expressionRule() {
        let value = term();

        while (peek() && (peek().value === "+" || peek().value === "-")) {
            const operator = tokens[position++].value;
            const right = term();

            value = operator === "+"
                ? value + right
                : value - right;
        }

        return value;
    }

    function term() {
        let value = unary();

        while (peek() && ["*", "/"].includes(peek().value)) {
            const operator = tokens[position++].value;
            const right = unary();

            if (operator === "/" && right === 0) {
                throw new Error("Cannot divide by zero");
            }

            value = operator === "*"
                ? value * right
                : value / right;
        }

        return value;
    }

    function unary() {
        if (consume("+")) return unary();
        if (consume("-")) return -unary();
        return power();
    }

    function power() {
        let value = postfix();

        if (consume("^")) {
            value = Math.pow(value, unary());
        }

        return value;
    }

    function postfix() {
        let value = primary();

        while (peek() && (peek().value === "!" || peek().value === "%")) {
            const operator = tokens[position++].value;

            if (operator === "!") {
                value = factorial(value);
            } else {
                value = value / 100;
            }
        }

        return value;
    }

    function primary() {
        const token = peek();

        if (!token) {
            throw new Error("Incomplete expression");
        }

        if (token.type === "number") {
            position++;
            return token.value;
        }

        if (consume("(")) {
            const value = expressionRule();

            if (!consume(")")) {
                throw new Error("Missing closing bracket");
            }

            return value;
        }

        if (token.type === "identifier") {
            position++;

            const name = token.value;

            if (name === "pi") return Math.PI;
            if (name === "e") return Math.E;

            if (name === "x") {
                if (xValue === null) {
                    throw new Error("x is only available in Graph Plotter");
                }
                return xValue;
            }

            const functions = [
                "sin", "cos", "tan",
                "asin", "acos", "atan",
                "sqrt", "cbrt", "log",
                "ln", "abs", "fact"
            ];

            if (!functions.includes(name)) {
                throw new Error("Unknown function: " + name);
            }

            if (!consume("(")) {
                throw new Error("Use " + name + "(value)");
            }

            const argument = expressionRule();

            if (!consume(")")) {
                throw new Error("Missing closing bracket");
            }

            return applyMathFunction(name, argument);
        }

        throw new Error("Invalid expression");
    }

    const result = expressionRule();

    if (position !== tokens.length) {
        throw new Error("Invalid expression");
    }

    if (!Number.isFinite(result)) {
        throw new Error("Result is not a finite number");
    }

    return result;
}

function applyMathFunction(name, value) {
    const radians = angleMode === "DEG"
        ? value * Math.PI / 180
        : value;

    switch (name) {
        case "sin": return Math.sin(radians);
        case "cos": return Math.cos(radians);
        case "tan":
            if (Math.abs(Math.cos(radians)) < 1e-12) {
                throw new Error("Tangent is undefined here");
            }
            return Math.tan(radians);

        case "asin":
            if (value < -1 || value > 1) {
                throw new Error("asin requires a value from -1 to 1");
            }
            return angleMode === "DEG"
                ? Math.asin(value) * 180 / Math.PI
                : Math.asin(value);

        case "acos":
            if (value < -1 || value > 1) {
                throw new Error("acos requires a value from -1 to 1");
            }
            return angleMode === "DEG"
                ? Math.acos(value) * 180 / Math.PI
                : Math.acos(value);

        case "atan": {
            const result = Math.atan(value);
            return angleMode === "DEG"
                ? result * 180 / Math.PI
                : result;
        }

        case "sqrt":
            if (value < 0) throw new Error("Negative square root");
            return Math.sqrt(value);

        case "cbrt": return Math.cbrt(value);

        case "log":
            if (value <= 0) throw new Error("log requires a positive value");
            return Math.log10(value);

        case "ln":
            if (value <= 0) throw new Error("ln requires a positive value");
            return Math.log(value);

        case "abs": return Math.abs(value);
        case "fact": return factorial(value);
    }
}

function factorial(number) {
    if (!Number.isInteger(number) || number < 0) {
        throw new Error("Factorial requires a non-negative integer");
    }

    if (number > 170) {
        throw new Error("Number is too large for factorial");
    }

    let result = 1;

    for (let i = 2; i <= number; i++) {
        result *= i;
    }

    return result;
}

function formatNumber(number) {
    if (!Number.isFinite(number)) return "Error";

    if (Math.abs(number) < 1e-12) return "0";

    return Number(number.toPrecision(12)).toString();
}

// ==========================================
// 2. CALCULATOR BUTTONS
// ==========================================

document.querySelectorAll(".buttons button").forEach(button => {
    button.addEventListener("click", () => {
        const value = button.dataset.value;

        if (!value) return;

        if (value === "MC") { memoryValue = 0; localStorage.setItem("novaMemory", "0"); statusText.textContent = "Memory cleared"; return; }
        if (value === "MR") { display.value += String(memoryValue); statusText.textContent = "Memory recalled"; return; }
        if (value === "M+") { const v = display.value.trim() ? parseExpression(display.value) : lastAnswer; memoryValue += v; localStorage.setItem("novaMemory", String(memoryValue)); statusText.textContent = "Added to memory: " + formatNumber(memoryValue); return; }
        if (value === "M-") { const v = display.value.trim() ? parseExpression(display.value) : lastAnswer; memoryValue -= v; localStorage.setItem("novaMemory", String(memoryValue)); statusText.textContent = "Subtracted from memory: " + formatNumber(memoryValue); return; }

        if (value === "C") {
            display.value = "";
            statusText.textContent = "Cleared";
            steps.textContent = "Your calculation steps will appear here.";
            return;
        }

        if (value === "DEL") {
            display.value = display.value.slice(0, -1);
            return;
        }

        if (value === "=") {
            calculate();
            return;
        }

        if (value === "ANS") {
            display.value += String(lastAnswer);
            return;
        }

        if (value === "±") {
            if (display.value.trim()) {
                display.value = "-(" + display.value + ")";
            } else {
                display.value = "-";
            }
            return;
        }

        display.value += value;
        display.focus();
    });
});

function calculate() {
    const expression = display.value.trim();

    if (!expression) return;

    try {
        const result = parseExpression(expression);
        const formatted = formatNumber(result);

        lastAnswer = result;

        steps.textContent =
            "Expression: " + expression +
            "\n\nResult: " + formatted;

        display.value = formatted;
        statusText.textContent = "Calculation successful";

        addHistory(expression, formatted);

    } catch (error) {
        statusText.textContent = error.message;
        steps.textContent = "Please check your expression.";
    }
}

// ==========================================
// 3. KEYBOARD SUPPORT
// ==========================================

display.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        event.preventDefault();
        calculate();
    }

    if (event.key === "Escape") {
        display.value = "";
        statusText.textContent = "Cleared";
    }
});

// ==========================================
// 4. DEG / RAD MODE
// ==========================================

document.getElementById("angleMode").addEventListener("click", event => {
    angleMode = angleMode === "DEG" ? "RAD" : "DEG";
    event.currentTarget.textContent = angleMode;
    statusText.textContent = "Angle mode: " + angleMode;
});

// ==========================================
// 5. CALCULATION HISTORY
// ==========================================

function loadHistory() {
    try {
        history = JSON.parse(
            localStorage.getItem("neonCalculatorHistory") || "[]"
        );

        if (!Array.isArray(history)) history = [];
    } catch {
        history = [];
    }

    renderHistory();
}

function addHistory(expression, result) {
    history.unshift({
        expression,
        result,
        date: new Date().toLocaleString()
    });

    history = history.slice(0, 30);

    try {
        localStorage.setItem(
            "neonCalculatorHistory",
            JSON.stringify(history)
        );
    } catch {
        statusText.textContent = "History could not be saved";
    }

    renderHistory();
}

function renderHistory() {
    const historyList = document.getElementById("historyList");
    historyList.replaceChildren();

    if (!history.length) {
        historyList.textContent = "No calculations yet.";
        return;
    }

    history.forEach(item => {
        const entry = document.createElement("div");
        entry.className = "history-item";

        const expression = document.createElement("div");
        expression.textContent = item.expression;

        const result = document.createElement("strong");
        result.textContent = "= " + item.result;

        const date = document.createElement("small");
        date.textContent = item.date || "";
        const copy = document.createElement("button");
        copy.type = "button";
        copy.className = "history-copy";
        copy.textContent = "Copy";
        copy.addEventListener("click", async event => {
            event.stopPropagation();
            const text = item.expression + " = " + item.result;
            try { await navigator.clipboard.writeText(text); statusText.textContent = "History copied"; }
            catch { statusText.textContent = "Copy unavailable in this browser"; }
        });
        entry.append(expression, result, date, copy);

        entry.addEventListener("click", () => {
            display.value = item.expression;
        });

        historyList.appendChild(entry);
    });
}

document.getElementById("historyToggle").addEventListener("click", () => {
    document.getElementById("historyPanel").classList.toggle("hidden");
});

document.getElementById("clearHistory").addEventListener("click", () => {
    history = [];
    localStorage.removeItem("neonCalculatorHistory");
    renderHistory();
});

// ==========================================
// 6. VOICE INPUT
// ==========================================

document.getElementById("voiceButton").addEventListener("click", () => {
    const SpeechRecognition =
        window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        statusText.textContent = "Voice input is not supported in this browser";
        return;
    }

    if (voiceRecognition) {
        voiceRecognition.stop();
    }

    voiceRecognition = new SpeechRecognition();
    voiceRecognition.lang = "en-IN";
    voiceRecognition.interimResults = false;

    statusText.textContent = "Listening...";

    voiceRecognition.onresult = event => {
        display.value += event.results[0][0].transcript
            .toLowerCase()
            .replace(/plus/g, "+")
            .replace(/minus/g, "-")
            .replace(/times|multiplied by/g, "*")
            .replace(/divided by/g, "/");

        statusText.textContent = "Voice input received";
    };

    voiceRecognition.onerror = () => {
        statusText.textContent = "Voice input failed";
    };

    voiceRecognition.start();
});

// ==========================================
// 7. TOOL NAVIGATION
// ==========================================

document.querySelectorAll(".nav-btn").forEach(button => {
    button.addEventListener("click", () => {
        document.querySelectorAll(".nav-btn").forEach(btn => {
            btn.classList.remove("active");
        });

        document.querySelectorAll(".tool-section").forEach(section => {
            section.classList.remove("active");
        });

        button.classList.add("active");

        document.getElementById(button.dataset.tool)
            .classList.add("active");
    });
});

// ==========================================
// SECOND FUNCTION TOGGLE
// ==========================================
const secondFunctionButton = document.getElementById("secondFunction");
const secondFunctionPairs = [
    ["sin(", "asin("], ["cos(", "acos("], ["tan(", "atan("],
    ["sqrt(", "cbrt("], ["log(", "ln("], ["^2", "^3"]
];
secondFunctionButton.addEventListener("click", () => {
    secondFunctionActive = !secondFunctionActive;
    secondFunctionButton.classList.toggle("active", secondFunctionActive);
    document.querySelectorAll(".buttons button[data-value]").forEach(button => {
        const pair = secondFunctionPairs.find(p => p.includes(button.dataset.value));
        if (!pair) return;
        const current = button.dataset.value;
        const next = pair[0] === current ? pair[1] : pair[0];
        button.dataset.value = next;
        const labels = {"sin(":"sin", "asin(":"sin⁻¹", "cos(":"cos", "acos(":"cos⁻¹", "tan(":"tan", "atan(":"tan⁻¹", "sqrt(":"√", "cbrt(":"∛", "log(":"log", "ln(":"ln", "^2":"x²", "^3":"x³"};
        button.textContent = labels[next];
    });
    statusText.textContent = secondFunctionActive ? "Second functions enabled" : "Primary functions enabled";
});

// ==========================================
// 8. THEME TOGGLE
// ==========================================

const themeToggle = document.getElementById("themeToggle");

function updateThemeButton() {
    themeToggle.textContent =
        document.body.classList.contains("light-theme")
            ? "🌙"
            : "☀️";
}

themeToggle.addEventListener("click", () => {
    document.body.classList.toggle("light-theme");

    localStorage.setItem(
        "novaTheme",
        document.body.classList.contains("light-theme")
            ? "light"
            : "dark"
    );

    updateThemeButton();
});

if (localStorage.getItem("novaTheme") === "light") {
    document.body.classList.add("light-theme");
}

updateThemeButton();

// ==========================================
// 9. GRAPH PLOTTER
// ==========================================

const graphCanvas = document.getElementById("graphCanvas");
const ctx = graphCanvas.getContext("2d");

function drawGraph() {
    const width = graphCanvas.width;
    const height = graphCanvas.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const scale = 35;

    ctx.clearRect(0, 0, width, height);

    // Grid
    ctx.strokeStyle = "#e5e0eb";
    ctx.lineWidth = 1;

    for (let x = 0; x <= width; x += scale) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
    }

    for (let y = 0; y <= height; y += scale) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
    }

    // Axes
    ctx.strokeStyle = "#777";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(centerX, 0);
    ctx.lineTo(centerX, height);
    ctx.moveTo(0, centerY);
    ctx.lineTo(width, centerY);
    ctx.stroke();

    return { width, height, centerX, centerY, scale };
}

document.getElementById("plotGraph").addEventListener("click", () => {
    const expression =
        document.getElementById("graphExpression").value.trim();

    const graphStatus = document.getElementById("graphStatus");

    if (!expression) {
        graphStatus.textContent = "Please enter a function.";
        return;
    }

    const graph = drawGraph();

    ctx.beginPath();
    ctx.strokeStyle = "#a855f7";
    ctx.lineWidth = 3;

    let drawing = false;

    for (let pixelX = 0; pixelX <= graph.width; pixelX++) {
        const x = (pixelX - graph.centerX) / graph.scale;

        try {
            const y = parseExpression(expression, x);
            const pixelY = graph.centerY - y * graph.scale;

            if (!Number.isFinite(pixelY) || Math.abs(pixelY) > 5000) {
                drawing = false;
                continue;
            }

            if (!drawing) {
                ctx.moveTo(pixelX, pixelY);
                drawing = true;
            } else {
                ctx.lineTo(pixelX, pixelY);
            }
        } catch {
            drawing = false;
        }
    }

    ctx.stroke();
    graphStatus.textContent = "Graph plotted: f(x) = " + expression;
});

document.getElementById("clearGraph").addEventListener("click", () => {
    drawGraph();
    document.getElementById("graphExpression").value = "";
    document.getElementById("graphStatus").textContent = "Graph cleared.";
});

drawGraph();

// ==========================================
// 10. QUADRATIC EQUATION SOLVER
// ==========================================

document.getElementById("solveEquation").addEventListener("click", () => {
    const a = Number(document.getElementById("coefficientA").value);
    const b = Number(document.getElementById("coefficientB").value);
    const c = Number(document.getElementById("coefficientC").value);

    const result = document.getElementById("equationResult");

    if (
        document.getElementById("coefficientA").value === "" ||
        document.getElementById("coefficientB").value === "" ||
        document.getElementById("coefficientC").value === ""
    ) {
        result.textContent = "Please enter all three coefficients.";
        return;
    }

    if (![a, b, c].every(Number.isFinite)) {
        result.textContent = "Please enter valid numbers.";
        return;
    }

    if (a === 0) {
        result.textContent = "Coefficient a cannot be zero for a quadratic equation.";
        return;
    }

    const discriminant = b * b - 4 * a * c;

    let output = "Discriminant = " + formatNumber(discriminant) + "\n";

    if (discriminant > 0) {
        const root1 = (-b + Math.sqrt(discriminant)) / (2 * a);
        const root2 = (-b - Math.sqrt(discriminant)) / (2 * a);

        output += "Two real and distinct roots\n";
        output += "Root 1 = " + formatNumber(root1) + "\n";
        output += "Root 2 = " + formatNumber(root2);
    } else if (discriminant === 0) {
        const root = -b / (2 * a);

        output += "Two equal real roots\n";
        output += "Root = " + formatNumber(root);
    } else {
        const real = -b / (2 * a);
        const imaginary = Math.sqrt(-discriminant) / (2 * a);

        output += "Two complex roots\n";
        output += formatNumber(real) + " + " +
            formatNumber(Math.abs(imaginary)) + "i\n";

        output += formatNumber(real) + " - " +
            formatNumber(Math.abs(imaginary)) + "i";
    }

    result.textContent = output;
});

// ==========================================
// 11. MATRIX CALCULATOR
// ==========================================

function readMatrix(prefix) {
    const ids = prefix === "a"
        ? ["a11", "a12", "a21", "a22"]
        : ["b11", "b12", "b21", "b22"];

    const values = ids.map(id => {
        const input = document.getElementById(id);

        if (input.value.trim() === "") {
            throw new Error("Please fill all matrix values.");
        }

        const value = Number(input.value);

        if (!Number.isFinite(value)) {
            throw new Error("Invalid matrix value.");
        }

        return value;
    });

    return [
        [values[0], values[1]],
        [values[2], values[3]]
    ];
}

function determinant(matrix) {
    return matrix[0][0] * matrix[1][1] -
        matrix[0][1] * matrix[1][0];
}

function transpose(matrix) {
    return [
        [matrix[0][0], matrix[1][0]],
        [matrix[0][1], matrix[1][1]]
    ];
}

function inverse(matrix) {
    const det = determinant(matrix);

    if (det === 0) {
        throw new Error("Inverse does not exist because determinant is zero.");
    }

    return [
        [matrix[1][1] / det, -matrix[0][1] / det],
        [-matrix[1][0] / det, matrix[0][0] / det]
    ];
}

function matrixAdd(a, b) {
    return a.map((row, i) =>
        row.map((value, j) => value + b[i][j])
    );
}

function matrixSubtract(a, b) {
    return a.map((row, i) =>
        row.map((value, j) => value - b[i][j])
    );
}

function matrixMultiply(a, b) {
    return [
        [
            a[0][0] * b[0][0] + a[0][1] * b[1][0],
            a[0][0] * b[0][1] + a[0][1] * b[1][1]
        ],
        [
            a[1][0] * b[0][0] + a[1][1] * b[1][0],
            a[1][0] * b[0][1] + a[1][1] * b[1][1]
        ]
    ];
}

function formatMatrix(matrix) {
    return matrix.map(row =>
        "[ " + row.map(formatNumber).join("    ") + " ]"
    ).join("\n");
}

document.getElementById("calculateMatrix").addEventListener("click", () => {
    const output = document.getElementById("matrixResult");

    try {
        const a = readMatrix("a");
        const b = readMatrix("b");

        const operation =
            document.getElementById("matrixOperation").value;

        let result;

        switch (operation) {
            case "add":
                result = formatMatrix(matrixAdd(a, b));
                break;

            case "subtract":
                result = formatMatrix(matrixSubtract(a, b));
                break;

            case "multiply":
                result = formatMatrix(matrixMultiply(a, b));
                break;

            case "detA":
                result = "Determinant of A = " + formatNumber(determinant(a));
                break;

            case "detB":
                result = "Determinant of B = " + formatNumber(determinant(b));
                break;

            case "transposeA":
                result = formatMatrix(transpose(a));
                break;

            case "transposeB":
                result = formatMatrix(transpose(b));
                break;

            case "inverseA":
                result = formatMatrix(inverse(a));
                break;

            case "inverseB":
                result = formatMatrix(inverse(b));
                break;
        }

        output.textContent = result;

    } catch (error) {
        output.textContent = error.message;
    }
});

// ==========================================
// 12. STATISTICS CALCULATOR
// ==========================================

document.getElementById("calculateStatistics").addEventListener("click", () => {
    const input = document.getElementById("statisticsInput").value.trim();
    const output = document.getElementById("statisticsResult");

    if (!input) {
        output.textContent = "Please enter your data.";
        return;
    }

    const numbers = input.split(",").map(value => value.trim());

    if (numbers.some(value => value === "")) {
        output.textContent = "Please enter valid comma-separated numbers.";
        return;
    }

    const values = numbers.map(Number);

    if (!values.every(Number.isFinite)) {
        output.textContent = "Invalid data. Enter numbers separated by commas.";
        return;
    }

    const sorted = [...values].sort((a, b) => a - b);
    const count = values.length;

    const sum = values.reduce((total, value) => total + value, 0);
    const mean = sum / count;

    const median = count % 2 === 0
        ? (sorted[count / 2 - 1] + sorted[count / 2]) / 2
        : sorted[Math.floor(count / 2)];

    const frequencies = new Map();

    values.forEach(value => {
        frequencies.set(value, (frequencies.get(value) || 0) + 1);
    });

    const highestFrequency = Math.max(...frequencies.values());

    const modes = [...frequencies.entries()]
        .filter(([, frequency]) => frequency === highestFrequency)
        .map(([value]) => value);

    const mode = highestFrequency === 1
        ? "No mode"
        : modes.map(formatNumber).join(", ");

    const minimum = sorted[0];
    const maximum = sorted[count - 1];
    const range = maximum - minimum;

    const variance = values.reduce(
        (total, value) => total + Math.pow(value - mean, 2),
        0
    ) / count;

    const standardDeviation = Math.sqrt(variance);

    output.textContent =
        "Count: " + count +
        "\nSum: " + formatNumber(sum) +
        "\nMean: " + formatNumber(mean) +
        "\nMedian: " + formatNumber(median) +
        "\nMode: " + mode +
        "\nMinimum: " + formatNumber(minimum) +
        "\nMaximum: " + formatNumber(maximum) +
        "\nRange: " + formatNumber(range) +
        "\nVariance: " + formatNumber(variance) +
        "\nStandard Deviation: " + formatNumber(standardDeviation);
});

// ==========================================
// 13. UNIT CONVERTER
// ==========================================

const unitOptions = {
    length: {
        m: 1,
        km: 1000,
        cm: 0.01,
        mm: 0.001,
        mile: 1609.344,
        foot: 0.3048,
        inch: 0.0254
    },

    weight: {
        kg: 1,
        g: 0.001,
        mg: 0.000001,
        tonne: 1000,
        pound: 0.45359237
    },

    time: {
        second: 1,
        minute: 60,
        hour: 3600,
        day: 86400
    },

    temperature: {
        Celsius: "C",
        Fahrenheit: "F",
        Kelvin: "K"
    }
};

const categorySelect = document.getElementById("conversionCategory");
const fromUnit = document.getElementById("fromUnit");
const toUnit = document.getElementById("toUnit");

function updateUnitOptions() {
    const category = categorySelect.value;
    const units = Object.keys(unitOptions[category]);

    fromUnit.replaceChildren();
    toUnit.replaceChildren();

    units.forEach(unit => {
        fromUnit.add(new Option(unit, unit));
        toUnit.add(new Option(unit, unit));
    });

    if (units.length > 1) {
        toUnit.selectedIndex = 1;
    }
}

categorySelect.addEventListener("change", updateUnitOptions);

function convertTemperature(value, from, to) {
    let celsius;

    if (from === "Celsius") {
        celsius = value;
    } else if (from === "Fahrenheit") {
        celsius = (value - 32) * 5 / 9;
    } else {
        celsius = value - 273.15;
    }

    if (to === "Celsius") return celsius;
    if (to === "Fahrenheit") return celsius * 9 / 5 + 32;
    return celsius + 273.15;
}

document.getElementById("convertUnit").addEventListener("click", () => {
    const category = categorySelect.value;
    const valueInput = document.getElementById("conversionValue");
    const output = document.getElementById("conversionResult");

    if (valueInput.value.trim() === "") {
        output.textContent = "Please enter a value.";
        return;
    }

    const value = Number(valueInput.value);
    const from = fromUnit.value;
    const to = toUnit.value;

    if (!Number.isFinite(value)) {
        output.textContent = "Please enter a valid number.";
        return;
    }

    let result;

    if (category === "temperature") {
        result = convertTemperature(value, from, to);
    } else {
        result = value *
            unitOptions[category][from] /
            unitOptions[category][to];
    }

    output.textContent =
        formatNumber(value) + " " + from +
        " = " + formatNumber(result) + " " + to;
});

// ==========================================
// 14. INITIAL SETUP
// ==========================================

loadHistory();
updateUnitOptions();

statusText.textContent = "NOVA 2.0 Ready";

console.log("NOVA 2.0 Scientific Maths Toolkit loaded successfully!");
