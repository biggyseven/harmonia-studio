# État du projet Harmonia

Dernière mise à jour : 2026-12-05

## Statut
**Phase :** moteur spatial v0.2 livré, prêt à être branché sur la refonte frontale
**Domaine prioritaire :** intérieur résidentiel, salon
**Dépôt :** public, branche principale `main` (prototype déployé sur GitHub Pages)

## Réalisé dans cette itération (moteur spatial v0.2)

Le dépôt contient désormais deux livrables :

1. Le **prototype d'interface** (`index.html`), inchangé, déployé sur GitHub Pages.
2. Le **moteur spatial** (`download/harmonia-studio/`) :

- Moteur géométrique pur (vector2, rect, OBB avec SAT, polygon, transform, units)
  sans dépendance, testable dans Node.
- Modèle de domaine : pièce + ouvertures (portes/fenêtres), mobilier, catalogue
  salon (13 références), disposition, projet. Factories immuables + validation
  de forme.
- Validation spatiale : limites de pièce, collisions (rotations gérées),
  balayage des portes, obstruction des fenêtres, dégagement murs, circulation,
  distance TV. Rapport erreurs/avertissements, codes stables, messages français.
- Moteur de layout : opérations immuables, historique undo/redo borné,
  contrôleur d'édition.
- Persistance versionnée : schéma `v2`, migration automatique depuis `v1`,
  serializer JSON déterministe, adaptateurs localStorage et IndexedDB,
  repository (CRUD, export/import, gestion de la corruption).
- Interfaces IA déterministes : suggestions de réagencement + explication des
  problèmes, sans réseau ni modèle.
- 121 tests automatisés (géométrie, domaine, validation, persistance,
  migrations, layout, intégration) — tous verts.
- Démo CLI (`demo/cli-demo.js`) et démo navigateur (`demo/browser-demo.html`,
  ESM natif, vérifiée dans un vrai navigateur).

## Réalisé avant (prototype v1)

- Refonte de `index.html` en application web autonome, sans étape de compilation.
- Navigation entre vue d'ensemble, projets, atelier de conception et inspirations.
- Création de projets avec nom et type d'espace.
- Liste des projets et filtres.
- Sauvegarde locale des projets et dispositions dans le navigateur via localStorage.
- Atelier 2D interactif : sélection, déplacement des meubles, ajout, duplication,
  suppression, dimensions de pièce et zoom.
- Vue volumétrique 3D CSS conceptuelle.
- Mise en page responsive pour ordinateurs, tablettes et mobiles.
- États de démonstration et avertissements sur les limites des mesures et de la
  visualisation.

## Limites connues

- Le moteur n'est pas encore branché sur le prototype `index.html` (la refonte
  frontale est menée séparément). Les deux vivent côte à côte.
- Les projets restent enregistrés uniquement dans le navigateur utilisé.
  Aucun compte, serveur ou synchronisation multi-appareils — par choix, à ce
  stade.
- La vue 3D du prototype est une représentation CSS illustrative, non un moteur
  3D géométrique, et n'est pas synchronisée avec le plan 2D.
- Le moteur ne fait pas de 3D ; la vue 3D reste du côté front.
- L'alignement au mur est exact pour les rotations multiples de 90° ; approximatif
  au-delà.
- La circulation est une heuristique (avertissement, pas une mesure rigoureuse).
- Les tests multi-navigateurs et appareils réels restent à effectuer.

## Stack technique (moteur)

- JavaScript ESM pur, Node ≥ 18 et navigateurs modernes.
- Zéro dépendance runtime et zéro dépendance dev.
- Tests : runner intégré Node (`node:test`) + `node:assert/strict`.
- Persistance : localStorage + IndexedDB (navigateur), MemoryStore (tests).
- Pas de TypeScript, pas de bundler, pas de framework, pas de backend.

## À vérifier / à faire

1. Brancher le moteur sur le front en refonte (le front garde sa charte, le
   moteur alimente le plan 2D, la validation, l'historique, la sauvegarde).
2. Migrer les données `v1` existantes au premier chargement.
3. Ajouter l'édition des ouvertures (portes/fenêtres) dans l'UI.
4. Tester la création, sauvegarde, rechargement et suppression de projets avec
   le moteur (couvert par les tests d'intégration Node ; à valider dans le
   navigateur).
5. Tester le déplacement des meubles à la souris et au tactile avec le moteur.
6. Contrôler l'affichage sur petits écrans et connexions lentes (marché
   initial : Cameroun).
7. Décider si un moteur 3D dédié est justifié après validation utilisateur.

## Backend et déploiement

- Le déploiement actuel est **GitHub Pages statique**. Il n'y a pas de serveur
  d'application ni de base de données. Le moteur est volontairement conçu pour
  fonctionner sans backend.
- Si la valeur produit justifie plus tard la synchronisation multi-appareils,
  le partage ou les comptes, l'ajout d'un backend minimal (fonction serverless
  + stockage objet, pas un monolithe serveur) est prévu sans casser le moteur :
  la couche `Repository` est déjà abstraite derrière une interface `Store`.

## Principes produit (inchangés)

- Le salon reste le premier cas d'usage.
- Ne pas développer les espaces extérieurs et professionnels dans cette étape.
- Prioriser les fonctions qui aident à réorganiser un espace réel.
- Distinguer mesures réelles, estimations et représentations visuelles.
- Éviter les dépendances et services payants sans bénéfice démontré.
- Ne pas introduire l'IA si une solution déterministe, locale et moins coûteuse
  répond mieux au besoin.
