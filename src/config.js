export const CONFIG = {
  appName: "Cartoon Universe Studio",
  schemaVersion: 1,
  canvas: { width: 1280, height: 720 },
  frameRate: 12,
  limits: {
    maxProjects: 60,
    maxCharacters: 200,
    maxObjectsPerScene: 300,
    assetCacheBytes: 96 * 1024 * 1024,
    historySteps: 100,
  },
  colors: { background: "#0b1024", accent: "#ffb454" },
  storage: { dbName: "cartoon-universe", dbVersion: 1 },
};
