// Items and recipes. Pure data, shared by the engine, the UI and the tools.

/** Item id -> colour and the shape used to draw it (shape + colour, so items
 *  stay distinguishable without colour vision). */
export const ITEMS = {
  iron: { color: '#8fa3b5', shape: 'ore' },
  copper: { color: '#d9793f', shape: 'ore' },
  coal: { color: '#4a4f57', shape: 'ore' },
  stone: { color: '#cbbf9f', shape: 'ore' },
  oil: { color: '#7a4fa3', shape: 'drop' },
  ironIngot: { color: '#b9c9d6', shape: 'ingot' },
  copperIngot: { color: '#f09a5b', shape: 'ingot' },
  steel: { color: '#5f86a8', shape: 'ingot' },
  plate: { color: '#a9bccb', shape: 'plate' },
  rod: { color: '#93a9ba', shape: 'rod' },
  screw: { color: '#c2ccd3', shape: 'screw' },
  wire: { color: '#ef8a48', shape: 'ring' },
  cable: { color: '#c4552b', shape: 'coil' },
  concrete: { color: '#ddd5c2', shape: 'plate' },
  plastic: { color: '#4fb3d9', shape: 'drop' },
  resin: { color: '#c46ac0', shape: 'drop' },
  fuel: { color: '#e5533d', shape: 'can' },
  circuit: { color: '#3fae74', shape: 'chip' },
  reinforced: { color: '#7d9fd0', shape: 'cross' },
  motor: { color: '#e3b341', shape: 'gear' },
  frame: { color: '#d08c60', shape: 'frame' },
  module: { color: '#f2d15c', shape: 'star' },
};

/** Recipe id -> machine, inputs and outputs per craft, and the most crafts
 *  one machine can do per minute. */
export const RECIPES = {
  smeltIron: { machine: 'smelter', in: { iron: 1 }, out: { ironIngot: 1 }, max: 30 },
  smeltCopper: { machine: 'smelter', in: { copper: 1 }, out: { copperIngot: 1 }, max: 30 },
  steel: { machine: 'foundry', in: { iron: 2, coal: 1 }, out: { steel: 2 }, max: 15 },
  plate: { machine: 'press', in: { ironIngot: 3 }, out: { plate: 2 }, max: 10 },
  rod: { machine: 'lathe', in: { ironIngot: 1 }, out: { rod: 1 }, max: 20 },
  screw: { machine: 'lathe', in: { rod: 1 }, out: { screw: 4 }, max: 15 },
  wire: { machine: 'winder', in: { copperIngot: 1 }, out: { wire: 2 }, max: 30 },
  cable: { machine: 'winder', in: { wire: 2 }, out: { cable: 1 }, max: 30 },
  concrete: { machine: 'mixer', in: { stone: 3 }, out: { concrete: 1 }, max: 15 },
  refine: { machine: 'refinery', in: { oil: 3 }, out: { plastic: 2, resin: 1 }, max: 20 },
  fuel: { machine: 'refinery', in: { resin: 2 }, out: { fuel: 1 }, max: 30 },
  circuit: { machine: 'assembler', in: { plastic: 1, wire: 2 }, out: { circuit: 1 }, max: 15 },
  reinforced: { machine: 'assembler', in: { plate: 2, screw: 4 }, out: { reinforced: 1 }, max: 10 },
  motor: { machine: 'assembler', in: { rod: 2, cable: 1 }, out: { motor: 1 }, max: 15 },
  frame: { machine: 'assembler', in: { steel: 2, concrete: 1 }, out: { frame: 1 }, max: 15 },
  module: { machine: 'integrator', in: { circuit: 1, motor: 1, frame: 1 }, out: { module: 1 }, max: 10 },
};
