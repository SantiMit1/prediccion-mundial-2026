# Evaluación del Modelo — OCTAVOS 2026

**Período:** 2026-07-04 → 2026-07-07 · 8 partidos evaluados

---

## Resumen

| Métrica | Valor |
|---------|-------|
| Precisión 1X2 (Δλ ≤ 0.25 → empate) | **4/8 (50.0%)** |
| MAE goles local | 0.963 |
| MAE goles visitante | 1.348 |
| MAE goles totales | 1.732 |

## MAE de Goles

| Componente | MAE |
|------------|-----|
| Goles local | 0.963 |
| Goles visitante | 1.348 |
| Goles totales | 1.732 |

## Distribución 1X2: Real vs. Predicha

| Resultado | Real | Predicho |
|-----------|------|----------|
| Local (1) | 1 | 3 |
| Empate (X) | 1 | 1 |
| Visitante (2) | 6 | 4 |

## Matriz de Confusión (Real \ Predicho)

| \\ | Local | Empate | Visitante | Total |
|---|------|--------|-----------|-------|
| Local | 1 | 0 | 0 | 1 |
| Empate | 0 | 0 | 1 | 1 |
| Visitante | 2 | 1 | 3 | 6 |

## Precisión por Nivel de Confianza

| Rango prob. favorito | Partidos | Aciertos | Precisión |
|----------------------|----------|----------|-----------|
| 0%-49% | 3 | 0 | 0.0% |
| 50%-59% | 3 | 2 | 66.7% |
| 60%-69% | 2 | 2 | 100.0% |


---

*Generado por `evaluate_dataset.py` — set=`octavos-2026`*