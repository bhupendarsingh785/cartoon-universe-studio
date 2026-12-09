"""
improve.py — banao -> suno -> galti pakdo -> theek karo -> dobara. Apne aap, tez, do star par.

  python -m astra.improve stories/kaali_raat_ep1.story --rounds 6
  python -m astra.improve stories/kaali_raat_ep1.story --profile profiles/mera_style.json --engine kokoro

STAR 1 — MIX (poore episode ke knob):
  render -> kaan (features) -> critic score + kamiyaan -> knobs ki taraf 'step' jitna chalo.
  Behtar hua: rakho, kadam thoda bada. Bura hua: pichhle best par wapas, kadam aadha.
  TTS lines cache mein, isliye har round sirf mixing (seconds).

STAR 2 — LINE (har line alag):
  Judge ne jis line ko kam number diya (ya jo kirdaar ki baaki lines se alag aawaz lagi),
  uske liye zyada candidates + naya seed. Sirf wahi lines dobara bantin hain.
  Behtar hui to rakho, warna purani.

ANUBHAV (brain/memory.py):
  - is profile ke best knobs yaad -> agli baar wahin se shuru (kam rounds)
  - kaunsa fix kaam aaya, kaunsa nahi -> jo fix baar-baar fail hua uska kadam chhota
  - best-of-N mein kaunsa version jeeta -> agli baar wahi pehle

Output: output/<naam>_best.wav, _best_params.json, _improve_log.txt, _lines.json
"""
import argparse
import json
import os
import time

from .render import render_story, load_params, slug, ROOT
from .listener.features import analyze
from .listener.critic import score, critique, load_profile
from .brain.memory import Memory
from .utils import save_wav, save_mp3


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("story")
    ap.add_argument("--profile")
    ap.add_argument("--engine")
    ap.add_argument("--rounds", type=int, default=6)
    ap.add_argument("--line-rounds", type=int, default=2)
    ap.add_argument("--line-threshold", type=float, default=70)
    ap.add_argument("--params")
    ap.add_argument("--fresh", action="store_true", help="anubhav (memory) se shuru mat karo")
    ap.add_argument("--out", default=os.path.join(ROOT, "output"))
    ap.add_argument("--mp3", action="store_true")
    a = ap.parse_args(argv)

    target = load_profile(a.profile)
    prof_key = os.path.basename(a.profile) if a.profile else "default"
    mem = Memory()
    P = load_params(a.params)
    log = []

    def say(s):
        print(s)
        log.append(s)

    known, known_score = mem.best_params(prof_key)
    if known and not a.fresh and not a.params:
        P.update({k: v for k, v in known.items() if k != "line_overrides"})
        say(f"Anubhav se shuru: is profile ka pichhla best score {known_score}")

    name = slug(os.path.splitext(os.path.basename(a.story))[0])
    os.makedirs(a.out, exist_ok=True)

    def run(params):
        """Kul score = 70% poore episode ka (kaan) + 30% lines ka ausat (judge).
        Dono milkar: mix achha ho AUR har line achhi bani ho."""
        mix, stems, mx, _, _ = render_story(a.story, params, a.engine, quiet=True, memory=mem)
        an = analyze(mix, stems=stems, lines=mx.lines)
        ls = [l["judge"]["score"] for l in mx.lines if "judge" in l]
        line_avg = sum(ls) / len(ls) if ls else 100.0
        an["line_avg"] = round(line_avg, 1)
        return round(0.7 * score(an, target)[0] + 0.3 * line_avg, 1), mix, stems, an, mx

    # ------------------------------------------------ STAR 1: mix
    t_all = time.time()
    best = None
    step = 1.0
    last_top = None
    for r in range(1, a.rounds + 1):
        t0 = time.time()
        total, mix, stems, an, mx = run(P)
        issues, proposed = critique(an, target, P)
        worst = ", ".join(f"{i['name']}={i['value']}" for i in issues[:3]) or "koi nahi"
        say(f"[mix] round {r}: {total}/100 (episode {score(an, target)[0]}, lines {an['line_avg']}) "
            f"({time.time()-t0:.0f}s)  kamiyaan: {worst}")
        improved = best is None or total > best[0]
        if last_top:
            mem.record_fix(last_top, improved)
        if improved:
            best = [total, dict(P), mix, stems, an, mx]
            step = min(1.0, step * 1.2)
        else:
            step *= 0.5
            say(f"   behtar nahi hua -> pichhle best par wapas, kadam {step:.2f}")
            P = dict(best[1])
            issues, proposed = critique(best[4], target, P)
        if not issues or step < 0.15:
            say("   mix: " + ("lakshya mil gaya" if not issues else "aur sudhaar nahi"))
            break
        last_top = issues[0]["metric"]
        trust = mem.fix_trust(last_top)
        newP = dict(P)
        for k, v in proposed.items():
            if k in P and isinstance(v, (int, float)) and not isinstance(v, bool) and v != P[k]:
                nv = P[k] + (v - P[k]) * step * (0.5 + trust)
                newP[k] = int(round(nv)) if k == "candidates" else round(nv, 3)
        changed = {k: (P[k], newP[k]) for k in newP if newP[k] != P.get(k)}
        if not changed:
            break
        say("   badlaav: " + ", ".join(f"{k} {o}->{n}" for k, (o, n) in changed.items()))
        P = newP

    # ------------------------------------------------ STAR 2: lines
    P = dict(best[1])
    P["line_overrides"] = dict(P.get("line_overrides") or {})
    cur_lines = best[5].lines
    for lr in range(1, a.line_rounds + 1):
        weak = [l for l in cur_lines if l.get("engine") != "recorded" and "judge" in l and
                (l["judge"]["score"] < a.line_threshold or l["judge"].get("same_voice", 1) < 0.35)]
        if not weak:
            say(f"[line] round {lr}: sab lines {a.line_threshold}+ par, kuch theek karna nahi")
            break
        say(f"[line] round {lr}: {len(weak)} kamzor lines: " +
            ", ".join(f"{l['id']}({l['judge']['score']:.0f})" for l in weak[:10]))
        trial = dict(P)
        trial["line_overrides"] = dict(P["line_overrides"])
        for l in weak:
            o = dict(trial["line_overrides"].get(l["id"], {}))
            o["candidates"] = min(6, int(o.get("candidates", max(1, P["candidates"]))) + 2)
            o["seed_shift"] = int(o.get("seed_shift", 0)) + 1
            trial["line_overrides"][l["id"]] = o
        _, _, _, _, mx_t = run(trial)
        new_scores = {l["id"]: l["judge"]["score"] for l in mx_t.lines if "judge" in l}
        kept = [l["id"] for l in weak if new_scores.get(l["id"], 0) > l["judge"]["score"] + 1]
        for lid in kept:
            P["line_overrides"][lid] = trial["line_overrides"][lid]
        gain = sum(new_scores[i] - next(l["judge"]["score"] for l in weak if l["id"] == i) for i in kept)
        say(f"   {len(kept)}/{len(weak)} lines behtar huin (kul +{gain:.0f} line-points)")
        if not kept:
            break
        total, mix, stems, an, mx = run(P)
        cur_lines = mx.lines
        # lines badalne se timing/pitch badli -> mix ko ek baar phir tune karo
        issues, proposed = critique(an, target, P)
        if issues:
            P2 = dict(P)
            for k, v in proposed.items():
                if k in P and k not in ("candidates", "line_overrides") and isinstance(v, (int, float)) \
                        and not isinstance(v, bool):
                    P2[k] = round(P[k] + (v - P[k]) * 0.5, 3)
            t2, m2, s2, an2, mx2 = run(P2)
            if t2 > total:
                P, total, mix, stems, an, mx = P2, t2, m2, s2, an2, mx2
                cur_lines = mx.lines
        say(f"   dobara tune: {total}/100 (episode {score(an, target)[0]}, lines {an['line_avg']})")
        if total >= best[0] - 1.0:      # lines behtar + mix lagbhag utna hi achha = rakho
            best = [total, dict(P), mix, stems, an, mx]
        else:
            say("   mix bahut gira, line badlaav waapas")
            P = dict(best[1])
            break

    # ------------------------------------------------ save
    total, P, mix, stems, an, mx = best
    wav = os.path.join(a.out, f"{name}_best.wav")
    save_wav(wav, mix)
    if a.mp3:
        save_mp3(wav, wav[:-4] + ".mp3")
    with open(os.path.join(a.out, f"{name}_best_params.json"), "w") as f:
        json.dump(P, f, indent=2, ensure_ascii=False)
    with open(os.path.join(a.out, f"{name}_lines.json"), "w", encoding="utf-8") as f:
        json.dump(mx.lines, f, ensure_ascii=False, indent=1, default=float)
    if mem.offer_params(prof_key, {k: v for k, v in P.items() if k != "line_overrides"}, total):
        say("   anubhav mein naya best save hua")
    mem.save()
    say(f"\nSABSE ACHHA: {total}/100 -> {wav}  (kul {time.time()-t_all:.0f}s)")
    _, issues_left = None, critique(an, target, {})[0]
    if issues_left:
        say("Jo abhi bhi baaki hai:")
        for i in issues_left[:5]:
            say(f"  - {i['name']}: {i['advice']}")
    with open(os.path.join(a.out, f"{name}_improve_log.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(log))
    return total


if __name__ == "__main__":
    main()
