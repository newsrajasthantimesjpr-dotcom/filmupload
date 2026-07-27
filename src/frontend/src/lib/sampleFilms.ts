import type { Film } from "../backend";

interface SampleFilmInput {
  id: number;
  title: string;
  genre: string;
  releaseYear: number;
  description: string;
  poster: string;
}

function sampleBlob(directUrl: string) {
  return {
    getDirectURL: () => directUrl,
    getBytes: async () => new Uint8Array(),
    withUploadProgress: () => ({}) as never,
  } as never;
}

function createSampleFilm(input: SampleFilmInput): Film {
  return {
    id: BigInt(input.id),
    title: input.title,
    genre: input.genre,
    releaseYear: BigInt(input.releaseYear),
    description: input.description,
    uploadedBy: null as never,
    createdAt: BigInt(Date.now()),
    poster: sampleBlob(input.poster),
    video: sampleBlob(""),
  };
}

// Sample films for initial display when the backend has no content
export const SAMPLE_FILMS: Film[] = [
  {
    id: 1,
    title: "Beyond the Horizon",
    genre: "Sci-Fi",
    releaseYear: 2024,
    description:
      "An epic journey to the edge of the known universe. One crew, one mission, no return.",
    poster: "/assets/generated/poster-beyond-horizon.dim_400x560.jpg",
  },
  {
    id: 2,
    title: "Dark City Reckoning",
    genre: "Thriller",
    releaseYear: 2023,
    description:
      "A seasoned detective follows a trail of cryptic clues through rain-soaked streets into a conspiracy that goes to the top.",
    poster: "/assets/generated/poster-dark-city.dim_400x560.jpg",
  },
  {
    id: 3,
    title: "The Firefly Forest",
    genre: "Animation",
    releaseYear: 2024,
    description:
      "A young girl discovers a magical forest where glowing fireflies hold the secret to saving her family.",
    poster: "/assets/generated/poster-firefly-forest.dim_400x560.jpg",
  },
  {
    id: 4,
    title: "Ocean's Fury",
    genre: "Documentary",
    releaseYear: 2023,
    description:
      "Witness the raw power of nature as oceanographers risk everything to document the world's deadliest waves.",
    poster: "/assets/generated/poster-ocean-fury.dim_400x560.jpg",
  },
  {
    id: 5,
    title: "The Last Dance",
    genre: "Romance",
    releaseYear: 2024,
    description:
      "Two strangers meet on a rooftop in Paris and share one unforgettable night that will change both their lives.",
    poster: "/assets/generated/poster-last-dance.dim_400x560.jpg",
  },
  {
    id: 6,
    title: "Temple of the Dark",
    genre: "Horror",
    releaseYear: 2023,
    description:
      "An expedition team uncovers an ancient temple in the Amazon, releasing something that should have stayed buried.",
    poster: "/assets/generated/poster-temple-dark.dim_400x560.jpg",
  },
].map(createSampleFilm);
