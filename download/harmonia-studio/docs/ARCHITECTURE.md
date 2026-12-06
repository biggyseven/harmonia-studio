# Architecture — Harmonia Studio (moteur spatial v0.2)

Ce document décrit l'architecture du moteur spatial et de la couche de
persistance livrés dans `download/harmonia-studio/`. Le prototype `index.html`
déploié sur GitHub Pages n'est pas modifié ; ce moteur est conçu pour s'y
brancher en remplaçant la logique inline du prototype par des appels au moteur.

## 1. Principes

- **Un moteur, deux exécutions.** Le code source est de l'ESM pur sans
  dépendance externe. Il tourne dans Node (tests, CLI, futur SSR éventuel) et
  dans le navigateur (production) sans aucune transformation. Pas de bundler,
  pas de compilateur, pas de runtime backend.
- **Géométrie avant rendu.** Tout calcul spatial vit dans `src/core/` et
  `src/validation/`, indépendamment du DOM. Le rendu est un consommateur du
  moteur, jamais l'inverse. Le moteur est donc testable sans navigateur.
- **Immuabilité.** Les opérations de domaine et de layout retournent de
  nouvelles structures ; rien ne mute en place. L'historique undo/redo et la
  sérialisation en découlent naturellement.
- **Persistance versionnée et migrable.** Le schéma porte un numéro de
  version ; chaque montée de version a une migration pure. Les données du
  prototype (`v1`) sont migrées automatiquement au chargement.
- **Pas d'infrastructure prématurée.** Pas d'authentification, pas de
  synchronisation cloud, pas d'IA réseau. Les interfaces existent (Store,
  Repository, SuggestionProvider) pour qu'un backend s'insère plus tard sans
  casser le moteur.
- **Le produit ne certifie pas.** La validation distingue contraintes dures
  (erreurs bloquantes) et recommandations (avertissements). Aucune indication
  n'est présentée comme un plan technique certifié.

## 2. Structure des modules

```
src/
  index.js              — point d'entrée, réexporte tout
  core/
    units.js            — mètres internes, cm/m affichage, FCFA
    vector2.js          — vecteurs 2D, distances, rotations
    rect.js             — rectangles axis-aligned (limites de pièce, AABB)
    obb.js              — boîtes orientées, collision SAT, distance point
    polygon.js          — polygones, segments, point-in-polygon
    transform.js        — domaine ↔ OBB, % ↔ mètres, angles
  domain/
    ids.js              — ids, horodatage
    room.js             — pièce + ouvertures (portes/fenêtres), murs
    furniture.js        — instance de meuble (position, rotation, taille)
    catalog.js          — catalogue salon (13 références réalistes)
    layout.js           — disposition = liste de meubles + métadonnées
    project.js          — projet = pièce + dispositions + paramètres
  validation/
    report.js           — modèle de rapport (erreurs vs avertissements)
    door-swing.js       — polygone de balayage de porte, zone de fenêtre
    validate.js         — orchestrateur des contrôles
  layout/
    operations.js       — add/move/rotate/duplicate/delete/snap/align
    history.js          — pile undo/redo bornée
    controller.js       — colle entre layout + history + room (éditeur)
  persistence/
    schema.js           — version, enveloppe, validation de forme
    migrate.js          — migration v1 → v2
    serialize.js        — JSON déterministe, parse robuste
    store.js            — interface Store + MemoryStore
    repository.js       — CRUD, export/import, persistance
    browser/
      localStorage-store.js
      indexeddb-store.js
      auto-store.js      — choisit le meilleur store navigateur
  ai/
    index.js            — SuggestionProvider déterministe + explainer
demo/
  cli-demo.js           — démonstration en ligne de commande (Node)
  browser-demo.html    — démonstration navigateur (ESM natif)
test/
  geometry.test.js      — 31 tests géométrie + unités
  domain.test.js        — 32 tests domaine + validation
  layout.test.js        — 20 tests opérations + historique + contrôleur
  persistence.test.js   — 26 tests schéma + sérialisation + migration + repository
  ai.test.js            — 6 tests provider + explainer
  integration.test.js   — 3 scénarios de bout en bout
docs/
  AUDIT.md              — audit du prototype et décisions
  ARCHITECTURE.md       — ce document
```

## 3. Flux typique (branchement front)

```
Utilisateur déplace un meuble
  → Renderer convertit px → mètres (transform.toMeters)
  → LayoutController.move(id, posMètres)  [src/layout/controller.js]
       → opérations immuables [src/layout/operations.js]
       → push dans l'historique [src/layout/history.js]
       → nouveau ctrl.layout
  → Renderer lit ctrl.layout, redessine
  → Validation: validation.validate(ctrl) [src/validation/validate.js]
       → rapport erreurs/avertissements
       → Renderer colore les meubles en collision
  → "Enregistrer" : project.setActiveLayout(ctrl.layout) puis repo.save(project)
       → serialize [src/persistence/serialize.js]
       → store.setItem [src/persistence/browser/*]
```

Le moteur ne dépend jamais du DOM. Le renderer ne fait que convertir entre
les unités du moteur (mètres, y vers le haut) et les unités du DOM (pixels,
y vers le bas). Les conversions sont dans `core/transform.js`.

## 4. Modèle de données

### Unités
Tout est stocké en mètres (`number`). L'affichage se fait en cm ou m via
`units.formatLength`. La monnaie par défaut est le FCFA (`units.formatMoney`).

### Room
`{ width, length, unit, wallThickness, openings, constraints }`.
Les ouvertures référencent un mur (`north|south|east|west`), un `offset` le
long du mur et une `width`. Les portes ont un `swing` (`inward|outward`) et un
`hinge` (`left|right`) ; les fenêtres ont `height` et `sillHeight`.

### Furniture
`{ id, catalogId, name, width, depth, height, x, y, rotation, passable,
clearance, requiresClearance, shape, icon, color }`. La position `(x, y)` est
le **centre** de l'empreinte en mètres, y vers le haut. `rotation` en radians.

### Layout
`{ id, name, createdAt, updatedAt, furniture[], note }`. Une disposition est
un instantané immuable de la liste de meubles.

### Project
`{ id, name, spaceType, createdAt, updatedAt, room, layouts[], settings,
previewImage }`. `layouts[0]` est la disposition active ; les suivantes sont
des alternatives nommées. L'historique undo/redo (fin) vit séparément dans le
`LayoutController`, PAS dans le projet — le projet ne stocke que les
dispositions committées.

## 5. Validation

`validateLayout(room, layout)` produit un `ValidationReport` :

- **Erreurs (bloquantes) :** meuble hors pièce, collision entre meubles non
  traversables, obstruction du balayage d'une porte intérieure, obstruction
  d'une fenêtre, ouverture qui déborde du mur, ouvertures qui se chevauchent,
  dégagement mur obligatoire non respecté, forme invalide.
- **Avertissements (recommandations) :** dégagement mur non requis, passage
  étroit (< 60 cm), distance canapé–TV hors [1.5× ; 3×] la diagonale.

Chaque *finding* a un `code` stable, un `message` français, les `furnitureIds`
impliqués et un `detail` structuré. `explainFinding` (dans `src/ai/`) le traduit
en phrase actionnable.

Les contrôles sont volontairement simples, déterministes et expliqués. Ils
ne certifient pas le plan : le produit l'indique dans son copie.

## 6. Persistance

### Enveloppe
```json
{ "v": 2, "kind": "harmonia.project", "project": {…}, "savedAt": "…" }
```

### Stores
Interface KV asynchrone : `keys/getItem/setItem/removeItem/clear`.
- `MemoryStore` — tests Node.
- `LocalStorageStore` — ~5 Mo, ubiquitous, synchrone.
- `IndexedDBStore` — quota large, asynchrone, robuste.
- `pickBrowserStore` — sonde et choisit le meilleur disponible.

### Repository
`createRepository(store)` expose `list/get/save/create/update/remove/duplicate/
exportProject/importProject/importV1Array/clear`. Il parle en `Project` (pas en
JSON), gère la sérialisation et la migration, et saute les entrées corrompues
lors du `list` via un callback `onCorrupt`.

### Migration v1 → v2
Le format prototype (`v1`) est un tableau d'objets légers en pourcentages. La
migration :
- crée un projet `v2` (mètres, openings par défaut porte sud + fenêtre nord,
  pour ne pas perdre l'information que la pièce a des ouvertures),
- convertit chaque item `cls → catalogId`, pourcentages → mètres centrés, y
  inversé, position clampée dans la pièce,
- préserve l'id original (pour les liens profonds et la clé localStorage),
- préserve le `updated` original comme `updatedAt`.

## 7. IA (déterministe)

`SuggestionProvider` est une interface asynchrone `suggest(room, layout) →
Suggestion[]`. L'implémentation livrée est **déterministe** : trois règles
(tout contre les murs, dégager les portes, table basse face au canapé). Chaque
suggestion porte une `rationale` en français. Le provider filtre les
suggestions qui introduiraient de NOUVELLES erreurs dures — il ne recommande
jamais une disposition pire que l'actuelle.

`explainFinding(finding)` mappe chaque `code` de validation à une phrase
actionnable.

Aucun réseau, aucun modèle, aucune fausse « intelligence ». Les futures
implémentations IA branchent la même interface sans changer les appelants.

## 8. Tests

121 tests automatisés avec le runner Node (`node --test`) :

| Fichier | Couverture |
| --- | --- |
| `geometry.test.js` | vector2, rect, OBB (SAT), polygon, transform, units |
| `domain.test.js` | room, openings, furniture, catalog, layout, project, validation (tous les codes), report |
| `layout.test.js` | opérations, historique, contrôleur |
| `persistence.test.js` | schéma, sérialisation, migration v1, repository (CRUD, export/import, corruption) |
| `ai.test.js` | provider déterministe, explainer |
| `integration.test.js` | workflow réaliste, corruption, migration v1 |

Lancement : `npm test` (ou `node --test test/*.test.js`).

## 9. Stack et dépendances

- **Langue :** JavaScript ESM, Node ≥ 18 (test runner intégré) et navigateurs
  modernes (ESM natif).
- **Dépendances runtime :** zéro. Aucun package dans `package.json`.
- **Dépendances dev :** zéro. Tests via `node:test` et `node:assert/strict`.
- **Pas de TypeScript, pas de bundler, pas de framework.** C'est un choix
  délibéré pour le marché initial (connexion lente, déploiement statique,
  maintenabilité par une petite équipe).

## 10. Limitations connues

- Le moteur ne fait pas de 3D. La vue 3D du prototype est purement CSS et non
  synchronisée ; le moteur ne la pilote pas.
- L'alignement au mur (`alignToWall`) est exact pour les rotations multiples
  de 90° ; l'alignement pour une rotation arbitraire est approximatif.
- La circulation est une heuristique (distance min entre un segment porte→
  fenêtre et les centres de meubles). C'est un avertissement, pas une mesure
  rigoureuse de gabarit de passage.
- Pas de rendu intégré : le moteur produit des données, le front dessine. La
  démo `demo/browser-demo.html` est un exemple minimal, pas le produit.
- Les données `v1` dont les positions sont physiquement impossibles (meuble
  sur une porte) sont migrées telles quelles ; la validation signale alors
  les erreurs pour que l'utilisateur les corrige. Le moteur ne « répare » pas
  silencieusement les données d'origine.
