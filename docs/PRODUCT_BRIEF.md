# Cadrage produit — Harmonia

> Document de travail. Les éléments marqués comme hypothèses ne sont pas des décisions définitives.

## 1. Intention

Harmonia vise à aider une personne ou une organisation à réfléchir, organiser et préparer l'aménagement d'un espace réel.

Le produit ne doit pas être uniquement un générateur d'images décoratives. Sa valeur devra venir de sa capacité à aider l'utilisateur à prendre de meilleures décisions sur un espace, ses dimensions, ses contraintes, son organisation et son budget.

Le nom Harmonia reste provisoire.

## 2. Terrains d'usage envisagés

- **Intérieur :** maison, appartement, chambre, cuisine, salle de bain, séjour.
- **Extérieur :** cour, jardin, terrasse, espace vert, piscine.
- **Professionnel :** bureau, boutique, restaurant, salon et autres espaces commerciaux.

**Décisions de cadrage :**
- Premier domaine : intérieur résidentiel.
- Première pièce étudiée : **le salon**.
- L'extérieur et les espaces professionnels restent dans la vision à plus long terme, mais ne font pas partie du premier périmètre de développement.

Le choix du salon fixe le terrain d'exploration, pas encore la solution ni les fonctionnalités du MVP.

## 3. Problème à valider

Hypothèse principale :

> Les personnes qui veulent aménager leur salon ont du mal à passer d'une pièce réelle ou d'une idée à une proposition d'aménagement compréhensible, cohérente avec les dimensions, les contraintes, les meubles et le budget.

Questions à vérifier auprès de futurs utilisateurs :
- Comment préparent-ils actuellement l'aménagement ou le réaménagement de leur salon ?
- Qu'est-ce qui leur fait perdre le plus de temps ou d'argent ?
- Utilisent-ils du papier, des applications, des artisans, des architectes ou des images d'inspiration ?
- Ont-ils surtout besoin de visualiser, de mesurer, de placer les meubles ou d'estimer les coûts ?
- Pour quelle partie seraient-ils prêts à payer ?

Aucune de ces hypothèses ne doit être considérée comme validée sans retours concrets.

## 4. Principes produit

1. Résoudre un problème concret avant d'ajouter une fonctionnalité.
2. Distinguer les mesures réelles, les mesures estimées et les représentations visuelles.
3. Ne pas présenter une proposition visuelle comme un plan technique certifié.
4. Garder une première version légère, maintenable et testable.
5. Prendre en compte les connexions lentes et étudier les usages hors ligne lorsqu'ils apportent une vraie valeur.
6. Évaluer chaque fonctionnalité selon sa valeur utilisateur, sa complexité, son coût et ses dépendances.
7. Ne pas imposer l'IA si une solution déterministe, locale et moins coûteuse répond mieux au besoin.

## 5. Pistes de capacités à évaluer

Ces pistes ne constituent pas encore le périmètre du MVP :
- Décrire un salon et saisir ses dimensions.
- Enregistrer les contraintes connues : portes, fenêtres, murs, accès et éléments fixes.
- Tester différentes organisations des meubles sur un plan 2D.
- Visualiser une proposition en 3D si cela apporte une valeur démontrable.
- Préparer une liste d'éléments, matériaux et coûts estimatifs.
- Exporter ou partager un projet.

## 6. Limites et responsabilité

Harmonia pourra aider à préparer des idées et des plans d'aménagement conceptuels. Le produit ne devra pas prétendre remplacer une validation professionnelle pour les travaux structurels, les installations techniques, la sécurité ou les démarches réglementaires.

Les estimations de prix devront être présentées comme indicatives, avec leur origine et leur date lorsqu'une source est disponible.

## 7. Questions stratégiques encore ouvertes

- Quel profil d'utilisateur doit-on servir en premier : personne qui emménage, qui rénove ou qui veut simplement réorganiser son salon ?
- Quel problème précis justifierait l'utilisation répétée de Harmonia ?
- Quelle est la plus petite expérience utile que l'on puisse tester ?
- Quelles fonctions doivent fonctionner sans connexion ?
- Quelle part du produit doit être en 2D, en 3D ou assistée par IA ?
- Quel modèle économique serait réaliste sur le marché initial, puis ailleurs ?
- Quelle technologie permettrait de livrer cette première expérience sans complexité prématurée ?

## 8. Prochaine séquence de travail

1. Auditer la maquette HTML existante avant de la reprendre ou de la remplacer.
2. Définir le profil utilisateur et le scénario précis autour du salon.
3. Vérifier le problème avec quelques utilisateurs potentiels.
4. Délimiter le MVP selon les résultats.
5. Choisir la stack technique après cet audit.
6. Construire, tester et documenter par petites étapes.

## 9. État actuel

- Dépôt GitHub privé initialisé.
- README, statut du projet, règles d'exclusion Git et ce cadrage présents.
- Une première maquette HTML autonome a été réalisée, mais elle n'a pas encore été intégrée au dépôt.
- Premier domaine retenu : intérieur résidentiel.
- Première pièce retenue : salon.
- Problème précis, utilisateur cible, MVP et stack technique non validés.
