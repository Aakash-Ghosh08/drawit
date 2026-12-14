const LIST = [
  'apple','banana','bicycle','bird','book','bowtie','bucket','butterfly','cactus','cake',
  'camera','candle','car','cat','chair','clock','cloud','coffee cup','crab','crown',
  'cup','diamond','dog','donut','door','duck','envelope','eye','eyeglasses','face',
  'fish','flower','fork','guitar','hammer','hat','headphones','house','ice cream','key',
  'ladder','leaf','light bulb','lightning','moon','mountain','mushroom','octopus','pants','pencil',
  'pineapple','pizza','rabbit','rainbow','sailboat','scissors','snail','snowman','spider','star',
  'sun','sword','t-shirt','teapot','tree','umbrella','whale','wine glass'
];

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// deterministic shuffle -> no repeats within LIST.length days
const rand = mulberry32(20261214);
export const CATEGORIES = [...LIST];
for (let i = CATEGORIES.length - 1; i > 0; i--) {
  const j = Math.floor(rand() * (i + 1));
  [CATEGORIES[i], CATEGORIES[j]] = [CATEGORIES[j], CATEGORIES[i]];
}