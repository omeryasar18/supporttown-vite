// Images for the parallax hero.
// To use your own photos: put them in /public/images and change "src" below,
// e.g. src: "/images/ilidza.jpg". Landscape photos (4:3 or wider) work best.

export const HERO_MAIN = {
  src: "/images/hero-neighborhood.svg",
  alt: "A green neighborhood with houses, trees and a river",
};

// speed = how many pixels the tile travels up while you scroll through the hero.
// Different speeds create the parallax depth effect.
export const HERO_TILES = [
  { src: "/images/tile-cleanup.svg", alt: "Neighbors cleaning the riverside", caption: "🧤 Riverside clean-up", speed: -700 },
  { src: "/images/tile-groceries.svg", alt: "Groceries for an elderly neighbor", caption: "🛒 Groceries for neighbors", speed: -950 },
  { src: "/images/tile-tutoring.svg", alt: "A student getting tutoring help", caption: "📚 Free tutoring", speed: -1050 },
  { src: "/images/tile-planting.svg", alt: "Neighbors planting trees in the park", caption: "🌱 Tree planting", speed: -1250 },
];
