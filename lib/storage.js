import { DatabaseSync } from "node:sqlite";
import { validLayout } from "../public/rack-layout.js";
import { isList, isCollectionPaint } from "../public/schema.js";

export function openStorage(path) {
  const db = new DatabaseSync(path);
  db.exec(`CREATE TABLE IF NOT EXISTS workspace (
    id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, content TEXT NOT NULL
  );
  INSERT OR IGNORE INTO workspace VALUES(1,0,'{"lists":[],"collection":[]}');`);
  const read = db.prepare("SELECT revision,content FROM workspace WHERE id=1");
  const save = db.prepare("UPDATE workspace SET content=?, revision=revision+1 WHERE id=1 AND revision=?");
  return async (req, res, send) => {
    try {
      if (req.method === "GET") {
        const {revision,content} = read.get();
        return send(res,200,{revision,...JSON.parse(content)});
      }
      if (req.method !== "PUT") return send(res,405,{});
      if (req.headers["content-type"] !== "application/json" ||
          req.headers.origin !== "http://" + req.headers.host) return send(res,403,{});
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 16 * 1024 * 1024) return send(res,413,{});
        chunks.push(chunk);
      }
      const {revision,lists,collection,layout = JSON.parse(read.get().content).layout} = JSON.parse(Buffer.concat(chunks).toString()) ?? {};
      if (!Number.isSafeInteger(revision) || !Array.isArray(lists) || !lists.every(isList) ||
          !Array.isArray(collection) || !collection.every(isCollectionPaint) ||
          (layout !== undefined && !validLayout(layout))) return send(res,400,{});
      if (!save.run(JSON.stringify({lists,collection,layout}), revision).changes) return send(res,409,{});
      send(res,200,{revision:revision+1});
    } catch (error) {
      if (error instanceof SyntaxError) return send(res,400,{});
      console.error(error);
      send(res,500,{});
    }
  };
}
