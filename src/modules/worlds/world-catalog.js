// Lightweight procedural catalog. These are named variants/metadata, not a claim
// that 60 individually illustrated production assets are already included.
const groups = {
  residential: ['Village mud house','Thatched cottage','Brick village home','Courtyard haveli','Rural farmhouse','Single-storey home','Two-storey home','Apartment block','Modern villa','Row house','Townhouse','Hill house'],
  education: ['Primary school','High school','College','University block','Coaching centre','Kindergarten'],
  healthcare: ['Village clinic','Primary health centre','General hospital','Maternity hospital','Dental clinic','Veterinary hospital'],
  shopping: ['Kirana shop','Vegetable market stall','Clothing store','Grocery supermarket','Shopping arcade','Tea stall','Restaurant','Pharmacy'],
  transport: ['Bus station','Railway station','Metro station','Auto stand','Fuel station','Truck depot'],
  government: ['Village panchayat','Municipal office','Police station','Fire station','Post office'],
  industrial: ['Small workshop','Factory shed','Textile mill','Warehouse','Power substation'],
  community: ['Temple','Mosque','Gurudwara','Church','Community hall'],
  recreation: ['Public park pavilion','Sports club','Cinema hall','Museum'],
  rural: ['Animal shed','Grain storage','Dairy farm']
};
const palette = ['#d7a36b','#c98b67','#e6c58b','#b9c6d8','#d6d0c3','#9bb8a0','#d7a0a0','#c9b0dc'];
export const BUILDING_VARIANTS = Object.freeze(Object.entries(groups).flatMap(([category, names]) => names.map((name, index) => ({
  id: `${category}_${index + 1}`,
  name,
  category,
  color: palette[(index + Object.keys(groups).indexOf(category)) % palette.length],
  roofStyle: ['flat','sloped','arched','terrace'][index % 4],
  floors: 1 + (index % 4),
  windowCount: 2 + ((index * 3) % 9)
}))));
export const VEHICLE_CATALOG = Object.freeze(['Bicycle','Motorcycle','Scooter','Auto-rickshaw','Hatchback car','Sedan','SUV','Jeep','Electric car','Taxi','School bus','City bus','Mini bus','Truck','Tractor','Bullock cart','Horse cart','Passenger train','Freight train','Metro train']);
export const ANIMAL_CATALOG = Object.freeze(['Dog','Cat','Cow','Buffalo','Bull','Goat','Sheep','Horse','Donkey','Camel','Elephant','Deer','Monkey','Fox','Wolf','Lion','Tiger','Bear','Rabbit','Squirrel','Peacock','Pigeon','Sparrow','Crow','Parrot','Eagle','Owl','Duck','Hen','Swan','Frog','Turtle','Fish','Snake','Lizard','Butterfly','Bee','Ant','Dragonfly','Crab']);
export const ENVIRONMENT_CATALOG = Object.freeze(['Village road','City road','Highway','Footpath','Zebra crossing','Traffic signal','Street light','Bridge','Railway track','Railway platform','Park','Playground','Garden','Forest','Jungle','Mountain','Hill','River','Pond','Lake','Field','Farm','Desert','Waterfall','Clouds','Rain','Fog','Sunset','Night sky','Street market']);
export function catalogSummary(){return {buildingVariants:BUILDING_VARIANTS.length,vehicleTypes:VEHICLE_CATALOG.length,animalTypes:ANIMAL_CATALOG.length,environmentTypes:ENVIRONMENT_CATALOG.length};}
