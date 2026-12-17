import { catalogueA, catalogueB, profiles, terms } from "./fixtures.ts";
import type { Answers, Branch, Question, Stage, Variant } from "./fixtures.ts";

export type RunSetup = { variant: Variant; profileIndex: 0 | 1 };
export type HelpSetup = { termIndex: 0 | 1; affordance: "word" | "signposted" };
export const fixtureVersion = "synthetic-1";

export function assignment(cell: number, helpCell: number) {
  const firstProfile = cell % 2 === 0 ? 0 : 1;
  const firstVariant = cell < 2 ? "single" : "grouped";
  const firstTerm = helpCell % 2 === 0 ? 0 : 1;
  const firstHelp = helpCell < 2 ? "word" : "signposted";
  return {
    runs: [
      { profileIndex: firstProfile, variant: firstVariant },
      { profileIndex: firstProfile === 0 ? 1 : 0, variant: firstVariant === "single" ? "grouped" : "single" },
    ] satisfies [RunSetup, RunSetup],
    help: [
      { termIndex: firstTerm, affordance: firstHelp },
      { termIndex: firstTerm === 0 ? 1 : 0, affordance: firstHelp === "word" ? "signposted" : "word" },
    ] satisfies [HelpSetup, HelpSetup],
  };
}

export function getBranch(answers: Answers): Branch | undefined {
  if (answers["a-trigger"] === "movement") return "1";
  if (answers["a-trigger"] === "rest") return "2";
}

export function getQuestions(stage: Stage, branch: Branch | undefined): readonly Question[] {
  if (stage === "a") return catalogueA;
  return branch ? catalogueB[branch] : [];
}

export function pagesFor(questions: readonly Question[], variant: Variant) {
  const pageSize = variant === "single" ? 1 : 2;
  const pages = [];
  for (let index = 0; index < questions.length; index += pageSize) {
    pages.push(questions.slice(index, index + pageSize));
  }
  return pages;
}

export function moveToBranch(answers: Answers, previous: Branch | undefined, next: Branch): Answers {
  if (!previous || previous === next) return answers;
  const updated = { ...answers };
  for (const question of catalogueB[previous]) delete updated[question.id];
  return updated;
}

export function scoreRun(answers: Answers, branch: Branch, profileIndex: RunSetup["profileIndex"]) {
  const profile = profiles[profileIndex];
  const key: Answers = { ...profile.expected, "a-company": profile.correctedCompany };
  function score(questions: readonly Question[]) {
    return {
      correct: questions.filter(({ id }) => answers[id] === key[id]).length,
      missing: questions.filter(({ id }) => !answers[id]).length,
      total: questions.length,
    };
  }
  return {
    a: score(catalogueA),
    b: branch === profile.branch ? score(catalogueB[branch]) : null,
    correctionApplied: answers["a-company"] === profile.correctedCompany,
    branch,
    expectedBranch: profile.branch,
  };
}

export function scoreTerm(termIndex: HelpSetup["termIndex"], selected: string) {
  return terms[termIndex].correct === selected;
}
