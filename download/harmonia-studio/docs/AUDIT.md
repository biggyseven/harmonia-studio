# Audit technique — Harmonia Studio

Date : 2026-12-05
Auditeur : lead technique (mission backend & moteur spatial)
Portée : dépôt initial (`index.html`, `README.md`, `PRODUCT_BRIEF.md`, `PROJECT_STATUS.md`, `.github/workflows/pages.yml`).

## 1. Ce qui existe et fonctionne

Le dépôt est un **prototype frontal autonome**. Tout le produit tient dans un
unique `index.html` de ~38 Ko : HTML, CSS et JavaScript inline, sans étape de
compilation, sans dépendance externe (à part les polices Google Fonts).

Ce qui marche, à l'usage :

- Navigation entre quatre écrans (vue d'ensemble, projets, atelier, inspirations).
- Création et liste de projets, filtrage par type d'espace.
- Sauvegarde locale via `localStorage` sous la clé `harmonia.projects.v1`.
- Atelier 2D interactif : sélection, déplacement, ajout, duplication, suppression
  de meubles ; redimensionnement de la pièce ; zoom.
- Vue 3D volumétrique en CSS (purement illustrative).
- Mise en page responsive (ordinateur, tablette, mobile avec menu hamburger).

Le déploiement est **GitHub Pages** via Actions (`.github/workflows/pages.yml`).
Le workflow publie le contenu du dépôt tel quel sur l'environnement `github-pages`.
Aucun serveur d'application, aucune base de données, aucun runtime backend.

## 2. Limites techniques et risques architecturaux

Le prototype est honnête sur ses limites (le `README` et `PROJECT_STATUS` le disent
explicitement). L'audit confirme et précise :

### 2.1 Aucune séparation des responsabilités

Toute la logique (navigation, état, rendu, sauvegarde) est dans un seul script
inline. Il n'y a pas de couche géométrique, pas de modèle de données typé, pas
d'engine de validation. Ajouter une fonctionnalité signifie toucher ce bloc
monolithique, avec un risque élevé de régression.

### 2.2 Modèle de données non persistant et non versionné

Le format `v1` est un tableau plat d'objets légers :
`{ id, name, type, updated, width, length, layout: [{id,name,cls,x,y}] }`.
Les positions sont des **pourcentages** (0..100) ancrés au coin haut-gauche, y
vers le bas. Aucune unité explicite, aucune rotation, aucune ouverture (porte /
fenêtre) modélisée, aucune hauteur, aucune contrainte de dégagement. Le format
n'est pas versionné ; toute évolution du schéma cassera les données existantes
sans migration.

### 2.3 Aucune validation spatiale

Le déplacement est libre : un meuble peut sortir de la pièce, chevaucher un
autre, bloquer une porte. Rien ne l'empêche ni ne le signale. Les dimensions
« 5,00 m × 4,00 m » affichées sont indicatives et ne contraignent pas le
placement. Le prototype ne prétend pas produire un plan fiable, et il a raison.

### 2.4 Géométrie implicite et fausse

La porte et la fenêtre sont des éléments CSS codés en dur (`.opening.door`,
`.opening.windowline`) à des positions fixes (`left:20%`, `right:16%`). Elles ne
sont pas des données : on ne peut ni les déplacer, ni les redimensionner, ni
savoir si un meuble les obstrue. La vue 3D CSS n'est pas synchronisée avec le
plan 2D — ce sont deux scènes indépendantes.

### 2.5 Risque de perte de données

`localStorage` a une quota d'environ 5 Mo par origine, pas de versionnage, pas
de mécanisme de récupération en cas de corruption. Une réinitialisation du
navigateur, un changement de navigateur ou un dépassement de quota efface les
projets sans recours. Pour un produit « local-first » ambitieux, c'est fragile.

### 2.6 Risque de performance à l'échelle

Le rendu reconstruit tout le DOM à chaque mouvement (suppression puis recréation
des `.furniture-item`). Le drag est direct sur le DOM via `pointermove`. C'est
acceptable pour 5 meubles ; ça ne l'est plus pour quelques dizaines.

### 2.7 Aucun test automatisé

Aucun test. Les comportements ne sont vérifiés que manuellement. Toute
évolution du moteur spatial sans tests est un risque de régression élevé.

## 3. Environnement de déploiement actuel

- **Hébergement :** GitHub Pages (statique, HTTPS, gratuit, mondial via le CDN
  GitHub). Aucun serveur d'application, aucune base, aucun secret.
- **Workflow :** `pages.yml` déclenche sur push de `index.html` ou du workflow
  lui-même ; `workflow_dispatch` permet un lancement manuel.
- **Conséquence :** toute fonctionnalité dépendant d'un serveur (comptes,
  synchronisation multi-appareils, sauvegarde cloud, IA côté serveur) n'est pas
  déployable aujourd'hui sans ajouter un hébergement. C'est un fait, pas un
  problème : la priorité produit (salon local-first) ne le réclame pas encore.

## 4. Décisions de l'audit

1. **Ne pas détruire le prototype.** Il fonctionne, il est déployé, il sert de
   référence visuelle (la refonte frontale est menée séparément). Le moteur
   spatial vit à côté, dans `download/harmonia-studio/`, et sera branché sur le
   front quand ce dernier sera prêt.

2. **Construire le moteur en premier, pas le backend.** Le brief demande un
   backend « basé sur le dépôt existant et les contraintes de déploiement ».
   La contrainte majeure est : **déploiement statique, pas de serveur**. La
   valeur produit est : **un moteur spatial fiable**. La conclusion est donc :
   construire un moteur spatial et une couche de persistance locale robuste,
   sans serveur, en JavaScript pur exécutable à la fois dans Node (tests) et
   dans le navigateur (production). Aucune dépendance payante, aucune
   infrastructure prématurée.

3. **Stack : JavaScript / ESM pur.** Pas de TypeScript (pas de compilateur), pas
   de framework (pas de bundle), pas de runtime backend. Le moteur est un
   ensemble de modules ESM testés avec le runner intégré de Node (`node --test`).
   Le navigateur les charge nativement via `<script type="module">`. C'est la
   stack la plus légère possible qui respecte la contrainte GitHub Pages et la
   connexion lente du marché initial (Cameroun).

4. **Unités : mètres en interne, affichage cm/m.** Le moteur stocke tout en
   mètres (m) ; l'UI convertit. Monnaie : FCFA (sans sous-unité) par défaut.

5. **Persistance : versionnée, avec migration.** Le format `v2` enveloppe les
   projets (`{v, kind, project, savedAt}`), avec un chemin de migration depuis
   le `v1` du prototype. Deux adaptateurs navigateur (localStorage, IndexedDB)
   derrière la même interface KV ; un `MemoryStore` pour les tests Node.

6. **Pas d'authentification ni de synchro cloud prématurées.** Le brief l'exige
   explicitement. On prépare les interfaces (Store, Repository) pour qu'un
   futur backend s'insère sans casser le moteur.

## 5. Plan d'implémentation retenu

Phase 1 (cette itération) — fondation :

1. Moteur géométrique pur (`src/core/`): vector2, rect, OBB (SAT), polygon,
   transform, units. Aucune dépendance, testable dans Node.
2. Modèle de domaine (`src/domain/`): room + openings, furniture, catalog
   (salon), layout, project. Factories immuables + validation de forme.
3. Validation spatiale (`src/validation/`): limites, collisions, balayage des
   portes, obstruction des fenêtres, dégagement murs, circulation, distance
   TV. Rapport séparant erreurs (bloquantes) et avertissements.
4. Moteur de layout (`src/layout/`): opérations immuables, historique
   undo/redo, controlleur d'édition.
5. Persistance (`src/persistence/`): schéma versionné, migration v1→v2,
   serializer, Store (Memory + localStorage + IndexedDB), Repository (CRUD,
   export/import).
6. Interfaces IA déterministes (`src/ai/`): suggestions et explications, sans
   réseau ni modèle.
7. Tests automatisés (`test/`): 121 tests couvrant géométrie, domaine,
   validation, persistance, migrations, layout, intégration.
8. Démo navigateur (`demo/browser-demo.html`) chargeant le moteur en ESM natif.

Phase 2 (à faire) — branchement :

- Brancher le moteur sur le front en refonte (le front garde sa charte, le
  moteur alimente le plan 2D, la validation, l'historique, la sauvegarde).
- Migrer les données `v1` existantes au premier chargement.
- Ajouter l'édition des ouvertures (portes/fenêtres) dans l'UI.

Phase 3 (éventuelle, à justifier) — backend :

- Si la valeur produit le justifie (synchro multi-appareils, partage, comptes),
  ajouter un backend minimal (une fonction serverless + un stockage objet,
  pas un monolithe serveur). La couche Repository est déjà prête pour ça.

## 6. Ce que cet audit ne couvre pas

- La refonte visuelle (menée séparément).
- Les tests sur appareils réels et connexions lentes (à faire avant lancement).
- La validation ergonomique / réglementaire (hors périmètre, et explicitement
  non revendiquée par le produit).
