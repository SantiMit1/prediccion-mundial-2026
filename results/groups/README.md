# Evaluación del Modelo — FASE DE GRUPOS

**Mundial 2026** · 2026-06-11 → 2026-06-28 · 72 partidos evaluados

---

## Precisión 1X2 (Probabilístico)

El modelo acierta **47/72** (65.3%) resultados 1X2 usando 
la predicción probabilística (favorito con mayor probabilidad Poisson).

## MAE de Goles

| Componente | MAE |
|------------|-----|
| Goles local | 1.133 |
| Goles visitante | 0.929 |
| Goles totales | 1.630 |

## Distribución 1X2: Real vs. Predicha

| Resultado | Real | Predicho |
|-----------|------|----------|
| Local (1) | 34 | 35 |
| Empate (X) | 20 | 11 |
| Visitante (2) | 18 | 26 |

## Matriz de Confusión (Real \ Predicho)

| \\ | Local | Empate | Visitante | Total |
|---|------|--------|-----------|-------|
| Local | 24 | 4 | 6 | 34 |
| Empate | 11 | 6 | 3 | 20 |
| Visitante | 0 | 1 | 17 | 18 |

## Precisión por Nivel de Confianza

| Rango prob. favorito | Partidos | Aciertos | Precisión |
|----------------------|----------|----------|-----------|
| 0%-49% | 22 | 12 | 54.5% |
| 50%-59% | 14 | 11 | 78.6% |
| 60%-69% | 26 | 19 | 73.1% |
| 70%-79% | 10 | 5 | 50.0% |

---

*Generado por `evaluate_phase.py` — phase=`groups`*