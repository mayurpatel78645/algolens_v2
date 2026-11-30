# 🔍 Mayur Patel's AlgoLens

### See your algorithms think.

**Mayur Patel's AlgoLens** is an interactive Python execution tracer and visual algorithm chalkboard built for Visual Studio Code.

Instead of staring at terminal print statements or stepping blindly through debugger breakpoints, AlgoLens transforms your actual Python code into an interactive, side-by-side walkthrough that illustrates what your algorithm is doing at every execution step.

From in-place array shifts and memory mutations to recursive call trees and graph traversal, AlgoLens makes the internal mechanics of algorithms visible.

**Don't just run algorithms. Understand how they execute.**

---

## ✨ Visual Previews

### 1. Divide & Conquer — Merge Sort & Quick Sort

Visualize recursive Python execution through a hybrid **Recursion Tree + Active Call Stack** interface.

AlgoLens supports both out-of-place slicing implementations (`merge_sort(arr)`) and in-place index-bound implementations (`mergeSort(arr, l, r)` and `quick_sort(arr, low, high)`).

![Merge Sort Recursion Tree](https://raw.githubusercontent.com/mayurpatel78645/algolens_v2/main/images/merge_sort_demo.png)

**What you'll see:**

- **Live Recursion Tree:** Watch arrays split into smaller subproblems and merge back into sorted collections.
- **Active Frame (Blue):** Highlights the currently executing recursive call.
- **Waiting Frames (Dashed Amber):** Displays parent calls paused while waiting for their child calls to return.
- **Completed Branches (Green):** Shows resolved recursive branches and their returned values.
- **Python Call Stack:** Tracks `call`, `line`, and `return` events across recursive calls and helper functions such as `merge()` and `partition()`.
- **Subarray & Auxiliary Memory View:** Highlights active index ranges, pivots, and auxiliary arrays such as `L`, `R`, `left`, `right`, and `sorted_arr`.

### 2. Array & Sorting Visualization — Insertion Sort & Bubble Sort

Track pointers (`i`, `j`), in-flight values (`key`), and watch memory updates highlight as elements shift or swap positions.

![Insertion Sort Trace](https://raw.githubusercontent.com/mayurpatel78645/algolens_v2/main/images/insertion_sort_demo.png)

**What you'll see:**

- **Synchronized Line Highlighting:** Follows your Python source code line by line.
- **Dynamic Pointer Indicators:** Displays index pointers directly above their corresponding array positions.
- **State Mutation Alerts:** Explains assignments, shifts, and swaps in plain English.
- **Memory Array Inspection:** Visualizes the collection as it changes during execution.
- **Variable Tracking:** Monitors active variables, counters, keys, and pointers.

### 3. Graph & Tree Traversal — Breadth-First Search (BFS)

Watch graph nodes change state as they are visited and observe elements entering and leaving the internal FIFO queue in real time.

![BFS Graph Traversal Trace](https://raw.githubusercontent.com/mayurpatel78645/algolens_v2/main/images/bfs_graph_demo.png)

**What you'll see:**

- **Interactive Node States:** Nodes visually transition between current (purple), neighbor under evaluation (blue), and visited (green).
- **FIFO Queue Strip:** Displays elements entering and leaving `collections.deque`, from Front to Rear.
- **Graph Structure:** Visualizes nodes and their adjacency relationships.
- **Pedagogical Observations:** Explains queue operations, node exploration, and adjacency inspections.

---

## 🚀 Features

| Feature | Description |
|---|---|
| Side-by-Side Code View | Synchronizes Python source code with visual execution |
| Dynamic Variable Stack | Tracks variables and their values during execution |
| Memory Inspection | Visualizes arrays, pointers, indices, and mutations |
| Recursion Tree | Reconstructs recursive relationships and execution states |
| Python Call Stack | Captures function calls, line events, and returns |
| Graph Visualization | Displays BFS traversal and queue operations |
| Teacher Observations | Translates execution events into plain-English explanations |
| Step Navigation | Move forward and backward through recorded execution |

---

## 🧠 Supported Algorithms & Capabilities

### Sorting Algorithms

- **Merge Sort**
  - Out-of-place slicing: `merge_sort(arr)`
  - In-place index bounds: `mergeSort(arr, l, r)`
  - Recursive splitting and merging.
  - Auxiliary array inspection (`L`, `R`, `left`, `right`).

- **Quick Sort**
  - Recursive partition tracking.
  - Pivot highlighting.
  - Active index-range visualization.

- **Insertion Sort**
  - Key extraction.
  - Element shifting.
  - Insertion placement and pointer tracking.

- **Bubble Sort**
  - Adjacent element comparisons.
  - Swap visualization.
  - Index pointer tracking.

### Graph Algorithms

- **Breadth-First Search (BFS)**
  - Interactive graph visualization.
  - FIFO queue pipeline.
  - Node exploration and adjacency inspection.

### Execution Engine

- Multi-frame recursive execution tracing.
- Python `call`, `line`, and `return` event capture.
- Recursive parent-child relationship reconstruction.
- Helper function tracing, including `merge()` and `partition()`.
- Variable and collection state extraction.
- Algorithm-specific adapters for different visualization modes.

---

## 📦 Getting Started

### Prerequisites

- **Visual Studio Code:** `v1.85.0` or higher.
- **Python:** Python 3.x installed and accessible through your system's `PATH`.

### Installation

#### From the VS Code Marketplace

1. Open Visual Studio Code.
2. Open the Extensions panel (`Ctrl + Shift + X`).
3. Search for **Mayur Patel's AlgoLens**.
4. Select the extension and click Install.

You can also find the extension here:

[Mayur Patel's AlgoLens — Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=mayur-patel-algolens-dev.mayur-patel-algolens)

### How to Use

**1. Open a Python file**

Open a `.py` file containing a supported algorithm function, such as:

- `merge_sort`
- `mergeSort`
- `quick_sort`
- `insertion_sort`
- `bubble_sort`
- `bfs`

**2. Provide your input**

AlgoLens supports two execution approaches:

- **Custom Input:** If your Python file already calls the algorithm, AlgoLens traces the function using your existing input.

Example:

```python
def insertion_sort(arr):
    for i in range(1, len(arr)):
        key = arr[i]
        j = i - 1

        while j >= 0 and key < arr[j]:
            arr[j + 1] = arr[j]
            j -= 1

        arr[j + 1] = key

    return arr


print(insertion_sort([5, 2, 8, 1, 4]))
```

- **Auto-Fixture:** If your file only contains function definitions, AlgoLens attempts to detect a supported entry function and provide a test array or graph automatically.

**3. Open the Command Palette**

- Windows / Linux: `Ctrl + Shift + P`
- macOS: `Cmd + Shift + P`

**4. Run the extension**

Search for and select:

```text
AlgoLens: Visualize Algorithm
```

**5. Explore the execution**

A split-screen visual chalkboard opens alongside your Python source code.

Use the controls to navigate through execution:

| Control | Action |
|---|---|
| Next Step ► | Advance execution |
| ◄ Prev | Return to the previous step |
| Left Arrow (←) | Previous execution step |
| Right Arrow (→) | Next execution step |
| Reset | Return to the beginning |

---

## 🏗️ Architecture

AlgoLens follows a modular **Adapter + Renderer architecture**, allowing different algorithm families to have their own execution logic and visualization stages.

### Project Structure

```text
algolens_v2/
│
├── python_engine/
│   └── main.py
│       # Multi-frame sys.settrace engine
│       # BaseAdapter registry
│       # Variable and execution-state extraction
│
├── src/
│   └── extension.ts
│       # VS Code extension entry point
│       # Webview communication and state synchronization
│       # STAGE_RENDERERS registry
│       # SVG visualization and recursion tree rendering
│
├── images/
│   ├── insertion_sort_demo.png
│   ├── bfs_graph_demo.png
│   └── merge_sort_demo.png   # Add Merge Sort screenshot
│
├── out/
│   └── Compiled extension runtime
│
├── package.json
│   └── Extension manifest and command contributions
│
└── tsconfig.json
    └── TypeScript configuration
```

### 1. Python Execution Engine

The Python engine uses `sys.settrace` to capture execution events and extract runtime state.

A modular `BaseAdapter` registry dispatches execution frames to algorithm-specific adapters:

- `GraphAdapter`
- `DivideAndConquerAdapter`
- `SortingAdapter`

Each relevant recursive frame is associated with identifiers such as `node_id` and `parent_id`, allowing the visualization layer to reconstruct recursive relationships.

The engine captures:

- Function call events.
- Line execution events.
- Function return events.
- In-scope variable values.
- Collection and array mutations.
- Recursive parent-child relationships.

### 2. VS Code Webview Chalkboard

The TypeScript extension manages the webview interface and synchronizes the visual state with the Python execution trace.

The `STAGE_RENDERERS` registry maps each execution mode to its corresponding visualization:

| Renderer | Responsibility |
|---|---|
| `sorting` | Array and sorting visualization |
| `divide_and_conquer` | Recursion tree and call stack |
| `graph` | Graph traversal and BFS queue |

The webview also manages source-code highlighting, variable inspection, step navigation, and SVG-based visual rendering.

---

## ⚠️ Current Limitations

AlgoLens is actively evolving. The following limitations currently apply:

- **Execution Step Cap:** Each execution trace is limited to 600 steps to help maintain webview responsiveness.
- **Fixed Graph Coordinates:** The BFS SVG canvas currently uses standard node labels (`A` through `F`). Arbitrary graph topologies are not automatically positioned yet.
- **Standard Library Focus:** The tracing engine relies on Python's built-in modules, including `ast`, `sys.settrace`, `collections`, and `inspect`. External libraries such as NumPy and Pandas are not currently supported.
- **Algorithm Recognition:** Visualization depends on supported algorithm patterns and the execution adapter's ability to interpret the captured state.
- **Custom Input:** Auto-fixture detection is intended for supported entry functions and may not recognize every possible Python program structure.

---

## 🗺️ Roadmap

The following features are being considered for future releases:

- [ ] **Depth-First Search (DFS):** Visualize recursive traversal and LIFO stack behavior.
- [ ] **Binary Search:** Track `low`, `mid`, and `high` pointer boundaries.
- [ ] **Dynamic Graph Layout:** Automatically position arbitrary graph topologies.
- [ ] **Auto-Play:** Automatically advance through execution steps.
- [ ] **Playback Speed Controls:** Adjust the execution playback interval.
- [ ] **Zoom & Fit-to-Width:** Improve navigation through large recursion trees.
- [ ] **Expanded Algorithm Support:** Add more sorting, searching, and graph algorithms.

---

## 🛠️ Local Development

Want to explore the codebase or contribute?

### 1. Clone the repository

```bash
git clone https://github.com/mayurpatel78645/algolens_v2.git

cd algolens_v2
```

### 2. Install dependencies

```bash
npm install
```

### 3. Compile the extension

```bash
npm run compile
```

### 4. Launch the Extension Development Host

1. Open the project directory in Visual Studio Code.
2. Press `F5` to launch the Extension Development Host.
3. Open a Python file containing a supported algorithm.
4. Open the Command Palette.
5. Run `AlgoLens: Visualize Algorithm`.

### 5. Package the extension

```bash
npx @vscode/vsce package
```

This generates a `.vsix` package that can be installed in Visual Studio Code.

---

## 💬 Feedback & Contributions

Mayur Patel's AlgoLens is an ongoing project focused on making data structures and algorithms easier to understand through actual Python execution.

Have an idea for a new visualization? Found a bug? Want to suggest an improvement?

- **GitHub Repository:** [mayurpatel78645/algolens_v2](https://github.com/mayurpatel78645/algolens_v2)
- **Report Issues:** [Open a GitHub Issue](https://github.com/mayurpatel78645/algolens_v2/issues)
- **VS Code Marketplace:** [Mayur Patel's AlgoLens](https://marketplace.visualstudio.com/items?itemName=mayur-patel-algolens-dev.mayur-patel-algolens)

Contributions, suggestions, and feedback are welcome.

---

## 👨‍💻 Author

**Mayur Patel**

Developer of Mayur Patel's AlgoLens.

[GitHub](https://github.com/mayurpatel78645) · [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=mayur-patel-algolens-dev.mayur-patel-algolens)

---

*Built to make algorithms visible, execution understandable, and computer science more intuitive.*

**Mayur Patel's AlgoLens 🔍**