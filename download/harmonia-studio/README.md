# Harmonia Studio — moteur spatial

Moteur spatial et couche de persistance pour Harmonia Studio (salon
résidentiel, premier cas d'usage). JavaScript ESM pur, sans dépendance,
exécutable dans Node (tests, CLI) et dans le navigateur (production).

## Démarrer

```bash
npm test                 # 121 tests automatisés — tous verts
node demo/cli-demo.js    # démonstration en ligne de commande
# Servir demo/browser-demo.html via un serveur statique (ESM natif)
```

Aucune installation : pas de `npm install`, pas de compilation, pas de
dépendance externe. Node ≥ 18 requis pour les tests.

## Organisation

- `src/core/` — géométrie pure (vector2, rect, OBB SAT, polygon, transform,
  units). Aucune dépendance, testable dans Node.
- `src/domain/` — pièce + ouvertures, mobilier, catalogue salon (13
  références), disposition, projet. Factories immuables + validation de forme.
- `src/validation/` — limites, collisions, balayage portes, obstruction
  fenêtres, dégagement murs, circulation, distance TV. Rapport erreurs /
  avertissements, codes stables, messages français.
- `src/layout/` — opérations immuables, undo/redo borné, contrôleur d'édition.
- `src/persistence/` — schéma versionné `v2`, migration `v1 → v2`, serializer
  JSON déterministe, adaptateurs localStorage et IndexedDB, repository (CRUD,
  export/import, résilience à la corruption).
- `src/ai/` — `SuggestionProvider` déterministe + `explainFinding`. Aucun
  réseau, aucun modèle.
- `demo/` — démonstration CLI (Node) et navigateur (ESM natif).
- `test/` — 121 tests avec `node:test`.
- `docs/` — `AUDIT.md`, `ARCHITECTURE.md`, `PROJECT_STATUS.md`.

## Limites connues

Voir `docs/ARCHITECTURE.md` § 10. L'alignement au mur est exact pour les
rotations multiples de 90° ; approximatif au-delà. La circulation est une
heuristique (avertissement, pas une mesure rigoureuse). Le moteur ne fait pas
de 3D ; la vue 3D reste du côté front.

## Licence

UNLICENSED. Ce code fait partie du projet Harmonia Studio.
