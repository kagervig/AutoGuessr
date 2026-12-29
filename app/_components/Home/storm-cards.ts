// The trading cards that drift behind the homepage: ten cars, each in four finishes.
const CARS = [
  { id: "twingo", make: "Renault", model: "Twingo" },
  { id: "p504", make: "Peugeot", model: "504" },
  { id: "chr", make: "Toyota", model: "C-HR" },
  { id: "a156", make: "Alfa Romeo", model: "156" },
  { id: "p404", make: "Peugeot", model: "404 Pickup" },
  { id: "ranger", make: "Ford", model: "Ranger" },
  { id: "p505", make: "Peugeot", model: "505" },
  { id: "puma", make: "Ford", model: "Puma" },
  { id: "p505s", make: "Peugeot", model: "505" },
  { id: "p504b", make: "Peugeot", model: "504 Taxi" },
];
const FINISHES = ["sup", "holo", "std", "vin"];

export interface StormCard {
  name: string;
  image: string;
}

/** Ordered so that neighbours are always different cars in different finishes. */
export const STORM_CARDS: StormCard[] = FINISHES.flatMap((_, shift) =>
  CARS.map(({ id, make, model }, i) => ({
    name: `${make} ${model}`,
    image: `/home/storm/${id}-${FINISHES[(i + shift) % FINISHES.length]}.webp`,
  })),
);
