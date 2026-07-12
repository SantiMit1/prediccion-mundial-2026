# Evaluación del Modelo — CUARTOS 2026

**Período:** 2026-07-09 → 2026-07-12 · 4 partidos evaluados

---

## Resumen

| Métrica | Valor |
|---------|-------|
| Precisión 1X2 (Δλ ≤ 0.25 → empate) | **4/4 (100.0%)** |
| MAE goles local | 0.390 |
| MAE goles visitante | 0.428 |
| MAE goles totales | 0.723 |

## MAE de Goles

| Componente | MAE |
|------------|-----|
| Goles local | 0.390 |
| Goles visitante | 0.428 |
| Goles totales | 0.723 |

## Distribución 1X2: Real vs. Predicha

| Resultado | Real | Predicho |
|-----------|------|----------|
| Local (1) | 3 | 3 |
| Empate (X) | 0 | 0 |
| Visitante (2) | 1 | 1 |

## Matriz de Confusión (Real \ Predicho)

| \ | Local | Empate | Visitante | Total |
|---|------|--------|-----------|-------|
| Local | 3 | 0 | 0 | 3 |
| Empate | 0 | 0 | 0 | 0 |
| Visitante | 0 | 0 | 1 | 1 |

## Precisión por Nivel de Confianza

| Rango prob. favorito | Partidos | Aciertos | Precisión |
|----------------------|----------|----------|-----------|
| 0%-49% | 1 | 1 | 100.0% |
| 50%-59% | 1 | 1 | 100.0% |
| 60%-69% | 2 | 2 | 100.0% |

---

*Generado por `evaluate_dataset.py` — set=`cuartos-2026`*
