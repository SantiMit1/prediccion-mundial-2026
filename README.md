# Predicción Mundial 2026

## Descripción del proyecto

Este proyecto predice partidos de fútbol internacional, en particular los del Mundial FIFA 2026, estimando la cantidad de goles que anota cada selección. La predicción de goles se transforma luego en probabilidades de resultado (local, empate, visitante), over 2.5 y ambos equipos anotan (BTTS).

El pipeline se compone de cuatro pasos:

1. **Dataset histórico**: `data/results.csv` contiene los partidos internacionales crudos; `data/former_names.csv` normaliza nombres históricos de selecciones. El resultado enriquecido se persiste en `data/results_enriched.csv`.
2. **Feature engineering**: para cada partido se calculan ratings Elo, estadísticas de los últimos 5 encuentros y fuerzas de ataque/defensa mediante Dixon-Coles. Todas las features usan únicamente información disponible antes del partido.
3. **Modelo de goles**: un XGBoost con `MultiOutputRegressor` predice el par de tasas esperadas `[λ_home, λ_away]` a partir de las features anteriores.
4. **Poisson y probabilidades**: en inferencia, los λ se convierten en una matriz de marcadores exactos con distribución de Poisson, de la cual se derivan las probabilidades de cada mercado.

> **Aclaración sobre `results/`**: las predicciones de cada partido se generaron **antes** de que el partido se jugara y después se compararon con el resultado real. No son un backtest retrospectivo ni una simulación del torneo.

---

## Resultados del Mundial 2026

Evaluación pre-partido sobre 100 partidos reales del Mundial 2026. La accuracy 1X2 considera empate cuando `|Δλ| ≤ 0.25`.

| Ronda | Período | Partidos | Aciertos 1X2 | MAE local | MAE visitante | MAE total |
|---|---|---:|---:|---:|---:|---:|
| [Grupos](results/grupos-2026/README.md) | 2026-06-11 → 2026-06-28 | 72 | 48/72 (66.7%) | 1.116 | 0.938 | 1.619 |
| [R32 (dieciseisavos)](results/r32-2026/README.md) | 2026-06-28 → 2026-07-04 | 16 | 15/16 (93.8%) | 0.554 | 0.764 | 1.129 |
| [Octavos](results/octavos-2026/README.md) | 2026-07-04 → 2026-07-07 | 8 | 4/8 (50.0%) | 0.963 | 1.348 | 1.732 |
| [Cuartos](results/cuartos-2026/README.md) | 2026-07-09 → 2026-07-12 | 4 | 4/4 (100.0%) | 0.390 | 0.428 | 0.723 |
| **Total** | — | **100** | **71/100 (71.0%)** | — | — | — |

### Distribución 1X2: real vs. predicha

| Resultado | Real | Predicha |
|---|---:|---:|
| Local (1) | 48 | 54 |
| Empate (X) | 24 | 16 |
| Visitante (2) | 28 | 30 |


Cada subcarpeta de `results/` incluye su propio README con la matriz de confusión y la precisión por nivel de confianza.

---

## Demo

El repositorio incluye un dashboard estático en `docs/` generado por `src/build_dashboard.py`. Es una visualización de las predicciones pre-partido, no una simulación del torneo.

- **Regenerar**: `python src/build_dashboard.py`
- **Verlo localmente**: `python -m http.server -d docs 8000` y abrir http://localhost:8000
- **Publicado en GitHub Pages**: https://santimit1.github.io/prediccion-mundial-2026/

---


### Feature engineering (`src/build_dataset.py`, `src/dixon_coles.py`)

**Rating Elo.** Cada selección parte de un Elo base de 1500 y se actualiza tras cada partido:

```
nuevo_elo = elo_anterior + K × (resultado_real - resultado_esperado)
```

- `K` según el torneo:
  - 60: FIFA World Cup.
  - 40: eliminatorias (World Cup qualification, Euro qualification, African Cup of Nations qualification, AFC Asian Cup qualification, Gold Cup qualification).
  - 50: copas continentales (UEFA Euro, Copa América, African Cup of Nations, AFC Asian Cup, Gold Cup, Confederations Cup, Oceania Nations Cup).
  - 35: UEFA Nations League y CONCACAF Nations League.
  - 20: amistosos (`Friendly`).
  - 30: valor por defecto (`DEFAULT_K`) para torneos no listados.
- `resultado_real`: 1.0 victoria, 0.5 empate, 0.0 derrota.
- `resultado_esperado`: función sigmoide de la diferencia de Elo, con una ventaja de localía de 100 puntos Elo que se anula en partidos neutrales.

**Ventana de últimos 5 partidos.** Antes de cada partido se calculan, por equipo: `elo_change_last_5`, `wins_last_5`, `goals_for_last_5` y `goals_against_last_5`.

**Dixon-Coles.** Se estiman fuerzas de ataque y defensa por equipo asumiendo goles de Poisson:

```
log(λ_local)  = ataque_local  + defensa_visitante + ventaja_localía
log(λ_visita) = ataque_visitante + defensa_local
```

Los parámetros se ajustan por máxima verosimilitud (MLE) con `scipy.optimize.minimize` y restricciones de suma cero sobre ataques y defensas. Por su costo computacional, el modelo se recalcula cada 1000 partidos usando los últimos 4 años de datos, con un mínimo de 200 partidos.

### Modelo de goles (`src/train_goals_model.py`)

**Arquitectura.** XGBoost envuelto en `MultiOutputRegressor` de scikit-learn, con dos salidas simultáneas:

```
[λ_home, λ_away] = modelo(features)
```

Las features incluyen Elo, ventana de 5 partidos y fuerzas Dixon-Coles, más dummies one-hot del tipo de torneo.

**Split temporal.** El dataset se ordena cronológicamente y se divide 80/20: aproximadamente 40 000 partidos para entrenamiento y 10 000 para test. El conjunto de test son los partidos más recientes, lo que reproduce el uso real del modelo.

**Hiperparámetros.**

| Parámetro | Valor |
|---|---:|
| `n_estimators` | 650 |
| `max_depth` | 5 |
| `learning_rate` | 0.0146 |
| `subsample` | 0.709 |
| `colsample_bytree` | 0.951 |
| `min_child_weight` | 10 |
| `reg_alpha` | 9.86 |
| `reg_lambda` | 2.56 |
| `gamma` | 2.90 |

**Métricas en test.**

| Métrica | Valor |
|---|---:|
| MAE goles local | 1.022 |
| MAE goles visitante | 0.837 |
| MAE general | 0.930 |
| RMSE general | 1.235 |
| Accuracy 1X2 | 59.3% |

La accuracy 1X2 se calcula considerando empate cuando la diferencia entre los goles esperados es menor a 0.25 (`|Δλ| ≤ 0.25`).

### Inferencia y probabilidades (`src/predict_match.py`)

Con `[λ_home, λ_away]` se construye una matriz de Poisson de marcadores exactos para 0 a 10 goles por equipo. A partir de esa matriz se obtienen:

- `P(1)`, `P(X)` y `P(2)`, sumando las celdas correspondientes.
- `P(over 2.5)`, sumando las celdas con más de 2.5 goles totales.
- `P(BTTS)`, sumando las celdas donde ambos equipos anotan al menos un gol.

En cancha neutral, la predicción se promedia con la versión que intercambia home y away, de modo que se elimina el sesgo de localía.
