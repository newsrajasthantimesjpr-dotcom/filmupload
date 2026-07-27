import {
  type UseQueryResult,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { Film, FilmId } from "../backend";
import { ExternalBlob } from "../backend";
import { useActor } from "./useActor";

const ACTOR_UNAVAILABLE =
  "Could not connect to the backend. Please reload the page and try again.";

// The actor query is a dependency of every backend call, so its failure must be
// reported through the dependent query instead of leaving it stuck loading.
function withActorError<T>(
  query: UseQueryResult<T, Error>,
  actorError: Error | null,
) {
  if (!actorError) return query;
  return {
    ...query,
    isLoading: false,
    isPending: false,
    isError: true,
    error: actorError,
  };
}

export function useGetAllFilms() {
  const { actor, isFetching, error: actorError } = useActor();
  const query = useQuery<Film[]>({
    queryKey: ["films"],
    queryFn: async () => {
      if (!actor) throw new Error(ACTOR_UNAVAILABLE);
      return actor.getAllFilms();
    },
    enabled: !!actor && !isFetching,
  });
  return withActorError(query, actorError);
}

export function useGetFilm(id: FilmId | null) {
  const { actor, isFetching, error: actorError } = useActor();
  const query = useQuery<Film>({
    queryKey: ["film", id?.toString()],
    queryFn: async () => {
      if (!actor) throw new Error(ACTOR_UNAVAILABLE);
      if (id === null) throw new Error("No film id provided");
      return actor.getFilm(id);
    },
    enabled: !!actor && !isFetching && id !== null,
  });
  return withActorError(query, actorError);
}

export function useIsCallerAdmin() {
  const { actor, isFetching, error: actorError } = useActor();
  const query = useQuery<boolean>({
    queryKey: ["isAdmin"],
    queryFn: async () => {
      if (!actor) throw new Error(ACTOR_UNAVAILABLE);
      return actor.isCallerAdmin();
    },
    enabled: !!actor && !isFetching,
  });
  return withActorError(query, actorError);
}

export function useDeleteFilm() {
  const { actor, error: actorError } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: FilmId) => {
      if (!actor) throw actorError ?? new Error(ACTOR_UNAVAILABLE);
      await actor.deleteFilm(id);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["films"] });
    },
  });
}

export interface UploadFilmParams {
  title: string;
  description: string;
  genre: string;
  releaseYear: bigint;
  posterFile: File;
  videoFile: File;
  onPosterProgress?: (pct: number) => void;
  onVideoProgress?: (pct: number) => void;
}

export function useUploadFilm() {
  const { actor, error: actorError } = useActor();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: UploadFilmParams): Promise<FilmId> => {
      if (!actor) throw actorError ?? new Error(ACTOR_UNAVAILABLE);

      const [posterBytes, videoBytes] = await Promise.all([
        params.posterFile.arrayBuffer().then((b) => new Uint8Array(b)),
        params.videoFile.arrayBuffer().then((b) => new Uint8Array(b)),
      ]);

      const posterBlob = ExternalBlob.fromBytes(posterBytes).withUploadProgress(
        params.onPosterProgress ?? (() => {}),
      );
      const videoBlob = ExternalBlob.fromBytes(videoBytes).withUploadProgress(
        params.onVideoProgress ?? (() => {}),
      );

      const id = await actor.uploadFilm(
        params.title,
        params.description,
        params.genre,
        params.releaseYear,
        posterBlob,
        videoBlob,
      );

      return id;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["films"] });
    },
  });
}
