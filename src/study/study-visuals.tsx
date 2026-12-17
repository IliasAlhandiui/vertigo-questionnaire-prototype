import type { Branch, Answers, Language, Stage } from "./fixtures";
import { getQuestions } from "./model";
import { copy } from "./copy";

type IconName = "left" | "right" | "edit" | "help";

const iconPaths: Record<IconName, React.ReactNode> = {
  left: <path d="m11 6-6 6 6 6m-6-6h14" />,
  right: <path d="m13 6 6 6-6 6m6-6H5" />,
  edit: <path d="m14 6 4 4M5 19l4-.8L20 7l-4-4L5 14z" />,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.3 9a2.8 2.8 0 0 1 5.4 1c0 1.7-2.7 2.1-2.7 3.4m0 3.1h.01" /></>,
};

export function StudyIcon({ name }: { name: IconName }) {
  return (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="study-icon">
      {iconPaths[name]}
    </svg>
  );
}

export function CatalogueProgress({ answers, branch, current, lang, run }: {
  answers: Answers;
  branch?: Branch;
  current?: Stage;
  lang: Language;
  run: number;
}) {
  const t = copy[lang];
  return (
    <div className="catalogue-progress">
      <p className="progress-caption">{t.run} {run} / 2</p>
      <div className="progress-catalogues">
        {(["a", "b"] as const).map((stage) => {
          const questions = getQuestions(stage, branch);
          const answered = questions.filter(({ id }) => answers[id]).length;
          const label = `${t.catalogue} ${stage.toUpperCase()}`;
          return (
            <div className="catalogue-track" key={stage} aria-current={current === stage ? "step" : undefined}>
              <div className="progress-meta">
                <span>{label}</span>
                <span>{questions.length ? `${answered}/${questions.length}` : "—"}</span>
              </div>
              {questions.length ? (
                <div className="progress-segments" role="progressbar" aria-label={`${label} · ${t.answered}`}
                  aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={answered}>
                  {questions.map(({ id }) => <span key={id} className={answers[id] ? "is-answered" : ""} />)}
                </div>
              ) : <div className="progress-segments" aria-hidden="true"><span /></div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
