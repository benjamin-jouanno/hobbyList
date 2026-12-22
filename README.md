# HobbyList

Application web en français pour organiser les peintures de figurines par thème et comparer les offres de boutiques françaises. Le nom exact (saisi en minuscules) et une marque choisie dans la liste sont requis pour chaque peinture ; la référence est facultative.

## Serveur local partag?

Voir [Installation Docker sur ZimaOS et migration depuis Vercel](ZIMAOS.md). Ce mode partage les donn?es sur le r?seau local et les conserve dans SQLite.

## Lancer en mode navigateur

Prérequis : Node.js 24 ou plus récent.

```powershell
npm install
npm start
```

Ouvre ensuite <http://localhost:3000>. Les listes sont conservées dans le stockage local du navigateur : elles ne sont ni envoyées à un compte ni synchronisées entre appareils.

Pour lancer les tests :

```powershell
npm test
```

## Recherche de prix

Les recherches en ligne ne sont tentées que si le fichier `robots.txt` de la boutique autorise l'URL de recherche. Les résultats restent à vérifier avant achat et indiquent leur source et leur date de relevé.

- Amazon France et L'Antre Temps : recherche automatique conditionnée par `robots.txt` et la disponibilité du site.
- My Hobby Place et Philibert ne sont pas inclus dans la recherche en ligne pour le moment ; ils restent disponibles pour la saisie manuelle d'un prix.

Pour les boutiques sans recherche automatique, il est possible de saisir manuellement un prix observé et le lien de la fiche produit. Les prix saisis sont distingués des prix relevés en ligne.

Chaque prix ajouté apparaît aussi sous la peinture correspondante, avec sa boutique, sa date de relevé et un bouton « Acheter » qui ouvre la fiche produit sélectionnée.

À l’ajout d’une peinture, une fenêtre affiche les offres trouvées en ligne. Choisir une offre remplace celle déjà enregistrée pour cette peinture. Si aucune offre avec prix n’est détectée, le formulaire manuel démarre à 0 € et accepte cette valeur.

Le total d’une liste additionne les offres actuellement enregistrées. Les peintures sans offre sont exclues du calcul et signalées ; le montant est alors partiel.

## Collection de peintures

La collection, accessible depuis la navigation latérale, regroupe les peintures en réserve et les pots vides. Recherche par nom, marque ou référence, puis utilise les onglets pour afficher les peintures en réserve ou vides. L’ajout manuel reprend le formulaire et la recherche d’offres des listes d’achat.

Les peintures s’affichent en panneaux, regroupées par catégorie (le champ « Étape ou note » ; sans note, la catégorie est « Couleurs classiques »), puis par famille de couleur calculée depuis leur hexadécimal. Les filtres permettent de réduire l’affichage par marque, catégorie et famille de couleur.

Les peintures d’une même marque et d’un même nom sont considérées comme identiques dans la collection, même si leurs références diffèrent. Depuis une liste, « Marquer achetée » ajoute la peinture à la collection ; les prix correspondants sont alors exclus du total. Depuis la collection, « Marquer comme vide » réactive ces prix dans toutes les listes correspondantes. Retirer une peinture de la collection demande confirmation et réactive également son prix dans les listes correspondantes.

La collection et les listes restent enregistrées uniquement dans le navigateur.

La suppression d’une liste ou d’une peinture, y compris depuis la collection, demande confirmation dans une fenêtre dédiée. La touche Échap ou le bouton « Annuler » ferme la fenêtre sans modifier les données.

## Nuancier des peintures

Un petit nuancier hors ligne affiche une pastille après les noms reconnus, en faisant correspondre la marque et la référence exacte en priorité, puis le nom exact lorsqu’il ne crée pas d’ambiguïté. Les peintures sans correspondance gardent une pastille neutre. Les couleurs sont des approximations communautaires, pas des mesures garanties du rendu réel.

La pastille neutre est interactive : elle ouvre le sélecteur de couleur du navigateur et enregistre la nuance choisie dans la liste locale. Les peintures identiques déjà présentes dans une autre liste ou en double dans la liste actuelle affichent un badge qui ouvre la liste ou l’occurrence correspondante.

Les valeurs répertoriées proviennent de [Paintdex](https://github.com/s10-steve/paintdex), sous licence MIT, qui crédite notamment [miniature-paints](https://github.com/Arcturus5404/miniature-paints), également sous licence MIT.

## Alternatives entre marques

Chaque peinture d’une liste peut afficher les correspondances les plus proches des autres marques prises en charge. La fenêtre montre la meilleure correspondance de chaque gamme et indique les peintures déjà en réserve ou présentes dans une autre liste. Choisir une alternative remplace la peinture dans cette liste en conservant son étape ou sa note, actualise la pastille avec la nuance estimée du candidat et retire les offres de l’ancienne peinture.

Les suggestions sont des approximations basées sur les couleurs d’écran et la distance CIEDE2000, pas des équivalences garanties. Seules les correspondances avec un ΔE inférieur ou égal à 10 sont affichées. Le type de produit (lavis, métal, vernis…) et l’opacité ne sont pas pris en compte : vérifie la gamme avant de remplacer une peinture. La référence de marque (puis le nom) est recherchée en priorité dans le catalogue ; le nuancier intégré sert de secours avant la couleur personnalisée. Le catalogue hors ligne comprend les gammes AK Interactive, Citadel, Green Stuff World, The Army Painter et Vallejo. L’attribution et la licence des données sont dans [`public/paint-equivalents-license.txt`](./public/paint-equivalents-license.txt) ; les correspondances sont calculées depuis la sélection de données publiée par [Paint Equivalents](https://github.com/PauloSalum/paint-equivalents).

### Données de démonstration

Sur localhost et les adresses de bouclage, une première visite sans données personnelles ouvre la démo. Utilise [la démo](http://localhost:3000/?demo=1) pour la retrouver à tout moment ou [le mode personnel](http://localhost:3000/?demo=0) pour travailler sans exemples. Les modifications restent séparées dans le navigateur. Les prix de démonstration sont fictifs et les liens ouvrent les pages d’accueil des boutiques.
