# Site Natural Growth : mise en ligne avec Jèko

## 1. Côté Jèko (business.jeko.africa)
1. Finaliser le niveau de vérification « Création du compte » (sinon l'API répond 403).
2. Paramètres > API & Webhooks > Créer une clé API : noter la **clé** et son **ID**.
3. Récupérer l'**ID du magasin** (storeId) du magasin qui encaisse.
4. Pas d'environnement de test chez Jèko : créer un magasin dédié aux essais et faire 2 ou 3 paiements de 100 F.

## 2. Côté Netlify
1. Mettre ce dossier sur GitHub, puis Netlify > Add new site > Import from Git (Netlify Drop ne gère pas les fonctions).
2. Site settings > Environment variables, ajouter :

| Variable | Valeur |
|---|---|
| JEKO_API_KEY | clé API Jèko |
| JEKO_API_KEY_ID | ID de la clé |
| JEKO_STORE_ID | ID du magasin |
| JEKO_WEBHOOK_SECRET | secret du webhook (étape 3) |
| TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID | facultatif : alerte instantanée sur téléphone à chaque vente |
| SHEET_WEBHOOK | facultatif : URL Google Apps Script pour archiver les ventes |

3. Redéployer.

## 3. Webhook Jèko
Paramètres > API & Webhooks > Créer le webhook avec l'URL :
`https://VOTRE-SITE/api/jeko-webhook`
Copier le secret tout de suite (affiché une seule fois) dans JEKO_WEBHOOK_SECRET.

## 4. À personnaliser
- Prix et frais de livraison : `netlify/lib/catalog.js` (le serveur fait foi) et le tableau `P` + `CONFIG.livraison` dans `index.html`. Garder les deux identiques.
- Numéro WhatsApp et numéros de secours (paiement manuel si Jèko est indisponible) : bloc `CONFIG` en haut du script de `index.html`.

## 5. Google Sheet des ventes (facultatif, gratuit)
Dans un Google Sheet : Extensions > Apps Script, coller ceci, puis Déployer > Application Web (accès : tout le monde) et mettre l'URL dans SHEET_WEBHOOK.

```js
function doPost(e){
  const o=JSON.parse(e.postData.contents);
  SpreadsheetApp.getActiveSheet().appendRow([new Date(),o.ref,o.nom,o.tel,o.adr,o.produits,o.liv,o.total,o.method,o.note||""]);
  return ContentService.createTextOutput("ok");
}
```

## Comment ça marche
Panier > coordonnées > choix de l'opérateur > page de paiement Jèko > retour sur le site avec confirmation automatique.
Le serveur recalcule toujours le total à partir des prix officiels : un client ne peut pas modifier le montant.
Chaque paiement validé est enregistré (Netlify Blobs) et signalé par Telegram et/ou Google Sheet.


## Modes de paiement (mise à jour)

- **Paiement à la livraison** : disponible tout de suite (Abidjan et retrait sur place, voir `CONFIG.cod` dans `index.html`).
- **Mobile money manuel** : renseigner `wave`, `orange`, `mtn`, `moov` ou `djamo` dans `CONFIG` (index.html). Un mode vide n'est pas proposé.
- **Jèko (paiement en ligne)** : passer `CONFIG.jeko` à `true` quand l'API partenaire de Jèko sera réactivée (elle répond « partner_api_disabled » pour l'instant).
- Les commandes sont enregistrées dans Netlify Blobs. Pour les recevoir : variables `TELEGRAM_BOT_TOKEN` et `TELEGRAM_CHAT_ID`, ou `SHEET_WEBHOOK`. Sinon, le client les envoie aussi sur WhatsApp.
- Les e-mails des abonnés (bannière et pied de page) vont dans Blobs `abonnes` et dans les mêmes notifications.

## Tableau de bord boutique

- Adresse : `https://natural-growth.netlify.app/admin`
- Dans Netlify, ajouter la variable `ADMIN_PASSWORD` (8 caractères minimum), puis redéployer. Sans elle, la page reste inaccessible.
- Onglet Statistiques : ventes du mois, évolution, panier moyen, graphique sur 12 mois, détail par mois, produits, paiements et zones.
- Chaque commande peut être modifiée (client, produits, livraison, paiement, statut ; le total est recalculé), validée ou supprimée.
- Il liste les commandes (statut, client, adresse, bouton WhatsApp), permet de marquer « Paiement reçu », « Livrée » ou « Annulée », affiche les abonnés e-mail et exporte en CSV (Excel).

- Onglet Livraison (admin) : frais par commune d'Abidjan et par destination à l'intérieur du pays, ajout et suppression de zones, case « à la livraison » pour autoriser le paiement à la réception. Pour l'intérieur du pays, le client précise sa ville. Les frais sont lus par le site et recalculés par le serveur.

- Onglet Produits (admin) : ajouter, modifier, masquer ou supprimer des produits, changer les prix, envoyer une photo, mettre une promotion (ancien prix barré, pourcentage affiché automatiquement). Le serveur recalcule toujours les totaux avec les prix enregistrés.
