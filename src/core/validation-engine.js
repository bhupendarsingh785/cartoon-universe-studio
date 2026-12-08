import { invalid } from "../utils/errors.js";

const T = {
  string: (v) => typeof v === "string",
  number: (v) => typeof v === "number" && Number.isFinite(v),
  int: (v) => Number.isInteger(v),
  bool: (v) => typeof v === "boolean",
  array: (v) => Array.isArray(v),
  object: (v) => v !== null && typeof v === "object" && !Array.isArray(v),
};

export function createValidationEngine() {
  const schemas = new Map();

  function register(name, schema) {
    if (!schema || typeof schema !== "object") throw invalid("schema object chahiye");
    schemas.set(name, schema);
    return true;
  }

  function check(schema, value, path = "") {
    const errs = [];
    for (const [key, rule] of Object.entries(schema)) {
      const p = path ? `${path}.${key}` : key;
      const v = value ? value[key] : undefined;
      const optional = rule.optional === true;

      if (v === undefined || v === null) {
        if (!optional) errs.push({ path: p, msg: "zaroori hai" });
        continue;
      }
      const type = rule.type;
      if (type && T[type] && !T[type](v)) { errs.push({ path: p, msg: `${type} hona chahiye` }); continue; }
      if (rule.min !== undefined && typeof v === "number" && v < rule.min) errs.push({ path: p, msg: `min ${rule.min}` });
      if (rule.max !== undefined && typeof v === "number" && v > rule.max) errs.push({ path: p, msg: `max ${rule.max}` });
      if (rule.minLen !== undefined && typeof v === "string" && v.length < rule.minLen) errs.push({ path: p, msg: `min length ${rule.minLen}` });
      if (rule.oneOf && !rule.oneOf.includes(v)) errs.push({ path: p, msg: `in ${rule.oneOf.join("/")}` });
      if (rule.pattern && typeof v === "string" && !rule.pattern.test(v)) errs.push({ path: p, msg: "pattern galat" });
      if (rule.nested && T.object(v)) errs.push(...check(rule.nested, v, p).errors);
    }
    return { ok: errs.length === 0, errors: errs };
  }

  function validate(name, value) {
    const schema = schemas.get(name);
    if (!schema) throw invalid(`schema nahi mila: ${name}`);
    const r = check(schema, value);
    if (!r.ok) throw invalid(`validation fail: ${name}`, r.errors);
    return true;
  }

  function test(name, value) {
    const schema = schemas.get(name);
    if (!schema) return { ok: false, errors: [{ path: "", msg: "schema nahi mila" }] };
    return check(schema, value);
  }

  return { register, validate, test, schemas: () => [...schemas.keys()] };
}
