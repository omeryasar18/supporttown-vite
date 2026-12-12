// Images for the parallax hero.
// To use your own photos: put them in /public/images and change "src" below,
// e.g. src: "/images/ilidza.jpg". Landscape photos (4:3 or wider) work best.

export const HERO_MAIN = {
  src: "/images/hero-neighborhood.svg",
  alt: "img.main", // translation key
};

// speed = how many pixels the tile travels up while you scroll through the hero.
// Different speeds create the parallax depth effect.
export const HERO_TILES = [
// key = translation keys img.<key>.alt / img.<key>.caption in src/i18n
  { src: "/images/tile-cleanup.svg", key: "cleanup", speed: -700 },
  { src: "/images/tile-groceries.svg", key: "groceries", speed: -950 },
  { src: "/images/tile-tutoring.svg", key: "tutoring", speed: -1050 },
  { src: "/images/tile-planting.svg", key: "planting", speed: -1250 },
];
