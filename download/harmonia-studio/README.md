# Harmonia Studio

Harmonia est une expérience de conception et de réorganisation d'espaces. Le
premier cas d'usage est le **salon résidentiel déjà meublé** : aider une personne
à mieux organiser son espace avec ses meubles actuels.

## Deux livrables dans ce dépôt

1. **Prototype d'interface** (`index.html`) : application web autonome,
   déployée sur GitHub Pages. C'est la vitrine interactive (navigation,
   projets, atelier 2D, vue 3D illustrative). Voir `PROJECT_STATUS.md` pour
   ses limites.

2. **Moteur spatial et persistance** (`download/harmonia-studio/`) : le cœur
technique du produit. Géométrie, validation, layout, persistance
   versionnée, interfaces IA déterministes. JavaScript ESM pur, sans
   dépendance, exécutable dans Node (tests) et dans le navigateur
   (production). Voir `download/harmonia-studio/docs/ARCHITECTURE.md`.

Le prototype reste la vitrine ; le moteur est conçu pour s'y brancher en
remplaçant la logique inline par des appels au moteur.

## Démarrer

### Prototype (GitHub Pages)
Ouvrir `index.html` dans un navigateur moderne, ou activer GitHub Pages avec
GitHub Actions dans les paramètres du dépôt.

### Moteur (développement et tests)
```bash
cd download/harmonia-studio
npm test                 # 121 tests automatisés
node demo/cli-demo.js    # démonstration en ligne de commande
# Ouvrir demo/browser-demo.html via un serveur statique (ESM natif)
```

Le moteur ne nécessite aucune installation : pas de `npm install`, pas de
compilation, pas de dépendance externe.

## Ce que le moteur sait faire (v0.2)

- **Modèle de pièce** : largeur, longueur, unités, épaisseur de mur, ouvertures
  (portes avec sens d'ouverture et sens de battant, fenêtres avec hauteur et
  hauteur d'appui), contraintes de pièce.
- **Mobilier** : 13 références de salon réalistes (canapés, fauteuil, tables,
  meuble TV, télévision, bibliothèque, buffet, plante, tapis, lampadaire,
  tables gigognes), dimensions par défaut en mètres, dégagement recommandé,
  traversabilité (tapis, plante).
- **Validation spatiale** : hors-pièce, collisions (OBB + SAT, gère les
rotations), balayage des portes intérieures, obstruction des fenêtres,
  dégagement des murs (dur ou recommandé), circulation, distance
  canapé–télévision. Rapport erreurs/avertissements, codes stables, messages
  en français.
- **Layout** : opérations immuables (ajout, déplacement, rotation, duplication,
  suppression, redimensionnement, aimantation au mur, grille), historique
  undo/redo borné, contrôleur d'édition.
- **Persistance** : format versionné (`v2`), migration automatique depuis le
  `v1` du prototype, serializer JSON déterministe, deux adaptateurs
  navigateur (localStorage, IndexedDB) derrière la même interface, repository
  (CRUD, export/import, gestion de la corruption).
- **IA déterministe** : suggestions de réagencement (aligner aux murs,
  dégager les portes, centrer la table basse) avec justification en français,
  filtrage des suggestions qui introduiraient de nouvelles erreurs ;
  explication des findings en phrases actionables. Aucun réseau, aucun
  modèle.

## Limites importantes

- Ni le prototype ni le moteur ne produisent un plan technique certifié. Les
  dimensions doivent être vérifiées sur place avant tout travaux.
- Les projets restent locaux au navigateur (ou à l'appareil). Aucun compte,
  aucune synchronisation multi-appareils, aucune sauvegarde cloud. C'est
  volontaire à ce stade (voir `download/harmonia-studio/docs/AUDIT.md`).
- La vue 3D du prototype est illustrative et non synchronisée avec le plan 2D.
- Les tests sur appareils réels et connexions lentes restent à effectuer.

## Produit et décisions

Voir `PRODUCT_BRIEF.md` et `docs/PROJECT_STATUS.md` (et
`download/harmonia-studio/docs/AUDIT.md` pour l'audit technique).

Harmonia doit résoudre un problème concret avant d'élargir son périmètre. Le
premier objectif est d'aider une personne à mieux organiser son salon avec ses
meubles existants.
