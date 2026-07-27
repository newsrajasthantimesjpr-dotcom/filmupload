export const GENRES = [
  "Action",
  "Drama",
  "Comedy",
  "Horror",
  "Sci-Fi",
  "Romance",
  "Documentary",
  "Thriller",
  "Animation",
  "Other",
] as const;

export const ALL_GENRES = "All";

export const GENRE_FILTERS = [ALL_GENRES, ...GENRES];

const GENRE_COLORS: Record<string, string> = {
  Action: "text-orange-300 bg-orange-300/10 border-orange-300/20",
  Drama: "text-blue-300 bg-blue-300/10 border-blue-300/20",
  Comedy: "text-yellow-300 bg-yellow-300/10 border-yellow-300/20",
  Horror: "text-red-400 bg-red-400/10 border-red-400/20",
  "Sci-Fi": "text-cyan-300 bg-cyan-300/10 border-cyan-300/20",
  Romance: "text-pink-300 bg-pink-300/10 border-pink-300/20",
  Documentary: "text-green-300 bg-green-300/10 border-green-300/20",
  Thriller: "text-purple-300 bg-purple-300/10 border-purple-300/20",
  Animation: "text-teal-300 bg-teal-300/10 border-teal-300/20",
  Other: "text-gray-300 bg-gray-300/10 border-gray-300/20",
};

export function getGenreClass(genre: string): string {
  return GENRE_COLORS[genre] ?? GENRE_COLORS.Other;
}
