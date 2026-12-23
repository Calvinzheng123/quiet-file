export function storage(mode: "read" | "save" | "delete", value?: unknown) {
  return new Promise<any>((resolve, reject) => {
    const request = indexedDB.open("quiet-study", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("local");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result,
        tx = db.transaction(
          "local",
          mode === "read" ? "readonly" : "readwrite",
        ),
        s = tx.objectStore("local");
      let op =
        mode === "read"
          ? s.get("profile")
          : mode === "save"
            ? s.put(value, "profile")
            : s.clear();
      tx.oncomplete = () => {
        db.close();
        resolve(op.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
export function get(key, init) {
  try {
    return JSON.parse(localStorage.getItem("study:" + key) ?? "null") ?? init;
  } catch {
    return init;
  }
}
export function put(key, v) {
  try {
    localStorage.setItem("study:" + key, JSON.stringify(v));
  } catch {
    document
      .getElementById("warning")
      ?.replaceChildren("Preferences cannot be saved in this browser.");
  }
}
export function log(event, game?, action?) {
  if (!get("off", false))
    put("events", [
      ...get("events", []).slice(-999),
      { event, game, action, time: Date.now() },
    ]);
}
