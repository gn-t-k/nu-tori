"""1つ聞くと、1食の kcal のずれがどれだけ減るかの試算。API は使わない。
前提: 材料の量は、推定の量を中心に、ばらつき s（対数正規）で独立にずれる。食品の取り違えは入れない。
答えると、その材料のずれは 10% に縮む。使い方: python3 simulate.py items.json"""
import json, sys, random, re, statistics as st, collections
random.seed(1)
rows = json.load(open(sys.argv[1]))
SOUP = re.compile("スープ|つゆ|みそ汁|味噌汁")
def kcal(i):
    n, g, p = i["name"], i["grams"], i.get("per100") or 0
    if i.get("number") and i.get("number").startswith("011") and "もち米" in (i.get("food") or ""): p = 156   # 検索の先頭がもち米になるので精白米のめしの値に直す
    elif SOUP.search(n) and g >= 100: p = min(p, 25)                                             # 濃縮だしや味噌そのものに当たった汁を、飲む濃さに直す
    elif "カレー" in n and g >= 100: p = 110                                                      # 固形のルウに当たったカレーソース
    elif "ゼロ" in n: p = 0
    return g * p / 100
def kind(i):
    f, n, q = i.get("food") or "", i["name"], i["query"]
    if re.search("スープ|つゆ|ソース|たれ|汁|衣|皮|小麦粉|パン粉", n): return "汁・ソース・衣"
    if "水稲めし" in q or re.search("飯|ごはん|ライス", n): return "ご飯"
    if re.search("麺|めん|うどん|そば|パスタ", n): return "麺"
    if "パン" in n or "バンズ" in n: return "パン"
    if re.search("油|ラード|バター|マヨ|ドレ", n) and "油揚げ" not in n: return "油・マヨネーズ"
    if "肉類＞" in f or re.search("肉|チャーシュー|ハンバーグ|焼き豚|カツ", n): return "肉"
    if "いも" in f: return "いも"
    if "飲料" in f or "牛乳" in f: return "飲みもの"
    return "そのほか"
meals = []
for r in rows:
    its = collections.defaultdict(float)
    for i in r["items"]: its[(kind(i), i["dish"])] += kcal(i)
    if its: meals.append((r["id"], dict(its)))
ids = {m[0] for m in meals}
print("食事", len(ids), "推定", len(meals), "1食の kcal 中央", round(st.median(sum(m[1].values()) for m in meals)))
tot = collections.Counter(); top = collections.Counter(); var = collections.Counter()
for _, its in meals:
    T = sum(v*v for v in its.values()) or 1
    for (k, _), v in its.items(): tot[k] += v; var[k] += v*v/T/len(meals)
    top[max(its, key=its.get)[0]] += 1
S = sum(tot.values())
print("種類 | kcalに占める割合 | ずれの大きさ(分散)に占める割合 | 1食でいちばん響く回の割合")
for k, v in tot.most_common(): print(f"  {k} {v/S:.0%} {var[k]:.0%} {top[k]/len(meals):.0%}")
STAPLE = {"ご飯", "麺", "パン"}
def run(s, pick, thr, shared=0.0, N=300):
    b = []; a = []; asked = 0; ba = []; aa = []
    for _, its in meals:
        cand = {k: v for k, v in its.items() if pick(k[0]) and v >= thr}
        q = max(cand, key=cand.get) if cand else None
        asked += q is not None
        for _ in range(N):
            c = random.gauss(0, s*shared**.5)
            e = {k: v*(2.718281828**(c + random.gauss(0, s*(1-shared)**.5)) - 1) for k, v in its.items()}
            x = abs(sum(e.values()))
            if q: e[q] = its[q]*random.gauss(0, .1)
            y = abs(sum(e.values())); b.append(x); a.append(y)
            if q: ba.append(x); aa.append(y)
    return asked/len(meals), st.mean(b), st.mean(a), (st.mean(ba), st.mean(aa)) if ba else (0, 0)
P = {"主食だけ": lambda k: k in STAPLE, "ご飯だけ": lambda k: k == "ご飯", "肉も": lambda k: k in STAPLE | {"肉"}, "何でも": lambda k: True}
for s in (.2, .35, .5):
    for sh in (0, .5):
        print(f"\nばらつき {s} 共通のずれ {sh}")
        for n, p in P.items():
            for thr in ((0, 200, 300, 400) if n == "主食だけ" and s == .35 and sh == 0 else (200,)):
                f, b, a, (x, y) = run(s, p, thr, sh)
                print(f"  {n} {thr}kcal以上なら聞く: 聞く {f:.0%} 全体 {b:.0f}→{a:.0f} ({a/b-1:+.0%}) 聞いた食事 {x:.0f}→{y:.0f} ({(y/x-1) if x else 0:+.0%})")
spread = [(max(v)-min(v))/st.mean(v) for v in ([sum(x for (k, _), x in m[1].items() if k == "ご飯") for m in meals if m[0] == i] for i in ids) if len(v) == 3 and min(v) > 0]
print("\n同じ入力を3回推定したときのご飯の量の幅（最大-最小/平均）平均 %.0f%%、3回とも同じ %d/%d" % (100*st.mean(spread), sum(x == 0 for x in spread), len(spread)))
