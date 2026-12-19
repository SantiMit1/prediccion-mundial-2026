#!/usr/bin/env python3
"""Genera docs/data.json a partir de los CSV de resultados del Mundial 2026.

Schema de salida (JSON UTF-8, determinístico):
- summary: matches, correct, accuracy, mae{home,away,total} y
  distribution{real,predicted} globales.
- rounds[]: id, name, short, period{start,end}, summary{matches,correct,
  accuracy,mae}, distribution, confusion{labels,matrix},
  confidence[{range,min,max,matches,correct,accuracy}] y matches[].
- matches[]: partidos de todas las rondas ordenados por ronda y fecha, con
  id, round, round_name, date, home_team, away_team, home_goals, away_goals,
  exp_home, exp_away, probs{home,draw,away}, actual, predicted, correct y
  pred_prob.
"""

import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUTPUT_PATH = ROOT / "docs" / "data.json"

ROUNDS = [
    {
        "id": "grupos",
        "name": "Fase de grupos",
        "short": "Grupos",
        "dir": "grupos-2026",
    },
    {
        "id": "r32",
        "name": "Dieciseisavos de final",
        "short": "R32",
        "dir": "r32-2026",
    },
    {
        "id": "octavos",
        "name": "Octavos de final",
        "short": "Octavos",
        "dir": "octavos-2026",
    },
    {
        "id": "cuartos",
        "name": "Cuartos de final",
        "short": "Cuartos",
        "dir": "cuartos-2026",
    },
]

RESULT_LABELS = ("1", "X", "2")

CONFIDENCE_BUCKETS = [
    (0, 49, "0%-49%", 50),
    (50, 59, "50%-59%", 60),
    (60, 69, "60%-69%", 70),
    (70, 79, "70%-79%", 80),
    (80, 89, "80%-89%", 90),
    (90, 100, "90%-100%", 101),
]

# Totales conocidos documentados en results/*/README.md
EXPECTED_ROUND_STATS = {
    "grupos": {"matches": 72, "correct": 48, "mae": (1.116, 0.938, 1.619)},
    "r32": {"matches": 16, "correct": 15, "mae": (0.554, 0.764, 1.129)},
    "octavos": {"matches": 8, "correct": 4, "mae": (0.963, 1.348, 1.732)},
    "cuartos": {"matches": 4, "correct": 4, "mae": (0.390, 0.428, 0.723)},
}
EXPECTED_CONFIDENCE = {
    "grupos": [(18, 11), (17, 11), (24, 18), (11, 7), (2, 1)],
    "r32": [(8, 7), (2, 2), (4, 4), (2, 2)],
    "octavos": [(3, 0), (3, 2), (2, 2)],
    "cuartos": [(1, 1), (1, 1), (2, 2)],
}
# Tablas "Distribución 1X2: Real vs. Predicha" de results/*/README.md
EXPECTED_DISTRIBUTION = {
    "grupos": {
        "real": {"1": 33, "X": 20, "2": 19},
        "predicted": {"1": 36, "X": 13, "2": 23},
    },
    "r32": {
        "real": {"1": 11, "X": 3, "2": 2},
        "predicted": {"1": 12, "X": 2, "2": 2},
    },
    "octavos": {
        "real": {"1": 1, "X": 1, "2": 6},
        "predicted": {"1": 3, "X": 1, "2": 4},
    },
    "cuartos": {
        "real": {"1": 3, "X": 0, "2": 1},
        "predicted": {"1": 3, "X": 0, "2": 1},
    },
}
# Matrices "Matriz de Confusión (Real \\ Predicho)" de results/*/README.md
EXPECTED_CONFUSION = {
    "grupos": [[24, 4, 5], [10, 8, 2], [2, 1, 16]],
    "r32": [[11, 0, 0], [1, 2, 0], [0, 0, 2]],
    "octavos": [[1, 0, 0], [0, 0, 1], [2, 1, 3]],
    "cuartos": [[3, 0, 0], [0, 0, 0], [0, 0, 1]],
}
EXPECTED_GLOBAL_CONFUSION = [
    [sum(EXPECTED_CONFUSION[rid][i][j] for rid in EXPECTED_CONFUSION) for j in range(3)]
    for i in range(3)
]
EXPECTED_GLOBAL = {
    "matches": 100,
    "correct": 71,
    "real": {"1": 48, "X": 24, "2": 28},
    "predicted": {"1": 54, "X": 16, "2": 30},
}


class ValidationError(Exception):
    pass


def check(condition, message):
    if not condition:
        raise ValidationError(message)


def load_csv(round_dir):
    path = ROOT / "results" / round_dir / "results.csv"
    with open(path, "r", encoding="utf-8-sig", newline="") as handle:
        rows = list(csv.DictReader(handle))
    return rows


def parse_match(row, round_meta, match_index):
    actual = row["actual_result"].strip()
    predicted = row["prob_result"].strip()
    check(actual in RESULT_LABELS, f"actual_result inválido: {actual!r}")
    check(predicted in RESULT_LABELS, f"prob_result inválido: {predicted!r}")

    home_win = float(row["home_win_pct"])
    draw = float(row["draw_pct"])
    away_win = float(row["away_win_pct"])
    pct_by_result = {"1": home_win, "X": draw, "2": away_win}

    prob_result_pct = row.get("prob_result_pct")
    if prob_result_pct is not None and prob_result_pct.strip() != "":
        pred_prob = float(prob_result_pct)
    else:
        pred_prob = pct_by_result[predicted]

    return {
        "id": f"{round_meta['id']}-{match_index:03d}",
        "round": round_meta["id"],
        "round_name": round_meta["name"],
        "date": row["date"].strip(),
        "home_team": row["home_team"].strip(),
        "away_team": row["away_team"].strip(),
        "home_goals": int(row["home_goals"]),
        "away_goals": int(row["away_goals"]),
        "exp_home": float(row["expected_home_goals"]),
        "exp_away": float(row["expected_away_goals"]),
        "probs": {
            "home": home_win,
            "draw": draw,
            "away": away_win,
        },
        "actual": actual,
        "predicted": predicted,
        "correct": actual == predicted,
        "pred_prob": pred_prob,
    }


def compute_mae(matches):
    count = len(matches)
    home = sum(abs(m["exp_home"] - m["home_goals"]) for m in matches) / count
    away = sum(abs(m["exp_away"] - m["away_goals"]) for m in matches) / count
    total = sum(
        abs((m["exp_home"] + m["exp_away"]) - (m["home_goals"] + m["away_goals"]))
        for m in matches
    ) / count
    return {"home": home, "away": away, "total": total}


def compute_distribution(matches):
    real = {label: 0 for label in RESULT_LABELS}
    predicted = {label: 0 for label in RESULT_LABELS}
    for match in matches:
        real[match["actual"]] += 1
        predicted[match["predicted"]] += 1
    return {"real": real, "predicted": predicted}


def summarize_round(matches):
    count = len(matches)
    correct = sum(1 for m in matches if m["correct"])
    return {
        "matches": count,
        "correct": correct,
        "accuracy": correct / count,
        "mae": compute_mae(matches),
    }


def compute_confusion(matches):
    index = {label: i for i, label in enumerate(RESULT_LABELS)}
    matrix = [[0] * len(RESULT_LABELS) for _ in RESULT_LABELS]
    for match in matches:
        matrix[index[match["actual"]]][index[match["predicted"]]] += 1
    return {"labels": list(RESULT_LABELS), "matrix": matrix}


def confidence_bucket_index(prob):
    for idx, (_low, _high, _label, upper_exclusive) in enumerate(CONFIDENCE_BUCKETS):
        if prob < upper_exclusive:
            return idx
    raise ValidationError(f"probabilidad fuera de rango: {prob!r}")


def compute_confidence(matches):
    buckets = [
        {"min": low, "max": high, "range": label, "matches": 0, "correct": 0}
        for low, high, label, _upper in CONFIDENCE_BUCKETS
    ]
    for match in matches:
        prob = match["pred_prob"]
        check(
            0 <= prob <= 100,
            f"pred_prob fuera de rango [0, 100] en {match['id']}: {prob!r}",
        )
        idx = confidence_bucket_index(prob)
        buckets[idx]["matches"] += 1
        if match["correct"]:
            buckets[idx]["correct"] += 1

    result = []
    for bucket in buckets:
        if bucket["matches"] == 0:
            continue
        result.append(
            {
                "range": bucket["range"],
                "min": bucket["min"],
                "max": bucket["max"],
                "matches": bucket["matches"],
                "correct": bucket["correct"],
                "accuracy": bucket["correct"] / bucket["matches"],
            }
        )
    return result


def build_data():
    rounds = []
    all_matches = []

    for round_meta in ROUNDS:
        raw_rows = load_csv(round_meta["dir"])
        # Orden estable: fecha ascendente y, a igual fecha, orden original del CSV.
        ordered_rows = [
            row
            for _original_index, row in sorted(
                enumerate(raw_rows), key=lambda pair: (pair[1]["date"].strip(), pair[0])
            )
        ]
        matches = [
            parse_match(row, round_meta, match_index)
            for match_index, row in enumerate(ordered_rows, start=1)
        ]

        dates = [m["date"] for m in matches]
        summary = summarize_round(matches)
        distribution = compute_distribution(matches)

        rounds.append(
            {
                "id": round_meta["id"],
                "name": round_meta["name"],
                "short": round_meta["short"],
                "period": {"start": min(dates), "end": max(dates)},
                "summary": summary,
                "distribution": distribution,
                "confusion": compute_confusion(matches),
                "confidence": compute_confidence(matches),
                "matches": matches,
            }
        )
        all_matches.extend(matches)

    global_summary_base = summarize_round(all_matches)
    global_summary = {
        "matches": global_summary_base["matches"],
        "correct": global_summary_base["correct"],
        "accuracy": global_summary_base["accuracy"],
        "mae": global_summary_base["mae"],
        "distribution": compute_distribution(all_matches),
    }

    return {
        "summary": global_summary,
        "rounds": rounds,
        "matches": all_matches,
    }


def validate(data):
    summary = data["summary"]
    check(
        summary["matches"] == EXPECTED_GLOBAL["matches"],
        f"Total de partidos: esperado {EXPECTED_GLOBAL['matches']}, obtenido {summary['matches']}",
    )
    check(
        summary["correct"] == EXPECTED_GLOBAL["correct"],
        f"Total de aciertos: esperado {EXPECTED_GLOBAL['correct']}, obtenido {summary['correct']}",
    )
    check(
        summary["distribution"]["real"] == EXPECTED_GLOBAL["real"],
        f"Distribución real global: esperada {EXPECTED_GLOBAL['real']}, obtenida {summary['distribution']['real']}",
    )
    check(
        summary["distribution"]["predicted"] == EXPECTED_GLOBAL["predicted"],
        f"Distribución predicha global: esperada {EXPECTED_GLOBAL['predicted']}, obtenida {summary['distribution']['predicted']}",
    )

    expected_round_ids = [meta["id"] for meta in ROUNDS]
    obtained_round_ids = [round_data["id"] for round_data in data["rounds"]]
    check(
        obtained_round_ids == expected_round_ids,
        f"Rondas: esperadas {expected_round_ids}, obtenidas {obtained_round_ids}",
    )
    global_confusion = [[0] * len(RESULT_LABELS) for _ in RESULT_LABELS]

    for round_data in data["rounds"]:
        round_id = round_data["id"]
        expected = EXPECTED_ROUND_STATS[round_id]
        summary_round = round_data["summary"]
        check(
            summary_round["matches"] == expected["matches"],
            f"[{round_id}] partidos: esperado {expected['matches']}, obtenido {summary_round['matches']}",
        )
        check(
            summary_round["correct"] == expected["correct"],
            f"[{round_id}] aciertos: esperado {expected['correct']}, obtenido {summary_round['correct']}",
        )
        obtained_mae = (
            round(summary_round["mae"]["home"], 3),
            round(summary_round["mae"]["away"], 3),
            round(summary_round["mae"]["total"], 3),
        )
        check(
            obtained_mae == expected["mae"],
            f"[{round_id}] MAE (Equipo A, Equipo B, total): esperado {expected['mae']}, obtenido {obtained_mae}",
        )

        obtained_confidence = [
            (bucket["matches"], bucket["correct"]) for bucket in round_data["confidence"]
        ]
        check(
            obtained_confidence == EXPECTED_CONFIDENCE[round_id],
            f"[{round_id}] confianza: esperado {EXPECTED_CONFIDENCE[round_id]}, obtenido {obtained_confidence}",
        )

        expected_distribution = EXPECTED_DISTRIBUTION[round_id]
        check(
            round_data["distribution"] == expected_distribution,
            f"[{round_id}] distribución real/predicha: esperada {expected_distribution}, obtenida {round_data['distribution']}",
        )

        confusion = round_data["confusion"]
        expected_confusion = EXPECTED_CONFUSION[round_id]
        check(
            confusion["labels"] == list(RESULT_LABELS),
            f"[{round_id}] etiquetas de confusión: esperadas {list(RESULT_LABELS)}, obtenidas {confusion['labels']}",
        )
        check(
            confusion["matrix"] == expected_confusion,
            f"[{round_id}] matriz de confusión: esperada {expected_confusion}, obtenida {confusion['matrix']}",
        )
        for i in range(len(RESULT_LABELS)):
            for j in range(len(RESULT_LABELS)):
                global_confusion[i][j] += confusion["matrix"][i][j]

    check(
        global_confusion == EXPECTED_GLOBAL_CONFUSION,
        f"Matriz de confusión global: esperada {EXPECTED_GLOBAL_CONFUSION}, obtenida {global_confusion}",
    )


def print_summary(data):
    summary = data["summary"]
    mae = summary["mae"]
    print("Resumen global")
    print(
        f"  Partidos: {summary['matches']} | Aciertos: {summary['correct']} "
        f"({summary['accuracy'] * 100:.1f}%)"
    )
    print(
        f"  MAE: Equipo A={mae['home']:.3f} Equipo B={mae['away']:.3f} total={mae['total']:.3f}"
    )
    print(
        "  Distribución real: "
        + " ".join(f"{k}={summary['distribution']['real'][k]}" for k in RESULT_LABELS)
        + " | predicha: "
        + " ".join(f"{k}={summary['distribution']['predicted'][k]}" for k in RESULT_LABELS)
    )
    print("\nPor ronda")
    for round_data in data["rounds"]:
        round_summary = round_data["summary"]
        round_mae = round_summary["mae"]
        print(
            f"  {round_data['name']} [{round_data['period']['start']}..{round_data['period']['end']}]: "
            f"{round_summary['correct']}/{round_summary['matches']} "
            f"({round_summary['accuracy'] * 100:.1f}%) | "
            f"MAE {round_mae['home']:.3f}/{round_mae['away']:.3f}/{round_mae['total']:.3f}"
        )
        for bucket in round_data["confidence"]:
            print(
                f"    confianza {bucket['range']}: "
                f"{bucket['correct']}/{bucket['matches']} ({bucket['accuracy'] * 100:.1f}%)"
            )


def main():
    try:
        data = build_data()
        validate(data)
    except ValidationError as exc:
        print(f"ERROR de validación: {exc}", file=sys.stderr)
        return 1

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    serialized = json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
    with open(OUTPUT_PATH, "w", encoding="utf-8", newline="\n") as handle:
        handle.write(serialized)

    print_summary(data)
    print(f"\nEscrito {OUTPUT_PATH}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
