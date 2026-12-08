// Character ko SVG me — print/scale ke liye
import { BODY_TEMPLATES, SKINS, HAIRS, EYES, EXPRESSIONS } from "../characters/character-presets.js";

export function characterToSVG(c, size = 240) {
  const body = BODY_TEMPLATES[c.body.template] || BODY_TEMPLATES.adult_standard;
  const headH = size / body.headUnits;
  const skin = SKINS[c.appearance.skin] || "#e8b48c";
  const hair = (HAIRS[c.appearance.hair] || HAIRS.hair_01).color;
  const eye = (EYES[c.appearance.eyes] || EYES.eyes_01).iris;
  const ex = EXPRESSIONS[c.appearance.expression] || EXPRESSIONS.neutral;
  const H = size, w = size * 0.5;
  const hipY = H * 0.58, shY = H * 0.28, headY = H * 0.16;
  const mouth = ex.mouth === "smile" ? "M -8 8 Q 0 16 8 8" : ex.mouth === "frown" ? "M -8 12 Q 0 4 8 12" : "M -8 10 L 8 10";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}">
  <rect width="100%" height="100%" fill="none"/>
  <ellipse cx="${w / 2}" cy="${H - 4}" rx="${headH * 0.62}" ry="${headH * 0.13}" fill="rgba(0,0,0,.35)"/>
  <rect x="${w / 2 - headH * 0.16}" y="${hipY}" width="${headH * 0.13}" height="${H * 0.42}" rx="6" fill="${skin}" opacity=".82"/>
  <rect x="${w / 2 + headH * 0.03}" y="${hipY}" width="${headH * 0.13}" height="${H * 0.42}" rx="6" fill="${skin}" opacity=".82"/>
  <path d="M ${w / 2 - headH * 0.55} ${shY} L ${w / 2 + headH * 0.55} ${shY} L ${w / 2 + headH * 0.42} ${hipY} L ${w / 2 - headH * 0.42} ${hipY} Z" fill="#c0392b"/>
  <circle cx="${w / 2}" cy="${headY + headH * 0.2}" r="${headH * 0.32}" fill="${skin}"/>
  <path d="M ${w / 2 - headH * 0.32} ${headY + headH * 0.12} A ${headH * 0.32} ${headH * 0.28} 0 0 1 ${w / 2 + headH * 0.32} ${headY + headH * 0.12} Z" fill="${hair}"/>
  <circle cx="${w / 2 - headH * 0.12}" cy="${headY + headH * 0.2}" r="${headH * 0.06}" fill="#fff"/>
  <circle cx="${w / 2 + headH * 0.12}" cy="${headY + headH * 0.2}" r="${headH * 0.06}" fill="#fff"/>
  <circle cx="${w / 2 - headH * 0.12}" cy="${headY + headH * 0.2}" r="${headH * 0.03}" fill="${eye}"/>
  <circle cx="${w / 2 + headH * 0.12}" cy="${headY + headH * 0.2}" r="${headH * 0.03}" fill="${eye}"/>
  <path d="${mouth}" transform="translate(${w / 2} ${headY + headH * 0.42})" stroke="#8e3b34" stroke-width="2" fill="none" stroke-linecap="round"/>
</svg>`;
}
