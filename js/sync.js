/* Cloud backup into a PRIVATE GitHub repository owned by the user. */
(function (root) {
  "use strict";
  const FILE = "khata-data.json";

  const toBase64 = text => {
    let bin = "";
    for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b);
    return btoa(bin);
  };
  const fromBase64 = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, "")), c => c.charCodeAt(0)));

  async function api(cfg, path, options) {
    const res = await fetch("https://api.github.com/repos/" + cfg.repo + path, {
      cache: "no-store", ...options,
      headers: { Authorization: "Bearer " + cfg.token, Accept: "application/vnd.github+json" }
    });
    if (res.ok) return res.json();
    const err = new Error(
      res.status === 401 ? "The token is wrong or has expired." :
      res.status === 403 ? "The token is not allowed to write to this repo." :
      res.status === 404 ? "Repo not found. Check the name (username/repo) and the token." :
      "GitHub error " + res.status);
    err.status = res.status;
    throw err;
  }

  /* Downloads the cloud copy, merges it with local data and uploads the result if it differs. */
  async function sync(cfg, getLocal, setLocal) {
    const repo = await api(cfg, "");
    if (!repo.private) throw new Error("This repo is PUBLIC. Create a private repo for your data.");
    for (let attempt = 0; ; attempt++) {
      let sha, remote = Khata.empty();
      try {
        const file = await api(cfg, "/contents/" + FILE);
        sha = file.sha;
        const content = file.content || (await api(cfg, "/git/blobs/" + sha)).content; // files over 1 MB
        remote = Khata.clean(JSON.parse(fromBase64(content)));
      } catch (e) { if (e.status !== 404) throw e; }
      const merged = Khata.merge(getLocal(), remote);
      setLocal(merged);
      if (sha && same(merged, remote)) return;
      try {
        await api(cfg, "/contents/" + FILE, {
          method: "PUT",
          body: JSON.stringify({ message: "Update khata data", content: toBase64(JSON.stringify(merged)), sha })
        });
        return;
      } catch (e) {
        if (attempt >= 2 || (e.status !== 409 && e.status !== 422)) throw e; // another device saved meanwhile
      }
    }
  }

  const same = (a, b) => a.opening.at === b.opening.at &&
    Object.keys(a.records).length === Object.keys(b.records).length &&
    Object.values(a.records).every(r => b.records[r.id] && b.records[r.id].at === r.at);

  root.Sync = { sync };
})(this);
