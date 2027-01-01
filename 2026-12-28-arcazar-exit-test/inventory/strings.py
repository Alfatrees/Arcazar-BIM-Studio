"""Every string of the Python files named on the input, by Python's own parser: {file: [text]}."""
import ast, json, sys
sys.stdin.reconfigure(encoding="utf8"); sys.stdout.reconfigure(encoding="utf8")
def text(node):
    return "".join(v.value if isinstance(v, ast.Constant) else "{" + ast.unparse(v.value) + "}" for v in node.values)
def read(path):
    tree = ast.parse(open(path, encoding="utf8").read()); inside, out = set(), []
    for n in ast.walk(tree):
        if isinstance(n, ast.Expr) and isinstance(n.value, ast.Constant): inside.add(id(n.value))
        if isinstance(n, ast.JoinedStr):
            inside |= {id(v) for v in n.values}; out.append(text(n))
        elif isinstance(n, ast.Constant) and isinstance(n.value, str) and id(n) not in inside: out.append(n.value)
    return out
print(json.dumps({p: read(p) for p in json.load(sys.stdin)}))
