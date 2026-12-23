import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { localNetwork } from "./lan.js";
import { listsJson, collectionJson } from "../public/demo.js";

test("LAN restricts peers to the configured private subnet", () => {
  const allows = localNetwork("192.168.10.44", 24);
  assert.ok(allows("192.168.10.203"));
  for (const ip of ["192.168.11.44", "8.8.8.8", "::1"]) assert.ok(!allows(ip));
  assert.throws(() => localNetwork("0.0.0.0", 0));
  assert.throws(() => localNetwork("10.0.0.2", 7));
});

test("shared workspace survives restart and rejects stale or invalid edits", {timeout:15000}, async t => {
  const dir = mkdtempSync(join(tmpdir(), "hobby-test-"));
  let child;
  async function stop() {
    if (child?.exitCode === null && !child.signalCode) {
      const done = once(child, "exit");
      child.kill();
      await done;
    }
  }
  t.after(async () => {
    await stop();
    rmSync(dir, {recursive:true, force:true});
  });
  async function start() {
    child = spawn(process.execPath, ["server.js"], {
      env: {...process.env, PORT:"0", LAN_IP:"127.0.0.1", LAN_PREFIX:"32", DATABASE_PATH:join(dir,"test.db")},
      stdio:["ignore","pipe","inherit"]
    });
    const [line] = await once(child.stdout, "data");
    return line.toString().trim().split(" ").at(-1);
  }
  const origin = await start();
  assert.match(await (await fetch(origin)).text(), /<html data-shared/);
  const url = origin + "/api/data";
  const widget = origin + "/homarr/empty";
  assert.match(await (await fetch(widget)).text(), /Aucun pot vide/);
  assert.equal((await fetch(widget, {method:"PUT"})).status, 405);
  const put = (body, site=origin) => fetch(url, {
    method:"PUT", headers:{"Content-Type":"application/json", Origin:site}, body:JSON.stringify(body)
  });
  const data = {revision:0, lists:JSON.parse(listsJson), collection:JSON.parse(collectionJson)};
  data.collection.push(
    {...data.collection[0], status:"empty", name:"<script>test</script>", note:"PRIVATE_NOTE"},
    {...data.collection[0], status:"owned", name:"OWNED_PAINT"}
  );
  assert.equal((await put(data, "http://example.org")).status,403);
  assert.equal((await put({...data,lists:[{}]})).status,400);
  const rack = {name:"Atelier", type:"pots", slots:Array(26).fill(null), x:-20, z:35, angle:45};
  rack.slots[0] = data.collection[0].id;
  assert.equal((await put({...data,layout:{columns:2,racks:[rack,rack]}})).status,400);
  data.layout = {columns:2,racks:[rack]};
  assert.equal((await put(data)).status,200);
  const html = await (await fetch(widget)).text();
  assert.match(html, /&lt;script&gt;test/);
  assert.doesNotMatch(html, /PRIVATE_NOTE|OWNED_PAINT|<script>/);
  assert.equal(html.split("<li>").length - 1, data.collection.filter(p => p.status === "empty").length);
  assert.equal((await put({...data,collection:[]})).status,409);
  await stop();
  const next = await start();
  assert.deepEqual(await (await fetch(next+"/api/data")).json(), {...data,revision:1});
});
