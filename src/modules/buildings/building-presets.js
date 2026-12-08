export const BUILDINGS = {
  hut:       { label: "झोपड़ी",     w: 160, h: 110, roof: "thatched", wall: "#8a6a48", roofColor: "#5a4028" },
  house:     { label: "घर",        w: 180, h: 150, roof: "sloped",   wall: "#c8b8a0", roofColor: "#8a3a2a" },
  shop:      { label: "दुकान",      w: 200, h: 160, roof: "flat",     wall: "#b8a890", roofColor: "#6a6a70", sign: true },
  school:    { label: "स्कूल",      w: 280, h: 200, roof: "flat",     wall: "#d8c8b0", roofColor: "#5a6a8a", windows: 6 },
  hospital:  { label: "अस्पताल",    w: 300, h: 210, roof: "flat",     wall: "#e8e8e0", roofColor: "#c0392b", cross: true },
  temple:    { label: "मंदिर",      w: 170, h: 190, roof: "dome",     wall: "#d8c8a0", roofColor: "#c89a3a" },
  tower:     { label: "टावर",       w: 200, h: 380, roof: "flat",     wall: "#8a8a94", roofColor: "#6a6a74", windows: 12 },
  apartment: { label: "अपार्टमेंट", w: 240, h: 340, roof: "flat",     wall: "#a8a8b0", roofColor: "#7a7a84", windows: 10 },
  factory:   { label: "कारखाना",    w: 320, h: 180, roof: "sawtooth", wall: "#8a8a88", roofColor: "#5a5a58", chimney: true },
  station:   { label: "स्टेशन",     w: 340, h: 170, roof: "arched",   wall: "#c8b8a0", roofColor: "#7a4a3a" },
};
export function buildingNames() { return Object.keys(BUILDINGS); }
