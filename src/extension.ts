import * as vscode from 'vscode';
import { spawn } from 'child_process';
import * as path from 'path';

export function activate(context: vscode.ExtensionContext) {
    let disposable = vscode.commands.registerCommand('algolens.visualize', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showErrorMessage('AlgoLens: Open a Python file first.');
            return;
        }

        const sourceCode = editor.document.getText();
        const panel = vscode.window.createWebviewPanel(
            'algoLensView',
            'AlgoLens: Interactive Chalkboard Trace',
            vscode.ViewColumn.Beside,
            { enableScripts: true, retainContextWhenHidden: true }
        );

        panel.webview.html = getWebviewContent();

        const scriptPath = path.join(context.extensionPath, 'python_engine', 'main.py');
        const pyProcess = spawn('python', [scriptPath]);

        let rawOutput = '';
        let errorOutput = '';

        pyProcess.stdout.on('data', (data: any) => { rawOutput += data.toString(); });
        pyProcess.stderr.on('data', (data: any) => { errorOutput += data.toString(); });

        pyProcess.on('close', (code: number | null) => {
            if (code === 0 && rawOutput.trim()) {
                try {
                    const events = JSON.parse(rawOutput);
                    panel.webview.postMessage({
                        command: 'init',
                        events: events,
                        sourceCode: sourceCode
                    });
                } catch (e) {
                    vscode.window.showErrorMessage('AlgoLens: Could not parse execution trace output.');
                }
            } else {
                vscode.window.showErrorMessage(`AlgoLens: Execution failed. ${errorOutput}`);
            }
        });

        pyProcess.stdin.write(sourceCode);
        pyProcess.stdin.end();
    });

    context.subscriptions.push(disposable);
}

function getWebviewContent(): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        :root {
            --bg-editor: var(--vscode-editor-background, #1e1e1e);
            --bg-panel: var(--vscode-editorWidget-background, #252526);
            --border: var(--vscode-widget-border, #333333);
            --text-main: var(--vscode-editor-foreground, #d4d4d4);
            --text-dim: var(--vscode-descriptionForeground, #858585);
            --code-font: var(--vscode-editor-font-family, 'Fira Code', 'Consolas', monospace);

            --accent-blue: #38bdf8;
            --accent-pink: #f43f5e;
            --accent-green: #10b981;
            --accent-amber: #f59e0b;
            --accent-purple: #a855f7;
        }

        * { box-sizing: border-box; margin: 0; padding: 0; }

        body {
            font-family: var(--vscode-font-family, -apple-system, sans-serif);
            background: var(--bg-editor);
            color: var(--text-main);
            height: 100vh;
            display: flex;
            flex-direction: column;
            overflow: hidden;
        }

        header {
            padding: 10px 18px;
            background: var(--bg-panel);
            border-bottom: 1px solid var(--border);
            display: flex;
            align-items: center;
            justify-content: space-between;
        }

        .title-group h2 {
            font-size: 13px;
            text-transform: uppercase;
            letter-spacing: 0.08em;
            color: var(--text-dim);
        }

        .step-counter {
            font-size: 13px;
            font-family: var(--code-font);
            font-weight: 600;
        }

        .controls { display: flex; gap: 8px; }

        button {
            background: var(--vscode-button-secondaryBackground, #3f3f46);
            color: var(--vscode-button-secondaryForeground, #ffffff);
            border: 1px solid var(--border);
            padding: 6px 14px;
            border-radius: 4px;
            cursor: pointer;
            font-size: 12px;
            font-weight: 600;
        }

        button:hover { background: var(--vscode-button-secondaryHoverBackground, #52525b); }
        button.primary {
            background: var(--vscode-button-background, #007acc);
            color: var(--vscode-button-foreground, #ffffff);
        }
        button.primary:hover { background: var(--vscode-button-hoverBackground, #0062a3); }

        .workspace {
            display: grid;
            grid-template-columns: 44% 56%;
            flex-grow: 1;
            height: calc(100vh - 56px);
        }

        .code-panel {
            border-right: 1px solid var(--border);
            background: var(--bg-editor);
            overflow-y: auto;
            font-family: var(--code-font);
            font-size: 13px;
            line-height: 22px;
        }

        .code-line {
            display: flex;
            padding: 0 8px;
            white-space: pre;
            position: relative;
        }

        .line-num {
            width: 32px;
            color: var(--text-dim);
            text-align: right;
            margin-right: 14px;
            user-select: none;
            opacity: 0.5;
        }

        .line-text { flex-grow: 1; }

        .code-line.active {
            background: rgba(56, 189, 248, 0.16);
            border-left: 3px solid var(--accent-blue);
        }

        .code-line.active::after {
            content: '◄ Executing';
            position: absolute;
            right: 12px;
            font-size: 11px;
            font-weight: bold;
            color: var(--accent-blue);
        }

        .chalkboard {
            display: flex;
            flex-direction: column;
            padding: 16px 20px;
            gap: 14px;
            overflow-y: auto;
        }

        .teacher-note {
            background: var(--bg-panel);
            border: 1px solid var(--border);
            border-left: 4px solid var(--accent-blue);
            padding: 12px 14px;
            border-radius: 6px;
        }

        .teacher-note.bfs { border-left-color: var(--accent-purple); }
        .teacher-note.mutate { border-left-color: var(--accent-pink); }
        .teacher-note.return { border-left-color: var(--accent-green); }
        .teacher-note.call { border-left-color: var(--accent-amber); }

        .note-title {
            font-size: 11px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            color: var(--text-dim);
            margin-bottom: 5px;
        }

        .note-explanation { font-size: 13px; line-height: 1.5; }

        .panel-box {
            background: var(--bg-panel);
            border: 1px solid var(--border);
            border-radius: 8px;
            padding: 14px 16px;
        }

        .section-label {
            font-size: 11px;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            color: var(--text-dim);
            font-weight: 700;
            margin-bottom: 10px;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }

        /* Call Stack Visuals */
        .stack-list {
            display: flex;
            flex-direction: column;
            gap: 6px;
            max-height: 150px;
            overflow-y: auto;
        }

        .stack-frame {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 6px 10px;
            border-radius: 5px;
            background: rgba(0, 0, 0, 0.25);
            border: 1px solid var(--border);
            font-family: var(--code-font);
            font-size: 12px;
            opacity: 0.72;
        }

        .stack-frame.top-frame {
            opacity: 1;
            border-color: var(--accent-blue);
            background: rgba(56, 189, 248, 0.12);
        }

        .stack-badge {
            font-size: 10px;
            padding: 2px 6px;
            border-radius: 4px;
            background: rgba(255, 255, 255, 0.08);
            color: var(--text-dim);
        }

        .stack-frame.top-frame .stack-badge {
            background: rgba(56, 189, 248, 0.2);
            color: var(--accent-blue);
        }

        .var-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(105px, 1fr));
            gap: 8px;
        }

        .var-card {
            background: rgba(0, 0, 0, 0.3);
            border: 1px solid var(--border);
            padding: 8px 10px;
            border-radius: 6px;
        }

        .var-card.active-ptr {
            border-color: var(--accent-amber);
            box-shadow: 0 0 8px rgba(245, 158, 11, 0.2);
        }

        .var-name { font-size: 11px; color: var(--text-dim); font-family: var(--code-font); }
        .var-val {
            font-size: 14px;
            font-weight: bold;
            font-family: var(--code-font);
            margin-top: 3px;
            color: #fff;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        /* Live Recursion Tree */
        .rtree-wrapper {
            width: 100%;
            overflow-x: auto;
            padding: 8px 0;
            background: rgba(0, 0, 0, 0.22);
            border: 1px solid var(--border);
            border-radius: 6px;
            margin-bottom: 12px;
        }

        .rtree-legend {
            display: flex;
            gap: 14px;
            font-size: 11px;
            color: var(--text-dim);
            padding: 0 12px 6px;
            border-bottom: 1px solid var(--border);
            margin-bottom: 6px;
        }

        .rtree-legend span { display: flex; align-items: center; gap: 5px; }
        .dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
        .dot.blue { background: var(--accent-blue); box-shadow: 0 0 6px var(--accent-blue); }
        .dot.amber { background: var(--accent-amber); }
        .dot.green { background: var(--accent-green); }

        .rtree-edge { fill: none; stroke: #475569; stroke-width: 1.8px; transition: all 0.25s; }
        .rtree-edge.active-path { stroke: var(--accent-blue); stroke-width: 2.8px; }
        .rtree-edge.solved-path { stroke: var(--accent-green); stroke-width: 2px; opacity: 0.7; }

        .rtree-node rect {
            rx: 7px;
            ry: 7px;
            fill: #1e293b;
            stroke: #475569;
            stroke-width: 1.8px;
            transition: all 0.25s;
        }
        .rtree-node.active rect {
            fill: rgba(56, 189, 248, 0.18);
            stroke: var(--accent-blue);
            stroke-width: 2.5px;
            filter: drop-shadow(0 0 8px rgba(56, 189, 248, 0.55));
        }
        .rtree-node.waiting rect {
            fill: rgba(245, 158, 11, 0.1);
            stroke: var(--accent-amber);
            stroke-dasharray: 4 2;
        }
        .rtree-node.solved rect {
            fill: rgba(16, 185, 129, 0.14);
            stroke: var(--accent-green);
        }

        .rtree-title {
            fill: var(--text-dim);
            font-family: var(--code-font);
            font-size: 10px;
            font-weight: 700;
            text-anchor: middle;
        }
        .rtree-node.active .rtree-title { fill: var(--accent-blue); }
        .rtree-node.waiting .rtree-title { fill: var(--accent-amber); }
        .rtree-node.solved .rtree-title { fill: var(--accent-green); }

        .rtree-input {
            fill: #ffffff;
            font-family: var(--code-font);
            font-size: 11px;
            font-weight: 600;
            text-anchor: middle;
        }
        .rtree-output {
            fill: var(--accent-green);
            font-family: var(--code-font);
            font-size: 10.5px;
            font-weight: 700;
            text-anchor: middle;
        }
        .rtree-waiting-txt {
            fill: var(--accent-amber);
            font-family: var(--code-font);
            font-size: 9.5px;
            font-style: italic;
            text-anchor: middle;
        }

        /* Array & Divide-and-Conquer Cells */
        .cells-container {
            display: flex;
            gap: 10px;
            align-items: flex-end;
            padding: 12px 0;
            flex-wrap: wrap;
            justify-content: center;
        }

        .cell-column {
            display: flex;
            flex-direction: column;
            align-items: center;
            width: 52px;
            transition: opacity 0.25s ease;
        }

        .cell-column.out-of-range { opacity: 0.28; }

        .pointer-tag {
            font-family: var(--code-font);
            font-size: 10px;
            font-weight: bold;
            min-height: 26px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: flex-end;
            color: var(--accent-amber);
        }

        .pointer-badge {
            background: rgba(245, 158, 11, 0.2);
            border: 1px solid var(--accent-amber);
            padding: 1px 5px;
            border-radius: 4px;
            font-size: 10px;
        }

        .cell-box {
            width: 48px;
            height: 48px;
            background: rgba(255, 255, 255, 0.05);
            border: 2px solid var(--border);
            border-radius: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 16px;
            font-weight: bold;
            font-family: var(--code-font);
            transition: all 0.2s ease;
        }

        .cell-box.pointer-active {
            border-color: var(--accent-blue);
            background: rgba(56, 189, 248, 0.15);
            transform: translateY(-3px);
        }

        .cell-box.pivot-active {
            border-color: var(--accent-purple);
            background: rgba(168, 85, 247, 0.25);
            box-shadow: 0 0 12px rgba(168, 85, 247, 0.45);
        }

        .cell-box.mutate-active {
            border-color: var(--accent-pink);
            background: rgba(244, 63, 94, 0.25);
            transform: scale(1.06) translateY(-3px);
        }

        .cell-index {
            margin-top: 6px;
            font-size: 10px;
            color: var(--text-dim);
            font-family: var(--code-font);
        }

        .aux-section {
            margin-top: 10px;
            padding-top: 10px;
            border-top: 1px dashed var(--border);
            display: flex;
            flex-direction: column;
            gap: 8px;
        }

        .aux-row {
            display: flex;
            align-items: center;
            gap: 10px;
            flex-wrap: wrap;
        }

        .aux-label {
            font-family: var(--code-font);
            font-size: 12px;
            font-weight: 700;
            color: var(--accent-green);
            min-width: 85px;
        }

        .aux-pill {
            padding: 4px 10px;
            border-radius: 6px;
            background: rgba(16, 185, 129, 0.15);
            border: 1px solid var(--accent-green);
            font-family: var(--code-font);
            font-size: 13px;
            font-weight: 600;
        }

        /* BFS Graph & Queue Visuals */
        .queue-strip {
            display: flex;
            align-items: center;
            gap: 8px;
            background: rgba(0, 0, 0, 0.25);
            border: 1px solid var(--border);
            border-radius: 6px;
            padding: 10px 14px;
            font-family: var(--code-font);
            margin-bottom: 8px;
        }

        .queue-label {
            font-size: 11px;
            font-weight: bold;
            color: var(--accent-purple);
            text-transform: uppercase;
            margin-right: 6px;
        }

        .queue-item {
            width: 30px;
            height: 30px;
            border-radius: 6px;
            background: rgba(168, 85, 247, 0.2);
            border: 1.5px solid var(--accent-purple);
            color: #fff;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: bold;
        }

        .queue-empty { font-size: 12px; color: var(--text-dim); font-style: italic; }
        .tree-container { width: 100%; height: 240px; }
        svg.graph-svg { width: 100%; height: 100%; }
        .graph-edge { stroke: var(--border); stroke-width: 2px; }
        .graph-edge.active { stroke: var(--accent-purple); stroke-width: 3px; }
        .graph-node-circle { fill: var(--bg-panel); stroke: var(--border); stroke-width: 2.5px; }
        .graph-node-circle.current { fill: rgba(168, 85, 247, 0.35); stroke: var(--accent-purple); stroke-width: 4px; }
        .graph-node-circle.neighbor { fill: rgba(56, 189, 248, 0.2); stroke: var(--accent-blue); stroke-width: 3px; }
        .graph-node-circle.visited { fill: rgba(16, 185, 129, 0.2); stroke: var(--accent-green); }
        .graph-node-text { fill: var(--text-main); font-family: var(--code-font); font-size: 14px; font-weight: bold; text-anchor: middle; dominant-baseline: central; }
    </style>
</head>
<body>

    <header>
        <div class="title-group">
            <h2 id="header-algo-name">AlgoLens Chalkboard Trace</h2>
            <div class="step-counter" id="step-info">Step: 0 / 0</div>
        </div>
        <div class="controls">
            <button id="btn-prev">◄ Prev</button>
            <button id="btn-next" class="primary">Next Step ►</button>
            <button id="btn-reset">Reset</button>
        </div>
    </header>

    <div class="workspace">
        <div class="code-panel" id="code-container"></div>

        <div class="chalkboard">
            <div class="teacher-note" id="teacher-card">
                <div class="note-title" id="note-type">TEACHER OBSERVATION</div>
                <div class="note-explanation" id="note-text">Initializing visual trace...</div>
            </div>

            <div class="panel-box" id="stack-box" style="display: none;">
                <div class="section-label">
                    <span>Python Call Stack (Top = Active Frame)</span>
                    <span id="stack-depth-badge">Depth: 1</span>
                </div>
                <div class="stack-list" id="stack-list"></div>
            </div>

            <div class="panel-box">
                <div class="section-label">Active Stack Frame / Local Variables</div>
                <div class="var-grid" id="var-grid"></div>
            </div>

            <div class="panel-box" id="stage-box">
                <div class="section-label" id="stage-label">Visual Stage</div>
                <div id="dynamic-stage"></div>
            </div>
        </div>
    </div>

    <script>
        const vscode = acquireVsCodeApi();
        let events = [];
        let sourceLines = [];
        let index = 0;

        window.addEventListener('message', event => {
            const message = event.data;
            if (message.command === 'init') {
                events = message.events;
                sourceLines = message.sourceCode.split(/\\r?\\n/);
                index = 0;
                renderSourceCode();
                render();
            }
        });

        function renderSourceCode() {
            const container = document.getElementById('code-container');
            container.innerHTML = '';
            sourceLines.forEach((text, i) => {
                const lineDiv = document.createElement('div');
                lineDiv.className = 'code-line';
                lineDiv.id = 'src-line-' + (i + 1);
                lineDiv.innerHTML = '<span class="line-num">' + (i + 1) + '</span><span class="line-text"></span>';
                lineDiv.querySelector('.line-text').textContent = text;
                container.appendChild(lineDiv);
            });
        }

        // ==========================================
        // SCALABLE STAGE RENDERER REGISTRY
        // ==========================================
        const STAGE_RENDERERS = {
            graph: renderGraphStage,
            divide_and_conquer: renderDivideConquerStage,
            sorting: renderSortingStage
        };

        function render() {
            if (!events || events.length === 0) return;
            const curr = events[index];
            const locals = curr.locals || {};

            // 1. Header & Step Counter
            document.getElementById('step-info').innerText = 'Step: ' + (index + 1) + ' / ' + events.length;
            document.getElementById('header-algo-name').innerText = curr.title || 'AlgoLens Trace';

            // 2. Highlight Executing Source Line
            document.querySelectorAll('.code-line').forEach(el => el.classList.remove('active'));
            if (curr.line) {
                const targetLine = document.getElementById('src-line-' + curr.line);
                if (targetLine) {
                    targetLine.classList.add('active');
                    targetLine.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            }

            // 3. Render Call Stack (visible when recursion or helper calls are active)
            const stackBox = document.getElementById('stack-box');
            const stackList = document.getElementById('stack-list');
            const callStack = curr.call_stack || [];
            if (callStack.length > 1 || curr.mode === 'divide_and_conquer') {
                stackBox.style.display = 'block';
                document.getElementById('stack-depth-badge').innerText = 'Depth: ' + callStack.length;
                stackList.innerHTML = '';
                [...callStack].reverse().forEach((frame, idx) => {
                    const div = document.createElement('div');
                    div.className = 'stack-frame' + (idx === 0 ? ' top-frame' : '');
                    const argSummary = Object.entries(frame.locals || {})
                        .slice(0, 3)
                        .map(([k, v]) => k + '=' + JSON.stringify(v))
                        .join(', ');
                    div.innerHTML =
                        '<span><strong>' + frame.func + '</strong>(' + argSummary + ')</span>' +
                        '<span class="stack-badge">line ' + frame.line + '</span>';
                    stackList.appendChild(div);
                });
            } else {
                stackBox.style.display = 'none';
            }

            // 4. Render Local Variables
            const varGrid = document.getElementById('var-grid');
            varGrid.innerHTML = '';
            for (const [key, val] of Object.entries(locals)) {
                if (key === curr.array_name || (typeof val === 'object' && val !== null && !Array.isArray(val))) {
                    continue;
                }
                const card = document.createElement('div');
                card.className = 'var-card';
                if (curr.pointers && curr.pointers[key] !== undefined) card.classList.add('active-ptr');
                const formattedVal = typeof val === 'object' ? JSON.stringify(val) : val;
                card.innerHTML = '<div class="var-name">' + key + '</div><div class="var-val" title="' + formattedVal + '">' + formattedVal + '</div>';
                varGrid.appendChild(card);
            }

            // 5. Teacher Observation Note
            renderObservationNote(curr, locals);

            // 6. Dispatch to Mode-Specific Stage Renderer
            const dynamicStage = document.getElementById('dynamic-stage');
            const stageLabel = document.getElementById('stage-label');
            dynamicStage.innerHTML = '';
            const renderer = STAGE_RENDERERS[curr.mode] || renderSortingStage;
            renderer(curr, locals, dynamicStage, stageLabel);
        }

        function renderObservationNote(curr, locals) {
            const noteCard = document.getElementById('teacher-card');
            const noteType = document.getElementById('note-type');
            const noteText = document.getElementById('note-text');

            if (curr.event === 'call') {
                noteCard.className = 'teacher-note call';
                noteType.innerText = 'FUNCTION CALL (PUSH STACK FRAME)';
                noteText.innerHTML = 'Entered <code>' + curr.func + '()</code> at line <strong>' + curr.line + '</strong> (stack depth ' + (curr.call_stack || []).length + ').';
            } else if (curr.event === 'return') {
                noteCard.className = 'teacher-note return';
                noteType.innerText = 'FUNCTION RETURN (POP STACK FRAME)';
                noteText.innerHTML = '<code>' + curr.func + '()</code> returned <code>' + JSON.stringify(curr.return_val) + '</code>.';
            } else if (curr.action === 'MUTATE') {
                noteCard.className = 'teacher-note mutate';
                noteType.innerText = 'STATE MUTATION (WRITE / SWAP)';
                noteText.innerHTML = 'Index ' + JSON.stringify(curr.changed_indices) + ' modified in <code>' + (curr.array_name || 'arr') + '</code>.';
            } else if (curr.mode === 'graph') {
                noteCard.className = 'teacher-note bfs';
                noteType.innerText = 'GRAPH TRAVERSAL STEP';
                const nodeVal = locals['node'] !== undefined ? locals['node'] : '-';
                const neighborVal = locals['neighbor'] !== undefined ? locals['neighbor'] : null;
                noteText.innerHTML = neighborVal !== null
                    ? 'Inspecting neighbor <code>' + neighborVal + '</code> from node <code>' + nodeVal + '</code>.'
                    : 'Exploring node <code>' + nodeVal + '</code>.';
            } else {
                noteCard.className = 'teacher-note';
                noteType.innerText = 'EXECUTION OBSERVATION';
                const ptrPairs = Object.entries(curr.pointers || {}).map(([k, v]) => '<code>' + k + '=' + v + '</code>').join(', ');
                noteText.innerHTML = 'Executing line <strong>' + curr.line + '</strong> in <code>' + curr.func + '()</code>. Active indices: ' + (ptrPairs || 'None');
            }
        }

        function renderRecursionTree(container) {
            // 1. Build tree state up to current step index
            const nodesMap = new Map();
            const roots = [];

            for (let s = 0; s <= index; s++) {
                const ev = events[s];
                if (!ev.node_id) continue;

                if (!nodesMap.has(ev.node_id)) {
                    const node = {
                        id: ev.node_id,
                        parentId: ev.parent_id,
                        func: ev.func,
                        input: ev.slice_preview,
                        output: null,
                        status: 'active',
                        children: []
                    };
                    nodesMap.set(ev.node_id, node);
                    if (ev.parent_id && nodesMap.has(ev.parent_id)) {
                        nodesMap.get(ev.parent_id).children.push(node);
                    } else {
                        roots.push(node);
                    }
                }

                if (ev.event === 'return') {
                    const node = nodesMap.get(ev.node_id);
                    node.status = 'solved';
                    node.output = ev.return_val !== null && ev.return_val !== undefined
                        ? ev.return_val
                        : ev.slice_preview;
                }
            }

            if (roots.length === 0) return;

            // 2. Mark Active Stack Path (top = active, ancestors = waiting)
            const currStackIds = (events[index].call_stack || []).map(f => f.node_id);
            const activeSet = new Set(currStackIds);
            const topId = currStackIds[currStackIds.length - 1];

            nodesMap.forEach(node => {
                if (node.status === 'solved') return;

                if (node.id === topId) {
                    node.status = 'active';
                } else if (activeSet.has(node.id)) {
                    node.status = 'waiting';
                }
            });

            // 3. Auto-layout (leaf-count X, depth Y)
            const NODE_W = 128;
            const NODE_H = 54;
            const GAP_X = 18;
            const GAP_Y = 78;

            let leafCounter = 0;
            let maxDepth = 0;

            function layout(node, depth) {
                maxDepth = Math.max(maxDepth, depth);
                node.y = 20 + depth * GAP_Y;
                if (node.children.length === 0) {
                    node.x = 20 + leafCounter * (NODE_W + GAP_X);
                    leafCounter++;
                } else {
                    node.children.forEach(child => layout(child, depth + 1));
                    const first = node.children[0].x;
                    const last = node.children[node.children.length - 1].x;
                    node.x = (first + last) / 2;
                }
            }
            roots.forEach(r => layout(r, 0));

            const svgW = Math.max(460, leafCounter * (NODE_W + GAP_X) + 40);
            const svgH = (maxDepth + 1) * GAP_Y + 30;

            // 4. Build Wrapper + Legend + SVG
            const wrapper = document.createElement('div');
            wrapper.className = 'rtree-wrapper';
            wrapper.innerHTML =
                '<div class="rtree-legend">' +
                '<span><i class="dot blue"></i> Active Frame</span>' +
                '<span><i class="dot amber"></i> Waiting Parent (On Stack)</span>' +
                '<span><i class="dot green"></i> Solved / Returned</span>' +
                '</div>';

            const svgNS = "http://www.w3.org/2000/svg";
            const svg = document.createElementNS(svgNS, "svg");
            svg.setAttribute('width', String(svgW));
            svg.setAttribute('height', String(svgH));
            svg.style.display = 'block';
            svg.style.margin = '0 auto';

            // Draw curved edges first
            nodesMap.forEach(node => {
                node.children.forEach(child => {
                    const x1 = node.x + NODE_W / 2;
                    const y1 = node.y + NODE_H;
                    const x2 = child.x + NODE_W / 2;
                    const y2 = child.y;
                    const midY = (y1 + y2) / 2;

                    const path = document.createElementNS(svgNS, "path");
                    path.setAttribute('d', 'M ' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + midY + ', ' + x2 + ' ' + midY + ', ' + x2 + ' ' + y2);
                    let edgeClass = 'rtree-edge';
                    if (activeSet.has(node.id) && activeSet.has(child.id)) {
                        edgeClass += ' active-path';
                    } else if (child.status === 'solved') {
                        edgeClass += ' solved-path';
                    }
                    path.setAttribute('class', edgeClass);
                    svg.appendChild(path);
                });
            });

            // Draw nodes
            const fmt = (val) => {
                if (val === null || val === undefined) return '';
                const str = typeof val === 'string' ? val : JSON.stringify(val);
                return str.length > 18 ? str.slice(0, 17) + '…' : str;
            };

            nodesMap.forEach(node => {
                const g = document.createElementNS(svgNS, "g");
                g.setAttribute('class', 'rtree-node ' + node.status);
                g.setAttribute('transform', 'translate(' + node.x + ', ' + node.y + ')');

                const rect = document.createElementNS(svgNS, "rect");
                rect.setAttribute('width', String(NODE_W));
                rect.setAttribute('height', String(NODE_H));
                g.appendChild(rect);

                const title = document.createElementNS(svgNS, "text");
                title.setAttribute('x', String(NODE_W / 2));
                title.setAttribute('y', '15');
                title.setAttribute('class', 'rtree-title');
                title.textContent = node.func + '()';
                g.appendChild(title);

                const inp = document.createElementNS(svgNS, "text");
                inp.setAttribute('x', String(NODE_W / 2));
                inp.setAttribute('y', '31');
                inp.setAttribute('class', 'rtree-input');
                inp.textContent = fmt(node.input);
                g.appendChild(inp);

                if (node.status === 'solved' && node.output !== null) {
                    const out = document.createElementNS(svgNS, "text");
                    out.setAttribute('x', String(NODE_W / 2));
                    out.setAttribute('y', '46');
                    out.setAttribute('class', 'rtree-output');
                    out.textContent = '➔ ' + fmt(node.output);
                    g.appendChild(out);
                } else if (node.status === 'waiting') {
                    const wait = document.createElementNS(svgNS, "text");
                    wait.setAttribute('x', String(NODE_W / 2));
                    wait.setAttribute('y', '46');
                    wait.setAttribute('class', 'rtree-waiting-txt');
                    wait.textContent = 'waiting...';
                    g.appendChild(wait);
                }

                svg.appendChild(g);
            });

            wrapper.appendChild(svg);
            container.appendChild(wrapper);
        }

function renderDivideConquerStage(curr, locals, container, stageLabel) {
            // 1. Live Recursion Tree
            renderRecursionTree(container);

            const isListReturn = curr.event === 'return' && Array.isArray(curr.return_val);
            const displayArray = isListReturn ? curr.return_val : curr.array;
            const rangeText = curr.range ? ' • Active Slice [' + curr.range[0] + '..' + curr.range[1] + ']' : '';

            stageLabel.innerText = isListReturn
                ? 'Returned Result from ' + curr.func + '()'
                : 'Recursion Tree & Memory Layout (' + (curr.array_name || 'arr') + ')' + rangeText;

            // 2. Primary Array with Subarray Dimming + Mid/Pivot Highlight
            if (displayArray && Array.isArray(displayArray)) {
                const cells = document.createElement('div');
                cells.className = 'cells-container';

                displayArray.forEach((val, idx) => {
                    const col = document.createElement('div');
                    col.className = 'cell-column';
                    if (!isListReturn && curr.range && (idx < curr.range[0] || idx > curr.range[1])) {
                        col.classList.add('out-of-range');
                    }

                    const matchingPointers = isListReturn ? [] : Object.entries(curr.pointers || {})
                        .filter(([_, pIdx]) => pIdx === idx)
                        .map(([pName]) => pName);

                    const pointerDiv = document.createElement('div');
                    pointerDiv.className = 'pointer-tag';
                    if (matchingPointers.length > 0) {
                        pointerDiv.innerHTML = '<span class="pointer-badge">' + matchingPointers.join(', ') + '</span><span>▼</span>';
                    }
                    col.appendChild(pointerDiv);

                    const box = document.createElement('div');
                    box.className = 'cell-box';
                    box.innerText = val;

                    if (isListReturn) {
                        box.style.borderColor = 'var(--accent-green)';
                        box.style.background = 'rgba(16, 185, 129, 0.2)';
                    } else if (curr.changed_indices && curr.changed_indices.includes(idx)) {
                        box.classList.add('mutate-active');
                    } else if (curr.pivot_idx === idx) {
                        box.classList.add('pivot-active');
                    } else if (matchingPointers.length > 0) {
                        box.classList.add('pointer-active');
                    }
                    col.appendChild(box);

                    const idxLabel = document.createElement('div');
                    idxLabel.className = 'cell-index';
                    idxLabel.innerText = '[' + idx + ']';
                    col.appendChild(idxLabel);

                    cells.appendChild(col);
                });
                container.appendChild(cells);
            }

            // 3. Auxiliary Sub-Arrays (L, R, left, right, sorted_arr, etc.)
            const aux = curr.aux_arrays || {};
            if (Object.keys(aux).length > 0) {
                const auxSection = document.createElement('div');
                auxSection.className = 'aux-section';
                for (const [name, arr] of Object.entries(aux)) {
                    const row = document.createElement('div');
                    row.className = 'aux-row';
                    row.innerHTML = '<span class="aux-label">' + name + ':</span>';
                    if (arr.length === 0) {
                        row.innerHTML += '<span class="queue-empty">[]</span>';
                    } else {
                        arr.forEach(item => {
                            const pill = document.createElement('span');
                            pill.className = 'aux-pill';
                            pill.innerText = item;
                            row.appendChild(pill);
                        });
                    }
                    auxSection.appendChild(row);
                }
                container.appendChild(auxSection);
            }
        }

        function renderSortingStage(curr, locals, container, stageLabel) {
            renderDivideConquerStage(curr, locals, container, stageLabel);
        }

        function renderGraphStage(curr, locals, container, stageLabel) {
            stageLabel.innerText = 'Graph Structure & Traversal Stage';

            const queueBox = document.createElement('div');
            queueBox.className = 'queue-strip';
            queueBox.innerHTML = '<span class="queue-label">Queue / Frontier:</span>';

            const queueArr = curr.queue || locals['queue'] || [];
            if (queueArr.length === 0) {
                queueBox.innerHTML += '<span class="queue-empty">Empty</span>';
            } else {
                queueArr.forEach(item => {
                    const qItem = document.createElement('div');
                    qItem.className = 'queue-item';
                    qItem.innerText = item;
                    queueBox.appendChild(qItem);
                });
            }
            container.appendChild(queueBox);

            const treeContainer = document.createElement('div');
            treeContainer.className = 'tree-container';
            const svgNS = "http://www.w3.org/2000/svg";
            const svg = document.createElementNS(svgNS, "svg");
            svg.setAttribute('class', 'graph-svg');
            svg.setAttribute('viewBox', '0 0 460 220');

            const nodePositions = {
                'A': { x: 230, y: 35 }, 'B': { x: 130, y: 105 }, 'C': { x: 330, y: 105 },
                'D': { x: 75, y: 175 }, 'E': { x: 185, y: 175 }, 'F': { x: 385, y: 175 }
            };
            const graphData = curr.graph || {};
            const currentNode = locals['node'];
            const neighborNode = locals['neighbor'];
            const visitedNodes = curr.visited || locals['visited'] || [];

            const drawnEdges = new Set();
            for (const [u, neighbors] of Object.entries(graphData)) {
                if (!nodePositions[u]) continue;
                (neighbors || []).forEach(v => {
                    if (!nodePositions[v]) return;
                    const edgeKey = [u, v].sort().join('-');
                    if (drawnEdges.has(edgeKey)) return;
                    drawnEdges.add(edgeKey);

                    const line = document.createElementNS(svgNS, 'line');
                    line.setAttribute('x1', nodePositions[u].x);
                    line.setAttribute('y1', nodePositions[u].y);
                    line.setAttribute('x2', nodePositions[v].x);
                    line.setAttribute('y2', nodePositions[v].y);
                    line.setAttribute('class', 'graph-edge');
                    if ((u === currentNode && v === neighborNode) || (v === currentNode && u === neighborNode)) {
                        line.classList.add('active');
                    }
                    svg.appendChild(line);
                });
            }

            for (const [nodeId, pos] of Object.entries(nodePositions)) {
                const group = document.createElementNS(svgNS, 'g');
                const circle = document.createElementNS(svgNS, 'circle');
                circle.setAttribute('cx', pos.x);
                circle.setAttribute('cy', pos.y);
                circle.setAttribute('r', 19);
                circle.setAttribute('class', 'graph-node-circle');
                if (nodeId === currentNode) circle.classList.add('current');
                else if (nodeId === neighborNode) circle.classList.add('neighbor');
                else if (visitedNodes.includes(nodeId)) circle.classList.add('visited');

                const text = document.createElementNS(svgNS, 'text');
                text.setAttribute('x', pos.x);
                text.setAttribute('y', pos.y);
                text.setAttribute('class', 'graph-node-text');
                text.textContent = nodeId;

                group.appendChild(circle);
                group.appendChild(text);
                svg.appendChild(group);
            }

            treeContainer.appendChild(svg);
            container.appendChild(treeContainer);
        }

        document.getElementById('btn-next').onclick = () => {
            if (index < events.length - 1) { index++; render(); }
        };
        document.getElementById('btn-prev').onclick = () => {
            if (index > 0) { index--; render(); }
        };
        document.getElementById('btn-reset').onclick = () => {
            index = 0; render();
        };

        window.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight') document.getElementById('btn-next').click();
            if (e.key === 'ArrowLeft') document.getElementById('btn-prev').click();
        });
    </script>
</body>
</html>`;
}