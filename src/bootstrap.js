import { CONFIG } from "./config.js";
import { createEventBus } from "./core/event-bus.js";
import { createHistoryEngine } from "./core/history-engine.js";
import { createValidationEngine } from "./core/validation-engine.js";
import { createProjectEngine } from "./core/project-engine.js";
import { createSceneEngine } from "./core/scene-engine.js";
import { createAssetEngine } from "./core/asset-engine.js";
import { createRenderer } from "./core/renderer.js";
import { createLifecycleManager } from "./core/lifecycle-manager.js";
import { createCharacterService } from "./modules/characters/character-service.js";
import { createAnimalService } from "./modules/animals/animal-service.js";
import { createBuildingService } from "./modules/buildings/building-service.js";
import { createObjectService } from "./modules/objects/object-service.js";
import { createWorldService } from "./modules/worlds/world-service.js";
import { createKeyframeService } from "./modules/animation/keyframe-service.js";
import { createTimelineService } from "./modules/animation/timeline-service.js";
import { createDatabase } from "./storage/database.js";
import { createProjectStore } from "./storage/stores.js";

// Saare modules ek jagah bante hain — koi module doosre ko import nahi karta
export async function bootstrap() {
  const bus = createEventBus();
  const db = createDatabase({ name: CONFIG.storage.dbName, version: CONFIG.storage.dbVersion });
  await db.open();

  const store = createProjectStore({ db });
  const history = createHistoryEngine({ limit: CONFIG.limits.historySteps });
  const validation = createValidationEngine();
  const projects = createProjectEngine({ bus, history, store });
  const scenes = createSceneEngine({ bus });
  const assets = createAssetEngine({ bus });
  const renderer = createRenderer({ bus });
  const lifecycle = createLifecycleManager({ bus });
  const characters = createCharacterService({ bus });
  const animals = createAnimalService({ bus });
  const buildings = createBuildingService({ bus });
  const props = createObjectService({ bus });
  const worlds = createWorldService({ bus });
  const keyframes = createKeyframeService({ bus });
  const timeline = createTimelineService({ bus, keyframes });

  lifecycle.register(() => timeline.destroy());
  lifecycle.register(() => renderer.detach());
  lifecycle.register(() => assets.clear());
  lifecycle.register(() => db.close());
  lifecycle.start();

  return { bus, db, store, history, validation, projects, scenes, assets,
           renderer, lifecycle, characters, animals, buildings, props, worlds,
           keyframes, timeline, CONFIG };
}
