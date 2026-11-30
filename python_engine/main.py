import sys
import io
import json
import ast
import copy
import inspect
from collections import deque

USER_FILENAME = "<algolens_user>"
MAX_STEPS = 600


# ==========================================
# 1. SCALABLE ALGORITHM ADAPTER ARCHITECTURE
# ==========================================
class BaseAdapter:
    """Subclass this to add support for new algorithm families."""
    mode = "generic"
    title = "Algorithm Trace"

    def matches(self, func_names, current_locals, call_stack):
        return False

    def extract(self, current_locals, prev_locals, call_stack, event_type, return_val):
        return {}


class GraphAdapter(BaseAdapter):
    mode = "graph"
    title = "Graph Traversal (BFS / DFS)"

    def matches(self, func_names, current_locals, call_stack):
        for k, v in current_locals.items():
            if isinstance(v, dict) and any(isinstance(val, list) for val in v.values()):
                return True
            if isinstance(v, list) and k in ("queue", "q", "stack"):
                return True
        return False

    def extract(self, current_locals, prev_locals, call_stack, event_type, return_val):
        graph_dict = None
        queue_list = None
        visited_list = None
        current_node = current_locals.get("node", current_locals.get("curr", current_locals.get("vertex")))

        for k, v in current_locals.items():
            if isinstance(v, dict) and any(isinstance(val, list) for val in v.values()):
                graph_dict = v
            elif isinstance(v, list) and k in ("queue", "q", "stack"):
                queue_list = v
            elif isinstance(v, list) and k in ("visited", "seen"):
                visited_list = v

        return {
            "graph": graph_dict,
            "queue": queue_list,
            "visited": visited_list,
            "current_node": current_node
        }


class DivideAndConquerAdapter(BaseAdapter):
    mode = "divide_and_conquer"
    title = "Divide & Conquer (Merge / Quick Sort)"

    DNC_FUNC_HINTS = ("merge", "quick", "partition", "quicksort", "mergesort")
    AUX_LIST_NAMES = ("L", "R", "left", "right", "sorted_arr", "less", "greater", "equal", "merged")

    def matches(self, func_names, current_locals, call_stack):
        if any(any(h in fn.lower() for h in self.DNC_FUNC_HINTS) for fn in func_names):
            return True
        if len(call_stack) > 1 and any(isinstance(v, list) for v in current_locals.values()):
            return True
        return False

    def _find_primary_array(self, current_locals, call_stack):
        for k, v in current_locals.items():
            if isinstance(v, list) and k not in self.AUX_LIST_NAMES:
                if len(v) == 0 or isinstance(v[0], (int, float)):
                    return k, v
        for frame_info in reversed(call_stack[:-1]):
            for k, v in frame_info["locals"].items():
                if isinstance(v, list) and k not in self.AUX_LIST_NAMES:
                    if len(v) == 0 or isinstance(v[0], (int, float)):
                        return k, v
        return None, None

    def extract(self, current_locals, prev_locals, call_stack, event_type, return_val):
        primary_name, primary_arr = self._find_primary_array(current_locals, call_stack)

        aux_arrays = {}
        for k, v in current_locals.items():
            if isinstance(v, list) and k != primary_name:
                if len(v) == 0 or isinstance(v[0], (int, float)):
                    aux_arrays[k] = v

        range_low = current_locals.get("l", current_locals.get("low", current_locals.get("start")))
        range_high = current_locals.get("r", current_locals.get("high", current_locals.get("end")))
        mid_idx = current_locals.get("m", current_locals.get("mid"))
        pivot_idx = current_locals.get("pi", current_locals.get("pivot_idx", current_locals.get("p")))
        pivot_val = current_locals.get("pivot")

        pointers = {}
        if primary_arr is not None and len(primary_arr) > 0:
            for k, v in current_locals.items():
                if isinstance(v, int) and not isinstance(v, bool) and 0 <= v < len(primary_arr):
                    if k not in ("n1", "n2", "pivot"):
                        pointers[k] = v

        changed_indices = []
        action = event_type.upper()
        if primary_name and primary_name in prev_locals and primary_arr is not None:
            prev_arr = prev_locals[primary_name]
            if isinstance(prev_arr, list) and len(prev_arr) == len(primary_arr):
                for idx in range(len(primary_arr)):
                    if primary_arr[idx] != prev_arr[idx]:
                        changed_indices.append(idx)
                if changed_indices:
                    action = "MUTATE"

        return {
            "action": action,
            "array_name": primary_name,
            "array": primary_arr,
            "aux_arrays": aux_arrays,
            "pointers": pointers,
            "changed_indices": changed_indices,
            "range": [range_low, range_high] if isinstance(range_low, int) and isinstance(range_high, int) else None,
            "mid": mid_idx if isinstance(mid_idx, int) else None,
            "pivot_idx": pivot_idx if isinstance(pivot_idx, int) else None,
            "pivot_val": pivot_val
        }


class SortingAdapter(BaseAdapter):
    mode = "sorting"
    title = "Sorting Algorithm"

    def matches(self, func_names, current_locals, call_stack):
        return True

    def extract(self, current_locals, prev_locals, call_stack, event_type, return_val):
        primary_name = None
        primary_arr = None
        for k, v in current_locals.items():
            if isinstance(v, list) and (len(v) == 0 or isinstance(v[0], (int, float))):
                primary_name = k
                primary_arr = v
                break

        pointers = {}
        if primary_arr is not None and len(primary_arr) > 0:
            for k, v in current_locals.items():
                if isinstance(v, int) and not isinstance(v, bool) and 0 <= v < len(primary_arr):
                    pointers[k] = v

        changed_indices = []
        action = event_type.upper()
        if primary_name and primary_name in prev_locals and primary_arr is not None:
            prev_arr = prev_locals[primary_name]
            if isinstance(prev_arr, list) and len(prev_arr) == len(primary_arr):
                for idx in range(len(primary_arr)):
                    if primary_arr[idx] != prev_arr[idx]:
                        changed_indices.append(idx)
                if changed_indices:
                    action = "MUTATE"

        return {
            "action": action,
            "array_name": primary_name,
            "array": primary_arr,
            "pointers": pointers,
            "changed_indices": changed_indices
        }


ADAPTERS = [
    GraphAdapter(),
    DivideAndConquerAdapter(),
    SortingAdapter()
]


# ==========================================
# 2. MULTI-FRAME RECURSIVE EXECUTION TRACER
# ==========================================
def serialize_value(v):
    if isinstance(v, (int, float, str, bool)) or v is None:
        return v
    if isinstance(v, list):
        return [serialize_value(x) for x in v]
    if isinstance(v, (set, tuple, deque)):
        return [serialize_value(x) for x in v]
    if isinstance(v, dict):
        return {str(k): serialize_value(val) for k, val in v.items()}
    return None


def extract_locals(raw_locals):
    clean = {}
    for k, v in raw_locals.items():
        if k.startswith("__") or callable(v) or inspect.ismodule(v):
            continue
        ser = serialize_value(v)
        if ser is not None or v is None:
            clean[k] = ser
    return clean


class ExecutionTracer:
    def __init__(self, user_func_names):
        self.user_func_names = set(user_func_names)
        self.events = []
        self.step_count = 1
        self.call_stack = []
        self.id_stack = []
        self.next_node_id = 1
        self.prev_locals = {}
        self.active_adapter = None

    def _select_adapter(self, current_locals):
        if self.active_adapter is not None:
            return self.active_adapter
        for adapter in ADAPTERS:
            if adapter.matches(self.user_func_names, current_locals, self.call_stack):
                self.active_adapter = adapter
                return adapter
        return ADAPTERS[-1]

    def _get_slice_preview(self, current_locals):
        """Extracts a clean array preview for both in-place (arr, l, r) and out-of-place (arr) calls."""
        arr = current_locals.get("arr")
        l = current_locals.get("l", current_locals.get("low"))
        r = current_locals.get("r", current_locals.get("high"))
        if isinstance(arr, list) and isinstance(l, int) and isinstance(r, int):
            return arr[l:r + 1]
        if isinstance(arr, list):
            return arr
        if "left" in current_locals and "right" in current_locals:
            return f"{current_locals['left']} + {current_locals['right']}"
        return None

    def trace_dispatch(self, frame, event, arg):
        if self.step_count > MAX_STEPS:
            return None

        if frame.f_code.co_filename != USER_FILENAME:
            return None
        func_name = frame.f_code.co_name
        if func_name == "<module>":
            return self.trace_dispatch

        current_locals = extract_locals(frame.f_locals)
        line = frame.f_lineno

        if event == "call":
            node_id = self.next_node_id
            self.next_node_id += 1
            parent_id = self.id_stack[-1] if self.id_stack else None
            self.id_stack.append(node_id)

            self.call_stack.append({
                "node_id": node_id,
                "parent_id": parent_id,
                "func": func_name,
                "line": line,
                "depth": len(self.call_stack),
                "locals": copy.deepcopy(current_locals)
            })
            self._record_event(event, func_name, line, current_locals, None, node_id, parent_id)
            return self.trace_dispatch

        elif event == "line":
            node_id = self.id_stack[-1] if self.id_stack else None
            parent_id = self.id_stack[-2] if len(self.id_stack) >= 2 else None
            if self.call_stack:
                self.call_stack[-1]["line"] = line
                self.call_stack[-1]["locals"] = copy.deepcopy(current_locals)
            self._record_event(event, func_name, line, current_locals, None, node_id, parent_id)
            return self.trace_dispatch

        elif event == "return":
            ret_val = serialize_value(arg)
            node_id = self.id_stack[-1] if self.id_stack else None
            parent_id = self.id_stack[-2] if len(self.id_stack) >= 2 else None
            if self.call_stack:
                self.call_stack[-1]["line"] = line
                self.call_stack[-1]["locals"] = copy.deepcopy(current_locals)
            self._record_event(event, func_name, line, current_locals, ret_val, node_id, parent_id)
            if self.call_stack:
                self.call_stack.pop()
            if self.id_stack:
                self.id_stack.pop()
            return self.trace_dispatch

        return self.trace_dispatch

    def _record_event(self, event_type, func_name, line, current_locals, return_val, node_id, parent_id):
        adapter = self._select_adapter(current_locals)
        adapter_data = adapter.extract(
            current_locals, self.prev_locals, self.call_stack, event_type, return_val
        )

        event_payload = {
            "step": self.step_count,
            "event": event_type,
            "func": func_name,
            "line": line,
            "node_id": node_id,
            "parent_id": parent_id,
            "slice_preview": self._get_slice_preview(current_locals),
            "mode": adapter.mode,
            "title": adapter.title,
            "action": adapter_data.get("action", event_type.upper()),
            "return_val": return_val,
            "locals": current_locals,
            "call_stack": copy.deepcopy(self.call_stack),
            **adapter_data
        }

        self.events.append(event_payload)
        self.step_count += 1
        self.prev_locals = copy.deepcopy(current_locals)


# ==========================================
# 3. ENTRYPOINT DISCOVERY & FIXTURE RUNNER
# ==========================================
def has_top_level_calls(tree, func_names):
    """Checks if the user's script already invokes one of their functions at top level."""
    for node in tree.body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef, ast.Import, ast.ImportFrom)):
            continue
        for sub in ast.walk(node):
            if isinstance(sub, ast.Call) and isinstance(sub.func, ast.Name) and sub.func.id in func_names:
                return True
    return False


def pick_entry_function(tree, env):
    """Finds the top-level algorithm entry function (preferring callers over helpers like merge/partition)."""
    user_funcs = [n.name for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in env]
    if not user_funcs:
        return None

    called_by_others = set()
    for node in tree.body:
        if isinstance(node, ast.FunctionDef):
            for sub in ast.walk(node):
                if isinstance(sub, ast.Call) and isinstance(sub.func, ast.Name):
                    if sub.func.id in user_funcs and sub.func.id != node.name:
                        called_by_others.add(sub.func.id)

    roots = [fn for fn in user_funcs if fn not in called_by_others]
    chosen_name = roots[-1] if roots else user_funcs[-1]
    return env[chosen_name]


def main():
    source_code = sys.stdin.read()
    if not source_code.strip():
        print(json.dumps([]))
        return

    try:
        tree = ast.parse(source_code, filename=USER_FILENAME)
    except SyntaxError:
        print(json.dumps([]))
        return

    user_func_names = [n.name for n in tree.body if isinstance(n, ast.FunctionDef)]
    tracer = ExecutionTracer(user_func_names)
    code_obj = compile(tree, USER_FILENAME, "exec")

    env = {"__name__": "__main__"}
    captured_stdout = io.StringIO()
    real_stdout = sys.stdout

    try:
        sys.stdout = captured_stdout
        if has_top_level_calls(tree, set(user_func_names)):
            sys.settrace(tracer.trace_dispatch)
            exec(code_obj, env)
        else:
            exec(code_obj, env)
            target_func = pick_entry_function(tree, env)
            if target_func:
                sig = inspect.signature(target_func)
                params = list(sig.parameters.keys())
                test_graph = {
                    'A': ['B', 'C'], 'B': ['A', 'D', 'E'], 'C': ['A', 'F'],
                    'D': ['B'], 'E': ['B', 'F'], 'F': ['C', 'E']
                }
                test_array = [38, 27, 43, 3, 9, 82, 10]

                sys.settrace(tracer.trace_dispatch)
                if any(p in ('graph', 'adj', 'adj_list', 'tree') for p in params):
                    target_func(test_graph, 'A') if len(params) >= 2 else target_func(test_graph)
                elif len(params) == 3:
                    target_func(test_array, 0, len(test_array) - 1)
                else:
                    target_func(test_array)
    except Exception as e:
        sys.stderr.write(str(e))
    finally:
        sys.settrace(None)
        sys.stdout = real_stdout

    print(json.dumps(tracer.events))


if __name__ == "__main__":
    main()