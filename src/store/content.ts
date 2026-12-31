/**
 * Questions, answers and images come from the server on every request (no
 * copy is kept on the device), so a fix to a question bank reaches every
 * student as soon as it is deployed. The app needs a connection to practise.
 * Only the list of chapters is kept, to show at once on the next visit while
 * the current one loads.
 */
import { create } from "zustand";
import type { Catalog, CheckResponse, QuestionsResponse } from "../content/api";
import type { AnyResponse, ClientQuestion, SubjectId } from "../content/schema";
import { ROUND_SIZE } from "../engine/scoring";
import { api } from "./auth";

/** Change the number when the shape of `Catalog` changes. */
const CATALOG_KEY = "prepquest-catalog-1";

function keptCatalog(): Catalog | null {
  try {
    const kept = JSON.parse(localStorage.getItem(CATALOG_KEY) ?? "null") as Catalog | null;
    return Array.isArray(kept?.chapters) && Array.isArray(kept.types) ? kept : null;
  } catch {
    return null;
  }
}

function keepCatalog(catalog: Catalog) {
  try {
    localStorage.setItem(CATALOG_KEY, JSON.stringify(catalog));
  } catch {
    // Storage full or unavailable: the next visit waits for the server instead.
  }
}

interface ContentState {
  /** The chapters; until the server has answered, the ones kept from the last visit, if any. */
  catalog: Catalog | null;
  /** About the server's answer. `failed`: the catalog could not be loaded (usually offline). */
  status: "loading" | "ready" | "failed";
  load: () => Promise<void>;
}

export const useContent = create<ContentState>()((set, get) => ({
  catalog: keptCatalog(),
  status: "loading",
  load: async () => {
    // A reload once the chapters have loaded (e.g. when the connection comes back) keeps them as they are meanwhile.
    if (get().status !== "ready") set({ status: "loading" });
    try {
      const catalog = await api<Catalog>("/api/catalog");
      set({ catalog, status: "ready" });
      keepCatalog(catalog);
    } catch {
      if (get().status !== "ready") set({ status: "failed" });
    }
  },
}));

/** Where a new round's questions come from. */
export type RoundSource =
  | { chapter: string }
  | { subjects: SubjectId[]; grades: number[] }
  /** These exact questions (retry, challenge); `fallback` if any were removed since. */
  | { ids: string[]; fallback?: RoundSource };

/** Questions by ID, in order. `reveal`: IDs already answered in round `roundId`, sent with their answer keys. */
export function fetchQuestions(ids: string[], reveal: string[] = [], roundId?: string): Promise<QuestionsResponse> {
  const q = new URLSearchParams({ ids: ids.join(",") });
  if (reveal.length) q.set("reveal", reveal.join(","));
  if (roundId) q.set("round", roundId);
  return api<QuestionsResponse>(`/api/questions?${q}`);
}

/** A new round's questions, drawn at random on the server. */
export async function fetchRound(source: RoundSource, count = ROUND_SIZE): Promise<ClientQuestion[]> {
  if ("ids" in source) {
    const { questions, missing } = await fetchQuestions(source.ids);
    return missing.length && source.fallback ? fetchRound(source.fallback, source.ids.length) : questions;
  }
  const q = new URLSearchParams({ count: String(count) });
  if ("chapter" in source) q.set("chapter", source.chapter);
  if ("subjects" in source) {
    if (source.subjects.length) q.set("subjects", source.subjects.join(","));
    if (source.grades.length) q.set("grades", source.grades.join(","));
  }
  return (await api<QuestionsResponse>(`/api/questions?${q}`)).questions;
}

/** Grades an answer on the server; `undefined` is a skip. Returns the answer key either way. */
export function checkAnswer(roundId: string, questionId: string, response: AnyResponse | undefined): Promise<CheckResponse> {
  return api<CheckResponse>("/api/answers/check", { roundId, questionId, response: response ?? null });
}
