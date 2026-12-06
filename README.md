# Harmonia Studio

Harmonia est une expérience de conception et de réorganisation d'espaces. Le
premier cas d'usage est le **salon résidentiel déjà meublé** : aider une personne
à mieux organiser son espace avec ses meubles actuels, sans devoir tout
remplacer.

## Ce que contient ce dépôt

1. **Prototype d'interface** (`index.html`) : application web autonome,
   déployée sur GitHub Pages. Navigation, projets, atelier 2D interactif, vue
   3D illustrative. C'est la vitrine ; sa logique est inline et non testée.

2. **Moteur spatial et persistance** (`download/harmonia-studio/`) : le cœur
   technique. Géométrie pure, validation, layout, persistance versionnée,
   interfaces IA déterministes. JavaScript ESM pur, sans dépendance, exécutable
   dans Node (tests) et dans le navigateur (production).

Le prototype reste la vitrine ; le moteur est conçu pour s'y brancher en
remplaçant la logique inline par des appels au moteur.

## Démarrer

### Prototype (GitHub Pages)
Ouvrir `index.html` dans un navigateur moderne, ou activer GitHub Pages avec
GitHub Actions dans les paramètres du dépôt et vérifier le workflow de
déploiement.

### Moteur (développement et tests)
```bash
cd download/harmonia-studio
npm test                 # 121 tests automatisés — tous verts
node demo/cli-demo.js    # démonstration en ligne de commande
# Servir demo/browser-demo.html via un serveur statique (ESM natif)
```

Le moteur ne nécessite aucune installation : pas de `npm install`, pas de
compilation, pas de dépendance externe.

## Ce que le moteur sait faire (v0.2)

- **Pièce** : largeur, longueur, unités, murs, portes (sens d'ouverture et
  battant), fenêtres (hauteur, hauteur d'appui), contraintes.
- **Mobilier** : 13 références de salon réalistes (canapés, fauteuil, tables,
  meuble TV, télévision, bibliothèque, buffet, plante, tapis, lampadaire,
  tables gigognes) en mètres, avec dégagement recommandé et traversabilité.
- **Validation** : hors-pièce, collisions (rotations gérées par SAT), balayage
  des portes intérieures, obstruction des fenêtres, dégagement murs (dur ou
  recommandé), circulation, distance canapé–TV. Erreurs vs avertissements,
  codes stables, messages français.
- **Layout** : opérations immuables, undo/redo borné, contrôleur d'édition.
- **Persistance** : format versionné `v2`, migration automatique depuis le
  `v1` du prototype, serializer déterministe, adaptateurs localStorage et
  IndexedDB, repository (CRUD, export/import, résilience à la corruption).
- **IA déterministe** : suggestions de réagencement + explication des
  problèmes, sans réseau ni modèle.

## Limites importantes

- Ni le prototype ni le moteur ne produisent un plan technique certifié. Les
  dimensions doivent être vérifiées sur place avant tout travaux.
- Les projets restent locaux au navigateur. Aucun compte, aucune synchro
  multi-appareils, aucune sauvegarde cloud — par choix, à ce stade.
- La vue 3D du prototype est illustrative et non synchronisée avec le plan 2D.
- Les tests sur appareils réels et connexions lentes restent à effectuer.

## Produit et décisions

- [PRODUCT_BRIEF.md](PRODUCT_BRIEF.md) — cadrage produit.
- [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) — état d'avancement.
- [download/harmonia-studio/docs/AUDIT.md](download/harmonia-studio/docs/AUDIT.md)
  — audit technique du prototype et décisions de l'itération.
- [download/harmonia-studio/docs/ARCHITECTURE.md](download/harmonia-studio/docs/ARCHITECTURE.md)
  — architecture du moteur.

Harmonia doit résoudre un problème concret avant d'élargir son périmètre. Le
premier objectif est d'aider une personne à mieux organiser son salon avec ses
meubles existants.
