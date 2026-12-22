# HobbyList on ZimaOS

Use a trusted home network. All devices on the allowed IPv4 subnet share one editable workspace over HTTP without passwords. Keep guests on an isolated network. Leave router port forwarding, public tunnels and reverse proxies off. The container uses Linux host networking to check the real client IP. Price searches still contact external shops.

## Install

Reserve the server's private IPv4 address in your router. Extract the application to a directory separate from the database, for example /DATA/AppData/hobbylist/app. From that directory in a ZimaOS terminal with Docker Compose, run the following. Replace the example address with the ZimaOS LAN address and set LAN_PREFIX to the actual subnet length (24 for 255.255.255.0). Use a new empty data directory for the first install.

```sh
sudo mkdir -p /DATA/AppData/hobbylist/data
sudo chown 1000:1000 /DATA/AppData/hobbylist/data
sudo chmod 700 /DATA/AppData/hobbylist/data
printf 'LAN_IP=192.168.1.50\nLAN_PREFIX=24\n' > .env
sudo docker compose up -d --build
sudo docker compose logs --tail 30
```

Open http://192.168.1.50:3080 using your actual address. Use the numeric IP, not a DNS alias. The app binds only to that interface and rejects clients outside the configured subnet. If the IP changes, edit .env and run sudo docker compose up -d again.

## Transfer existing data before making any new edits

1. Open the original Vercel URL in the original browser profile. If the new version is deployed there, click **Exporter**. Otherwise run the following in that page's developer console. This reads the two existing local keys and downloads a file without modifying either key or sending data anywhere.

```js
(() => {
  const lists = JSON.parse(localStorage.getItem("hobbyList.v1") ?? "[]");
  const collection = JSON.parse(localStorage.getItem("hobbyList.collection.v1") ?? "[]");
  if (!Array.isArray(lists) || !Array.isArray(collection) || !(lists.length + collection.length))
    throw Error("Check the original browser profile and URL");
  const a = document.createElement("a");
  a.download = "hobbylist-backup.json";
  a.href = URL.createObjectURL(new Blob([JSON.stringify({lists, collection})], {type:"application/json"}));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
})();
```

2. On the new server click **Importer**, select the file and verify the counts. Import is available only before the first successful save to prevent overwrites. There is no automatic merge of separate browser profiles.
3. Check both lists and collection on another device. Run `sudo docker compose restart`, refresh and check again. Keep the export and original browser copy until verified. The Vercel version remains separate.

## Daily use and backups

Wait for **Enregistré sur le serveur** before leaving. **Actualiser** loads other devices' changes. If a save fails, stay on the page and retry or export. In a conflict, export before refreshing and reapply your changes manually. Unsaved edits are in memory. The shared app requires a LAN connection.

The SQLite file lives at /DATA/AppData/hobbylist/data/hobbylist.db and survives rebuilds. Keep independent backups. Use **Exporter** regularly or stop the service with `sudo docker compose stop`, copy the data directory to separate storage and run `sudo docker compose start`. To restore a directory backup, stop the service, preserve the current directory separately, restore the backup with ownership 1000:1000 and start again. Keep backups outside the application folder.

## Homarr

Open Homarr via HTTP using the same numeric LAN IP as HobbyList. Add an iFrame widget to the board and set its Embed URL to http://192.168.1.50:3080/homarr/empty (replace the example IP). The read-only list refreshes every minute. A different hostname or an HTTPS dashboard requires additional configuration.

For larger text, use `/homarr/empty?size=large` on the same server. This increases the size of both paint names and references.

## Update an existing installation

Use **Exporter** first and keep the JSON backup off the server. Keep the existing project folder, hidden .env file and /DATA/AppData/hobbylist/data directory. Do not repeat the first-install steps. The existing database and Homarr URL remain in use.

Extract the updated ZIP and copy its contents over the existing application files. Make sure compose.yaml and Dockerfile are directly alongside the existing .env file. From that same directory run:

```sh
sudo docker compose config --quiet
sudo docker compose up -d --build
sudo docker compose ps
```

Check for healthy after a minute. If the check fails, run `sudo docker compose logs --tail 50`. Refresh the app and confirm your lists and collection are present.

### Optional GitHub builds

If Docker can read the GitHub repository, you can instead replace only compose.yaml and add the following line once to the existing .env file. Leave LAN_IP and LAN_PREFIX unchanged.

```dotenv
HOBBYLIST_SOURCE=https://github.com/benjamin-jouanno/hobbyList.git#master
```

Run the same Compose commands after pushing to master. The server builds from the latest pushed commit each time you request a rebuild. A GitHub push alone does not update the running container. To switch back to local builds, remove the HOBBYLIST_SOURCE line and copy the full ZIP contents before rebuilding.
