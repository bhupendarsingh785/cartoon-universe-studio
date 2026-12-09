# Data schema and persistence

## Project

`id`, `name`, `schemaVersion`, `width`, `height`, `frameRate`, `createdAt`, `updatedAt`, `activeSceneId`, `scenes[]`.

## Scene

`id`, `name`, `duration`, `objects[]`, `timeline.tracks[]`, timestamps.

## Scene object

`id`, `type`, `assetId`, `transform{x,y,scaleX,scaleY,rotation}`, `layer`, `visible`, `locked`, `color`, optional character appearance overrides.

## Stable identity

IDs are generated once and do not depend on display names. Renaming a project, scene or character must not change its ID.

## IndexedDB v1 stores

`projects` and `backups` are the required V0.1 stores. Additional stores are reserved for reusable characters, outfits, animals, buildings, worlds, stories, animation records, pack metadata and settings. V0.1 serializes its active scene data within the project record to preserve a single atomic project write.

## Migrations

`schemaVersion` is stored on each project. A future migration must be pure and version-to-version: validate input, create a transformed copy, validate output, then persist the new revision. Never mutate the only copy of a user's project in place. V0.1 accepts schema version 1 only; unsupported future versions must be rejected rather than silently downgraded.
