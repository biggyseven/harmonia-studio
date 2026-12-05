# État du projet Harmonia

Dernière mise à jour : 2026-12-05

## Statut
**Phase :** première interface interactive en cours de validation  
**Domaine prioritaire :** intérieur résidentiel, salon  
**Dépôt :** public, branche principale `main`

## Réalisé dans cette itération
- Refonte de `index.html` en application web autonome, sans étape de compilation.
- Navigation entre vue d'ensemble, projets, atelier de conception et inspirations.
- Création de projets avec nom et type d'espace.
- Liste des projets et filtres.
- Sauvegarde locale des projets et dispositions dans le navigateur via localStorage.
- Atelier 2D interactif : sélection, déplacement des meubles, ajout, duplication, suppression, dimensions de pièce et zoom.
- Vue volumétrique 3D CSS conceptuelle.
- Mise en page responsive pour ordinateur, tablette et mobile.
- États de démonstration et avertissements sur les limites des mesures et de la visualisation.

## Limites connues
- Les projets sont enregistrés uniquement dans le navigateur utilisé. Aucun compte, serveur ou synchronisation multi-appareils.
- La vue 3D est une représentation CSS illustrative, non un moteur 3D géométrique et elle n'est pas synchronisée avec chaque modification du plan 2D.
- Les dimensions du mobilier, portes et fenêtres ne sont pas encore configurables précisément.
- L'outil ne produit pas de plans techniques certifiés et ne remplace pas une validation professionnelle.
- Les inspirations sont des exemples statiques.
- Les tests multi-navigateurs et appareils réels restent à effectuer.

## À vérifier
1. Ouvrir le site GitHub Pages après un déploiement réussi.
2. Tester création, sauvegarde, rechargement et suppression de projets dans le navigateur.
3. Tester le déplacement des meubles à la souris et au tactile.
4. Contrôler l'affichage sur petits écrans.
5. Décider, après ces tests, si un moteur 3D dédié est réellement justifié.

## Principes produit
- Le salon reste le premier cas d'usage.
- Ne pas développer les espaces extérieurs et professionnels dans cette étape.
- Prioriser les fonctions qui aident à réorganiser un espace réel.
- Distinguer mesures réelles, estimations et représentations visuelles.
- Éviter les dépendances et services payants sans bénéfice démontré.
