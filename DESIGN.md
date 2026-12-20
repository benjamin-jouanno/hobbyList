---
name: HobbyList
description: Un espace accueillant et précis pour organiser les peintures de figurines.
colors:
  atelier-night: "#171b24"
  graphite-surface: "#222832"
  warm-ivory: "#f2eee5"
  partition-lavender: "#b9a2ff"
  bright-lavender: "#d3c5ff"
  accent-ink: "#211a35"
typography:
  display:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "clamp(29px, 3vw, 38px)"
    fontWeight: 740
    lineHeight: 1.13
    letterSpacing: "-0.035em"
  title:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "19px"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "12px"
    fontWeight: 700
  reference:
    fontFamily: "Consolas, Courier New, monospace"
    fontSize: "12px"
rounded:
  tight: "4px"
  field: "5px"
  control: "6px"
  panel: "8px"
components:
  button-primary:
    backgroundColor: "{colors.partition-lavender}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.control}"
    padding: "10px 15px"
    height: "42px"
  button-primary-hover:
    backgroundColor: "{colors.bright-lavender}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.warm-ivory}"
    rounded: "{rounded.control}"
    padding: "10px 15px"
    height: "42px"
  input:
    backgroundColor: "#171c25"
    textColor: "{colors.warm-ivory}"
    rounded: "{rounded.field}"
    padding: "9px 11px"
    height: "43px"
  panel:
    backgroundColor: "{colors.graphite-surface}"
    textColor: "{colors.warm-ivory}"
    rounded: "{rounded.panel}"
    padding: "19px"
---

# Design System: HobbyList

## Overview

**Creative North Star: "Hobby List — la partition de l’atelier"**

L’interface est un établi accueillant et précis pour suivre un tutoriel, une référence après l’autre. Son décor d’ardoise sombre laisse la priorité aux noms, marques, codes et prix ; le staff lavande rend la séquence visible sans transformer l’espace en tableau de bord.

Les contrôles restent familiers et lisibles ; des bordures discrètes et des surfaces tonales donnent un léger relief aux panneaux. La lavande souligne les étapes et les actions principales, les prix gardent leur source et leur date de relevé, et les états vides indiquent la prochaine action utile.

**Key Characteristics:**
- Des surfaces sombres accueillantes avec un texte chaud et contrasté.
- Un accent lavande discret qui porte la séquence du tutoriel.
- Des contrôles familiers, des bordures légères et aucune ombre décorative.

## Colors

Les surfaces charbon et bleu-gris accueillent un texte ivoire chaleureux ; l’accent lavande relie la séquence à l’action principale.

### Primary
- **Lavande de partition** (`{colors.partition-lavender}`) : actions principales, liens et repères numérotés du staff.
- **Lavande claire** (`{colors.bright-lavender}`) : survol et liens à contraste renforcé.

### Neutral
- **Ardoise d’atelier** (`{colors.atelier-night}`) : fond principal et liseré sombre du focus clavier.
- **Graphite de surface** (`{colors.graphite-surface}`) : panneaux de séquence et d’offres.
- **Ivoire chaleureux** (`{colors.warm-ivory}`) : texte principal sur fond sombre.
- Les rôles secondaires emploient un gris ardoise atténué, des séparateurs fins et des tons sémantiques ambre, corail et sauge pour les avertissements, erreurs et confirmations.

### Named Rules
**The Partition Rule.** La lavande sert à la navigation, aux actions et à la séquence ; elle ne remplace ni les couleurs de statut des boutiques ni celles des références de peinture.

## Typography

**Display Font:** DM Sans (police locale, licence SIL Open Font 1.1 ; repli sans-serif)  
**Body Font:** DM Sans  
**Label/Mono Font:** DM Sans pour les libellés ; Consolas pour les références exactes.

**Caractère :** DM Sans rend l’atelier accueillant et net. Les références en monospace distinguent les codes comme des données, pas comme un ornement.

### Hierarchy
- **Display** (740, `clamp(29px, 3vw, 38px)`, 1.13) : titres du thème et de l’espace de travail.
- **Headline** (700, 19px, 1.3) : titres de panneau et de formulaire.
- **Title** (700–750, 14–15px) : noms de marque, peinture et boutique.
- **Body** (400, 15px, 1.5) : consignes et texte d’accompagnement ; garder une mesure proche de 65–75ch.
- **Label** (700, 11–13px) : libellés compacts des champs et de la navigation ; les libellés de navigation en capitales utilisent un espacement de 0.12em.
- **Reference** (12px, monospace tabulaire) : codes de peintures et prix.

### Named Rules
**The Reference Rule.** Garder les codes exacts en monospace et préserver leur orthographe et leur ponctuation.

## Layout

Aux grandes largeurs, une barre latérale fixe de 252px ancre un espace de travail plafonné à 1600px. À 1080px, la barre et les colonnes se resserrent ; sous 820px, la navigation devient une bande de thèmes horizontale et les offres passent sous la séquence. Sous 560px, les formulaires passent sur une colonne et les actions iconiques gardent des cibles tactiles confortables.

Chaque peinture occupe un panneau autonome à bordure complète, avec son numéro, son nom, sa marque et ses actions regroupés en tête. Les offres et leur provenance restent sous cette identité. La séquence se lit visuellement du bas vers le haut tout en gardant un ordre de liste cohérent pour les technologies d’assistance.

## Elevation & Depth

Les panneaux sont légèrement surélevés par des tons de graphite successifs et des bordures fines complètes. Aucune ombre n’est utilisée au repos ; les anneaux de focus sont le seul contour en couches et restent visibles sur chaque contrôle interactif.

### Named Rules
**The Tonal Lift Rule.** Distinguer les zones de travail par le contraste des surfaces et une bordure complète ; ne pas ajouter d’ombre ambiante aux panneaux ordinaires.

## Shapes

L’interface privilégie des coins sobres de 4 à 8px et des bordures fines. Boutons et champs restent rectangulaires et familiers ; les cercles sont réservés aux repères de séquence et aux petits marqueurs de navigation. Éviter les conteneurs en forme de pilule et les découpes décoratives.

## Components

### Buttons
- **Caractère :** des contrôles chaleureux et familiers, avec une action principale évidente.
- **Forme :** rayon de 6px, hauteur minimale de 42px, marges internes de 10px par 15px.
- **Primaire :** fond lavande et texte d’encre sombre ; le survol éclaircit le fond.
- **Secondaire :** fond transparent et bordure ardoise complète.
- **Actions compactes :** icônes SVG cohérentes dans des cibles de 38–40px, avec nom accessible et infobulle explicite.
- **Focus / Active :** anneau de focus lavande en deux couches ; réponse d’appui d’un pixel.

### Cards / Containers
- **Coins :** panneaux de 8px.
- **Fond :** surface graphite sur une page plus sombre.
- **Relief :** niveaux tonals et bordure complète ; aucune ombre au repos.
- **Marge interne :** 14px pour une étape, réduite à 12px sur petits écrans.
- Les panneaux d’étape sont indépendants ; ne pas réintroduire de grande carte englobante ni de séparateurs qui traversent leur contenu.
- Une pastille sans correspondance réagit au survol et reste un véritable contrôle de sélection de couleur ; sa nuance conserve le focus clavier visible.
- Les badges de présence sont des boutons compacts à bordure complète, avec un libellé explicite et un focus clavier partagé.

### Inputs / Fields
- **Style :** champ sombre en retrait, trait ardoise complet, rayon de 5px, hauteur minimale de 43px.
- **Focus :** bordure lavande et anneau de focus partagé, toujours visible.
- **Erreur :** texte corail adjacent au champ.

### Navigation
- **Style :** libellés de section compacts en capitales et boutons texte familiers.
- **Actif :** surface ardoise et marqueur lavande rempli.
- **Mobile :** noms des thèmes visibles dans une bande à défilement horizontal.

### Sequence Staff
La séquence est le composant signature : des repères circulaires numérotés gardent chaque étape identifiable dans son panneau. La première étape est en bas, les finitions au-dessus ; garder chaque référence fournie près de son étape sans tracer de ligne à travers le contenu.

## Do's and Don'ts

### Do:
- **Do** garder lisibles le nom exact, la marque, la référence si fournie, la source du prix et sa date de relevé.
- **Do** conserver la séquence visuelle du bas vers le haut et son ordre de liste sémantique.
- **Do** utiliser la police, la palette et le traitement du focus clavier documentés.

### Don't:
- **Don't** inventer des prix actuels ni laisser croire qu’une offre enregistrée est toujours valable.
- **Don't** employer d’ombres lourdes, de dégradés ou de panneaux décoratifs autour de chaque élément.
- **Don't** remplacer les codes exacts par des libellés stylisés mais ambigus.
