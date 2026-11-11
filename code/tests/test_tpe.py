import math
from heretic_mini.search import Float, Categorical
from heretic_mini.tpe import TPE, RandomSearch, nondominated_sort, hypervolume_2d

def zdt1(x):
    f1 = x["x0"]; g = 1 + 9 * sum(x[f"x{i}"] for i in range(1, 5)) / 4
    return f1, g * (1 - math.sqrt(f1 / g)) + (0.1 if x["c"] == "b" else 0)

space = [Float(f"x{i}", 0, 1) for i in range(5)] + [Categorical("c", ("a", "b"))]

def run(S, seed):
    s = S(space, n_startup=20, seed=seed); Y = []
    for _ in range(120):
        x = s.ask(); y = zdt1(x); s.tell(x, y); Y.append(y)
    front = [Y[i] for i in nondominated_sort(Y)[0]]
    return hypervolume_2d(front, (1.1, 11.0))

def test_tpe_beats_random():
    t = sum(run(TPE, s) for s in range(3)) / 3
    r = sum(run(RandomSearch, s) for s in range(3)) / 3
    print("tpe", t, "random", r)
    assert t > r

if __name__ == "__main__":
    test_tpe_beats_random()
