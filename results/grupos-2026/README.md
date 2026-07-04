# Evaluación del Modelo — GRUPOS 2026

**Período:** 2026-06-11 → 2026-06-28 · 72 partidos evaluados

---

## Resumen

| Métrica | Valor |
|---------|-------|
| Precisión 1X2 (Δλ ≤ 0.25 → empate) | **48/72 (66.7%)** |
| MAE goles local | 1.116 |
| MAE goles visitante | 0.938 |
| MAE goles totales | 1.619 |

## MAE de Goles

| Componente | MAE |
|------------|-----|
| Goles local | 1.116 |
| Goles visitante | 0.938 |
| Goles totales | 1.619 |

## Distribución 1X2: Real vs. Predicha

| Resultado | Real | Predicho |
|-----------|------|----------|
| Local (1) | 33 | 36 |
| Empate (X) | 20 | 13 |
| Visitante (2) | 19 | 23 |

## Matriz de Confusión (Real \ Predicho)

| \\ | Local | Empate | Visitante | Total |
|---|------|--------|-----------|-------|
| Local | 24 | 4 | 5 | 33 |
| Empate | 10 | 8 | 2 | 20 |
| Visitante | 2 | 1 | 16 | 19 |

## Precisión por Nivel de Confianza

| Rango prob. favorito | Partidos | Aciertos | Precisión |
|----------------------|----------|----------|-----------|
| 0%-49% | 18 | 11 | 61.1% |
| 50%-59% | 17 | 11 | 64.7% |
| 60%-69% | 24 | 18 | 75.0% |
| 70%-79% | 11 | 7 | 63.6% |
| 80%-89% | 2 | 1 | 50.0% |
