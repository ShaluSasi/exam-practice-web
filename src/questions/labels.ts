import type { QuestionType } from "../content/schema";

/** Kept apart from the question components, so the home page can name the types without loading them. */
export const TYPE_LABEL: Record<QuestionType, string> = {
  mcq: "Multiple choice",
  multi: "Multiple select",
  numeric: "Numerical",
  assertion_reason: "Assertion & Reason",
  match: "Match the following",
  order: "Arrange in order",
  hotspot: "Tap the diagram",
};
