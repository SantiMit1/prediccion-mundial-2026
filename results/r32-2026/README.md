# Evaluación del Modelo — R32 2026

**Período:** 2026-06-28 → 2026-07-04 · 16 partidos evaluados

---

## Resumen

| Métrica | Valor |
|---------|-------|
| Precisión 1X2 (Δλ ≤ 0.25 → empate) | **15/16 (93.8%)** |
| MAE goles local | 0.554 |
| MAE goles visitante | 0.764 |
| MAE goles totales | 1.129 |

## MAE de Goles

| Componente | MAE |
|------------|-----|
| Goles local | 0.554 |
| Goles visitante | 0.764 |
| Goles totales | 1.129 |

## Distribución 1X2: Real vs. Predicha

| Resultado | Real | Predicho |
|-----------|------|----------|
| Local (1) | 11 | 12 |
| Empate (X) | 3 | 2 |
| Visitante (2) | 2 | 2 |

## Matriz de Confusión (Real \ Predicho)

| \\ | Local | Empate | Visitante | Total |
|---|------|--------|-----------|-------|
| Local | 11 | 0 | 0 | 11 |
| Empate | 1 | 2 | 0 | 3 |
| Visitante | 0 | 0 | 2 | 2 |

## Precisión por Nivel de Confianza

| Rango prob. favorito | Partidos | Aciertos | Precisión |
|----------------------|----------|----------|-----------|
| 0%-49% | 8 | 7 | 87.5% |
| 50%-59% | 2 | 2 | 100.0% |
| 60%-69% | 4 | 4 | 100.0% |
| 70%-79% | 2 | 2 | 100.0% |


---

*Generado por `evaluate_dataset.py` — set=`r32-2026`*