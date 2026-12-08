import { invalid } from "../../utils/errors.js";
import { BODY_TEMPLATES, SKINS, HAIRS, EYES, EXPRESSIONS } from "./character-presets.js";

export function validateCharacter(c) {
  if (!c || typeof c !== "object") throw invalid("character object chahiye");
  if (!c.name || typeof c.name !== "string") throw invalid("name chahiye");
  if (c.name.length > 60) throw invalid("name 60 akshar tak");
  if (c.type !== "human") throw invalid("abhi sirf type=human");

  const b = c.body || {};
  if (!BODY_TEMPLATES[b.template]) throw invalid(`body.template galat: ${b.template}`);
  if (b.height !== undefined && !(b.height >= 0.6 && b.height <= 1.6)) throw invalid("body.height 0.6..1.6");
  if (b.width !== undefined && !(b.width >= 0.6 && b.width <= 1.6)) throw invalid("body.width 0.6..1.6");

  const a = c.appearance || {};
  if (!SKINS[a.skin]) throw invalid(`skin galat: ${a.skin}`);
  if (!HAIRS[a.hair]) throw invalid(`hair galat: ${a.hair}`);
  if (!EYES[a.eyes]) throw invalid(`eyes galat: ${a.eyes}`);
  if (a.expression && !EXPRESSIONS[a.expression]) throw invalid(`expression galat: ${a.expression}`);

  if (c.accessories && !Array.isArray(c.accessories)) throw invalid("accessories array chahiye");
  return true;
}
