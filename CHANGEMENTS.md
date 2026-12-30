# Q-code — version 4.9.75 (30/12/2026)

- QNH : ligne toujours visible sous les compteurs ; s'il ne change rien au tri, l'appli le dit.
- QNH relu quand on revient dans l'appli restée ouverte (prévision de plus de 3 h) et au retour du réseau.
- Un QNH saisi à la main ne vaut plus que 12 h ; ensuite l'appli revient à la prévision.

# Q-code — version 4.9.74 (30/12/2026)

**Planchers en niveau de vol : le QNH est récupéré tout seul.**
- Si un NOTAM commence en FL juste au-dessus du plafond, l'appli lit la pression prévue à l'heure du vol le long de la route (Open-Meteo, gratuit, sans clé) et calcule l'altitude réelle. Elle retient la pression la plus basse, avec une marge selon l'échéance.
- Le NOTAM affiche le résultat (« FL070 = environ 6 300 ft au QNH 990 : sous votre plafond ») ; au-dessus, il est écarté avec l'altitude calculée.
- Coupe verticale : les limites en FL sont placées à leur altitude réelle quand le QNH est connu.
- Sans réseau, ou vol dans plus de 4 jours : marge de 1 000 ft (4.9.73), et saisie du QNH possible.
- Envoyé à Open-Meteo : points de la route arrondis à 0,1° et heure du vol, seulement quand c'est utile.
- Banc de tests : 163 cas.

# Q-code — version 4.9.73 (30/12/2026)

Exactitude du tri par altitude :
- Un NOTAM dont le plancher est en niveau de vol n'est plus écarté s'il est à moins de 1 000 ft au-dessus du plafond : par basse pression, FL070 peut se trouver sous 6 500 ft. Il reste « à lire », avec un avertissement.
- Le plancher réel (ligne F) est pris en compte, pas seulement celui de la ligne Q. S'il est plus bas que le plafond, le NOTAM reste à lire.
- Coupe verticale : limites en mètres converties en pieds (« 300M » était lu 300 ft).
- Banc de tests : 155 cas.

# Q-code — version 4.9.72 (30/12/2026)

- Plein écran : créneau du vol à la hauteur des boutons (l'iPhone le rendait flou sous l'heure).
- Coupe verticale : numéros qui se suivent abrégés (« 25–30 »), étiquettes qui ne se recouvrent plus.
- Titre de la coupe : « 8 à votre altitude ou dessous » au lieu de « 8 sous plafond ». Un NOTAM traversé deux fois ne compte qu'une fois.

# Q-code — version 4.9.71 (30/12/2026)

Onglet Carte, disposition :
- La coupe verticale est toujours visible sous la carte, sans faire défiler, aussi en plein écran. ▾ la replie (choix mémorisé).
- Crédits des cartes (OpenStreetMap, open flightmaps) sortis de l'image et placés tout en bas.
- Créneau du vol remonté, message raccourci quand aucun vol n'est réglé.
- Plein écran : la carte va jusqu'en bas ; on sort avec ✕ dans les boutons (le bouton rose « Quitter » masquait la carte).

# Q-code — version 4.9.70 (28/12/2026)

- Liste des SUP : la page réelle du SIA ne transmet pas le tiret après le numéro ; il est maintenant facultatif
  (lecture automatique et collage à la main).
- Nouvel essai de lecture automatique dès qu'une mise à jour est installée.
- Banc de tests : 146 cas.

# Q-code — version 4.9.69 (28/12/2026)

- RTBA : un briefing fait avant 17 h pour un vol du lendemain affiche « activations pas encore publiées »,
  au lieu de « aucun NOTAM RTBA dans ce briefing ».
- Lecture automatique des SUP : « fonction absente » seulement si le dossier `api` manque vraiment ; sinon le code reçu est affiché.
- Banc de tests : 140 cas.

# Q-code — version 4.9.68 (26/12/2026)

- Liste des SUP : une liste plus courte parce que des SUP sont arrivés à leur terme (31 décembre) n'est plus refusée.
  On vérifie que les SUP encore valables de la liste précédente y figurent, au lieu de comparer les totaux.
- Alerte « jamais réussie » : après 3 ratés de suite ou si la fonction est absente ; pas si la liste a été collée récemment.
- Banc de tests : 134 cas.

# Q-code — version 4.9.67 (26/12/2026)

Corrections après relecture de la 4.9.66 :
- Lecture automatique jamais réussie (dossier `api` non publié, hébergement sans fonction) : une alerte
  apparaît maintenant dans Briefing, au lieu d'une erreur visible seulement dans le panneau.
  Même alerte si la liste du SIA date de plus de 14 jours. L'adresse de la fonction est relative
  (`api/supaip`) : elle marche aussi si le site est dans un sous-dossier.
- Liste collée filtrée sur le site du SIA : elle ne peut plus passer pour complète
  (moins de 100 SUP, ou moins de 90 % de la liste précédente : rien n'est déclaré absent).
- Référence commençant par une date (« valable 12/2026, SUP 251/26 ») : c'est bien le 251/26 qui est lu.
- Banc de tests : 128 cas.

# Q-code — version 4.9.66 (26/12/2026)

- Partages (Mes zones, PDF, carte) : seul le fichier est envoyé. Avant, l'iPhone pouvait envoyer le titre à la place du fichier.
- Contient aussi la lecture automatique des SUP (4.9.65), avec le dossier `api`.

# Q-code — version 4.9.65 (26/12/2026)

**SUP AIP : lecture automatique.** Nouveau fichier `api/supaip.js` (fonction Vercel), à publier avec le reste.
- À l'ouverture avec du réseau, au plus toutes les 6 h, l'appli lit la liste des SUP AIP Métropole du SIA.
- Une ligne apparaît dans Briefing seulement s'il y a du nouveau : fin proche d'un SUP, dates modifiées,
  SUP absent, SUP citant vos lieux. « C'est vu » la fait disparaître jusqu'à la prochaine nouveauté.
- Lien direct vers le PDF de chaque SUP. Les règles de la 4.9.64 ne changent pas : rien n'est modifié sans accord.
- Lecture impossible : la dernière liste complète reste utilisée ; avertissement au bout de 8 jours.
- Vos zones ne quittent pas l'appareil. Collage à la main conservé en secours.

# Q-code — version 4.9.64 (26/12/2026)

**Mes zones : « Vérifier les SUP »**, par collage de la liste des SUP AIP Métropole du SIA. Tout reste sur l'appareil.
- Lit le numéro, le titre, les dates de validité de chaque SUP et la date de mise à jour de la liste.
- SUP absent de la liste : zone laissée en place, avec ⚠ dans la liste et sur la carte. Ni masquage ni suppression.
- Dates différentes : écart affiché, appliqué seulement après confirmation.
- Liste incomplète (moins de 70 SUP, date de mise à jour introuvable, liste plus ancienne ou bien plus courte que la
  précédente) : rien n'est déclaré absent, et la dernière vérification complète est conservée.
- Copie coupée avant le bas de la page : pas de conclusion pour les SUP plus anciens que le dernier lu.
- Zone sans numéro de SUP : l'appli propose les SUP dont le titre cite son nom, à confirmer.
- Autres SUP signalés par type et par lieux modifiables ; aucune zone créée.
- Limite : les cases IFR / VFR / AIRAC de la page du SIA ne se copient pas, elles ne peuvent pas servir de filtre.

# Q-code — version 4.9.63 (25/12/2026)

- Effacer le briefing (✕) : bouton « Annuler » pendant 8 secondes, croix agrandie.
- Briefing effacé : ses NOTAM disparaissent aussi de la carte.
- Onglets Briefing / Carte / Outils : texte revenu à 15 px (13 px en 4.9.62).
- Boutons, champs et sous-onglets oubliés par la 4.9.62 : 44 px de haut.
- Petits écrans (380 px ou moins) : l'icône du bouton d'aide est de nouveau visible.
- Textes orange et verts trop pâles foncés ; messages en blanc sur vert.

# Q-code — version 4.9.62 (25/12/2026)

Design, sans changement de fonctionnement ni de données :
- Lisibilité : textes secondaires et onglets agrandis, boutons d'au moins 44 px de haut.
- Saisies à 16 px : l'iPhone ne zoome plus tout seul au toucher du champ de collage.
- Messages de confirmation sur plusieurs lignes au lieu de déborder sur petit écran.
- Orange réservé à « actif / à lire / attention » : les titres passent en gris-bleu.
- PC : largeur portée à 980 px sur grand écran, contour visible au clavier, survol à la souris.

# Q-code — version 4.9.61 (23/12/2026)

- **Mes zones : Sauvegarder / Restaurer** (fichier .json). La restauration ajoute les zones manquantes,
  ignore celles déjà présentes, demande avant de remplacer une zone différente et ne supprime rien.
  Le contenu du fichier est contrôlé ; une zone aux limites ou aux dates illisibles est refusée et signalée.
- Banc de tests : cas de la sauvegarde ajoutés.

# Q-code — version 4.9.60 (23/12/2026)

Fiabilité du Couloir NOTAM :
- Nouveau briefing collé : le tri utilise tout de suite la nouvelle route (avant : celle du vol précédent).
- Au démarrage, le couloir mémorisé est appliqué dès le premier affichage.
- Route modifiée (crayon, SkyDemon, saisie) ou rayon local changé : le tri est refait.
- Vol local et circuit : toute la zone de vol local compte, plus seulement le terrain ou le tracé.
- Point de route inconnu ou trajet absent du briefing : couloir non appliqué, avec un message.
- Marge de 0,7 NM : la position de la ligne Q est arrondie à la minute.
- Ligne Q sans rayon : le NOTAM reste à lire. Briefing sans en-tête : plus d'erreur de tri.
- Le Briefing indique la route utilisée par le couloir.
- Carte : couloir NOTAM dessiné autour de la route actuelle ; l'alerte « route hors du couloir »
  se juge sur le couloir demandé à SOFIA, dont la largeur n'est plus écrasée par le couloir NOTAM.

Autres :
- Service worker : n'efface plus que les anciennes versions de Q-code.
- Couches : date des tracés de zones affichée. Aide : couleurs RTBA mises à jour.
- Banc de tests : cas du couloir et du service worker ajoutés.

# Q-code — version 4.9.59 (23/12/2026)

- Bouton RTBA retiré de l'en-tête (méthode : briefing SOFIA large + Couloir NOTAM dans l'appli).
  Le collage séparé reste en secours dans Carte › Couches › Outils.

# Q-code — version 4.9.58 (23/12/2026)

- « Couloir NOTAM » mis en évidence (cadre orangé, icône, phrase d'explication).
- Plus de 20 NOTAM à lire sans couloir réglé : une astuce sous les compteurs propose de le régler ;
  un toucher amène au réglage, qui clignote.

# Q-code — version 4.9.57 (23/12/2026)

- **Couloir NOTAM** (Briefing › Votre vol) : celui du briefing SOFIA, ou 2/3/5/10 NM de chaque côté.
  Un seul briefing SOFIA large (30 NM) suffit : le RTBA est lu dans tout le briefing, les NOTAM
  hors couloir passent dans « Hors de votre couloir NOTAM » (avec leur distance). Prudence : écarté
  seulement si tout le cercle de la ligne Q est hors du couloir ; rayon > 50 NM ou sans position →
  reste à lire. La carte dessine ce couloir. Choix mémorisé.

# Q-code — version 4.9.56 (21/12/2026)

- Bouton RTBA : un briefing ordinaire qui cite « ZONE R… » n'est plus pris pour un texte
  d'activation sans dates (faux « aucune branche active »). S'il n'y a pas de NOTAM RTBA dans la
  copie, l'appli le dit : RTBA non activé ce jour-là, ou copie hors zone → vérifier sur l'AZBA.
- Messages du bouton RTBA cohérents avec la ligne du Briefing (sans dates, trop ancien…).
- Banc de tests : 56 cas.

# Q-code — version 4.9.55 (18/12/2026)

- Coupe verticale : toucher un endroit où plusieurs blocs se superposent affiche
  « Plusieurs ici : 11 12 13… » ; chaque bouton ouvre le bon NOTAM (avant, on tombait sur le bloc
  du dessus, et toucher les numéros ne faisait rien). Étiquettes non coupées près des bords.

# Q-code — version 4.9.54 (18/12/2026)

- Coupe verticale : numéros regroupés quand les blocs se superposent (« 4·5·6·7 »), étiquette du
  plafond à gauche (zone dégagée), et un bloc touché ouvre le détail (NOTAM sur la carte, ou
  plancher → plafond pour une zone ou une branche RTBA).

# Q-code — version 4.9.53 (18/12/2026)

- **Coupe verticale** sous la carte : la route vue de côté (distance en NM, altitude en ft) avec les
  NOTAM cochés, Mes zones et les branches RTBA actives traversés (plancher → plafond, couleurs de la
  carte) et le plafond du vol. Titre : nombre d'espaces sous votre plafond. Planchers « sol »
  (ASFC) en pointillé ; relief non représenté.

# Q-code — version 4.9.52 (15/12/2026)

- Carte : les noms de branches RTBA qui se superposent sont regroupés en une seule étiquette
  (ex. « R45NS · R45S1 ») au lieu de s'écrire l'un sur l'autre.

# Q-code — version 4.9.51 (15/12/2026)

- En-tête dans l'ordre d'utilisation : SOFIA, RTBA, AZBA.
- Onglet Carte : la carte vient directement (plus de cadre RTBA au-dessus, il reste dans Briefing) ;
  la ligne de route passe sous la carte.
- RTBA sur la carte aux couleurs du SIA : rouge foncé = plancher au sol, rose = plancher > 0.
  Seules les branches actives sont dessinées ; nom affiché seulement si elles coupent la route ou
  passent à moins de 3 NM. Réseau inactif masqué par défaut (Couches › « Réseau RTBA inactif »).

# Q-code — version 4.9.50 (15/12/2026)

- **Bouton RTBA en haut** (à gauche de SOFIA) : après un briefing SOFIA large et « Copier SOFIA »,
  une touche suffit. L'appli lit le presse-papiers, n'en garde que le RTBA (aucun NOTAM ajouté),
  met à jour la ligne RTBA du Briefing et la carte. Si le presse-papiers est refusé, le cadre de
  collage manuel s'ouvre. Le bouton AZBA ouvre toujours le site du SIA.

# Q-code — version 4.9.49 (15/12/2026)

## Corrections de la 4.9.48 (AZBA)

- **Bug corrigé (sécurité)** : quand le NOTAM RTBA était dans le briefing de route, la 4.9.48 le
  retirait de la liste *avant* d'en lire les branches. Elle les perdait et affichait « aucune branche
  active pendant votre vol ». Les branches sont maintenant lues dans le briefing ET dans le collage
  séparé.
- **Collage séparé ancien** : il ne vaut plus garantie s'il ne couvre pas le créneau du vol
  (message « activations pas encore publiées » au lieu de « aucune branche active »). Un texte
  collé sans dates est signalé « à vérifier ».
- **Compteurs** : le NOTAM RTBA n'est plus compté dans « au total » (à lire + écartés = total).
- **Moins de texte** : le paragraphe permanent sous la ligne RTBA est supprimé.
- **Banc de tests** : 8 cas RTBA ajoutés, dont celui du bug. `node banc-notam.js` : 55/55.

# Q-code — version 4.9.48 (15/12/2026)

## AZBA indépendante du couloir de NOTAM

Problème : avec un couloir étroit (ex. 5 NM) pour limiter les NOTAM, le
NOTAM RTBA — dont le cercle Q est régional — peut sortir du briefing, alors
qu'une branche active coupe la route. Et quand il y est, son cercle énorme
surcharge la carte.

- **Coller le NOTAM RTBA séparé** (Carte → Couches) : faites sur SOFIA une
  requête large (FIR ou grand couloir) pour le jour du vol, copiez, collez.
  L'appli n'en garde que les créneaux RTBA : **aucun NOTAM ne s'ajoute à
  votre liste**, votre briefing de route en couloir étroit ne change pas.
  Le seul NOTAM « ZONES AIRFORCE RTBA ACT » collé tel quel marche aussi.
  Le collage est mémorisé sur l'appareil, daté, effaçable.
- **AZBA : route seulement** (activé par défaut, réglable dans Couches) :
  en couleur, seules les branches actives qui coupent votre route ou passent
  à moins de 3 NM. Les autres branches actives restent en pâle orangé,
  les inactives en pâle gris-bleu.
- Les NOTAM RTBA ne figurent plus dans la liste des NOTAM ni en marqueurs
  sur la carte : ils alimentent uniquement la couche AZBA et le verdict.
- Si aucun NOTAM RTBA n'est dans le briefing, l'appli le dit franchement
  et indique le collage séparé, au lieu d'un rassurant « aucune activation ».
- Vérifications : `node banc-notam.js` 47/47, syntaxe JS, lecture du collage
  séparé testée (briefing complet, NOTAM seul, texte sans RTBA).

# Q-code — version 4.9.47 (15/12/2026)

## Réseau RTBA complet en pâle

- La couche **AZBA / RTBA** dessine maintenant **tout le réseau** : les
  branches inactives pendant votre créneau en gris-bleu pâle pointillé, les
  branches actives en couleur par-dessus (rouge = plancher au sol, bleu =
  plancher au-dessus du sol), sur les cartes numériques comme sur une capture
  calée et l'image partagée. Le réseau s'affiche même sans briefing collé.
- Liste des 65 branches : tableau SIA « Changement du Réseau Très Basse
  Altitude » du 20/04/2023. Les tracés FFVP embarqués couvrent 63 branches ;
  **R145B et R191B n'ont pas de tracé embarqué** et ne sont donc pas
  dessinées (si l'une d'elles est active pendant votre vol, l'appli le signale
  comme branche au tracé inconnu, à vérifier sur la carte AZBA officielle).
- Touchez une branche pâle : nom, plancher/plafond, et le rappel qu'hors
  créneaux d'activité des appareils peuvent voler en basse altitude dans le
  réseau.
- Vérifications : `node banc-notam.js` 47/47, syntaxe JS, comptage des
  branches et des tracés (65 / 63).

# Q-code — version 4.9.46 (15/12/2026)

## AZBA / RTBA en carte, sans capture d'écran

- Nouvelle couche **AZBA / RTBA** dans le panneau **Couches** de l'onglet Carte
  (affichée par défaut, choix mémorisé sur l'appareil), indépendante de la
  couche NOTAM.
- Les branches RTBA **actives pendant votre créneau de vol** sont dessinées sur
  les cartes numériques (OFM, Bossy, 250k) et aussi sur une capture calée
  (y compris dans l'image partagée), avec leur nom sur la carte.
  **Rouge = plancher au sol, bleu = plancher au-dessus du sol**, comme la
  légende du SIA. Touchez une branche : horaires en heure de Paris **et** en
  UTC, plancher/plafond.
- Le verdict par rapport à votre route (coupe / tout près / loin, branche au
  tracé inconnu) reste affiché dans Briefing et au-dessus de la carte, avec la
  **source et la date de production du briefing SOFIA**. Sans briefing collé,
  ou si aucune branche n'est active / pas encore publiée pour le créneau,
  l'appli le dit au-dessus de la carte au lieu de ne rien montrer.
- Les liens AZBA pointent vers la page officielle du SIA
  (sia.aviation-civile.gouv.fr/schedules).

## Pourquoi pas un accès direct aux données AZBA du SIA ?

Vérifié le 15/12/2026 : la carte AZBA du SIA repose sur une API
**authentifiée et non documentée publiquement** (réponse 401 sans jeton), et
les mentions légales du SIA interdisent la réutilisation de ses contenus sans
autorisation écrite préalable de la DGAC/SIA. L'appli n'embarque donc ni jeton
ni contournement : la couche est alimentée par le **NOTAM officiel
« ZONES AIRFORCE RTBA ACT »** déjà présent dans le briefing SOFIA que vous
collez, croisé avec les tracés de zones FFVP déjà embarqués (édition du
02/11/2026, simplifiés). Conséquences à connaître :

- il faut coller un briefing SOFIA couvrant le créneau du vol (la veille au
  soir ou le matin même, comme d'habitude) ;
- si ce NOTAM n'est pas dans votre briefing, la couche est vide : refaites le
  briefing ou contrôlez sur la carte AZBA officielle ;
- l'information AZBA prévisionnelle ne remplace ni les NOTAM, ni les SUP AIP,
  ni l'AIP (rappel du SIA), et hors créneaux d'activité des appareils peuvent
  voler en basse altitude dans le réseau.

La capture d'écran AZBA reste possible en secours (Cartes image), mais n'est
plus nécessaire au quotidien.

## Vérifications faites

- `node banc-notam.js` : 47/47 cas corrects.
- Syntaxe de tous les fichiers JS vérifiée.
- Lecture du NOTAM RTBA testée sur un exemple du 15/12/2026
  (R45S2, R46A : créneaux UTC correctement extraits, tracés présents).
- Aucune donnée nouvelle envoyée sur un serveur : tout reste sur l'appareil,
  comme avant. Remplacez les fichiers à la même adresse ; le numéro de
  version en bas doit afficher 4.9.46 après mise à jour.
