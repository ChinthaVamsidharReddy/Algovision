"use client";

import { useId, useMemo, useState } from "react";
import { buildChapterQuiz, passed, type QuizStory } from "@/lib/story-quiz";

/** The finish line of a chapter: a few "which algorithm is this story?" questions. Passing is reported to the parent. */
export function ChapterQuiz({
  topic,
  chapter,
  others,
  onPass,
}: {
  topic: string;
  chapter: readonly QuizStory[];
  others: readonly QuizStory[];
  onPass: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [round, setRound] = useState(1);
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const id = useId();
  const questions = useMemo(
    () => (open ? buildChapterQuiz(chapter, others, round) : []),
    [open, chapter, others, round],
  );
  const q = questions[at];
  const done = open && at >= questions.length;
  const won = done && passed(score, questions.length);

  const reset = (nextRound: number) => {
    setRound(nextRound);
    setAt(0);
    setPicked(null);
    setChecked(false);
    setScore(0);
  };
  const check = () => {
    if (picked === null || !q) return;
    setChecked(true);
    if (picked === q.answer) setScore((s) => s + 1);
  };
  const next = () => {
    const last = at + 1 >= questions.length;
    const finalScore = score;
    setAt((i) => i + 1);
    setPicked(null);
    setChecked(false);
    if (last && passed(finalScore, questions.length)) onPass();
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-testid="chapter-quiz-start"
        className="mt-3 min-h-11 rounded-md border border-accent px-4 font-semibold text-accent hover:bg-surface-2"
      >
        Take the chapter quiz
      </button>
    );
  }
  return (
    <div
      className="mt-3 space-y-3 rounded-lg border border-border bg-bg p-4"
      data-testid="chapter-quiz"
      aria-label={`Quiz: ${topic}`}
    >
      {!done && q && (
        <>
          <p className="text-sm text-muted" aria-live="polite">
            Question {at + 1} of {questions.length}
          </p>
          <p className="font-medium">{q.prompt}</p>
          <div
            role="radiogroup"
            aria-label={q.prompt}
            className="grid gap-2 sm:grid-cols-2"
          >
            {q.options.map((opt, i) => (
              <label
                key={`${q.id}-${i}`}
                className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 hover:bg-surface-2 ${checked ? (i === q.answer ? "border-success" : i === picked ? "border-danger" : "border-border") : "border-border"}`}
              >
                <input
                  type="radio"
                  name={`${id}-${q.id}`}
                  checked={picked === i}
                  disabled={checked}
                  onChange={() => setPicked(i)}
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>
          {!checked ? (
            <button
              type="button"
              onClick={check}
              disabled={picked === null}
              className="min-h-11 rounded-lg bg-accent px-5 font-semibold text-white disabled:opacity-50"
            >
              Check answer
            </button>
          ) : (
            <div role="status" className="space-y-2">
              <p
                className={
                  picked === q.answer
                    ? "font-semibold text-success"
                    : "font-semibold text-danger"
                }
              >
                {picked === q.answer
                  ? "Correct."
                  : `Not quite. The answer is ${q.options[q.answer]}.`}
              </p>
              <p className="text-sm text-muted">{q.explanation}</p>
              <button
                type="button"
                onClick={next}
                data-testid="chapter-quiz-next"
                className="min-h-11 rounded-lg bg-accent px-5 font-semibold text-white"
              >
                {at + 1 === questions.length ? "See my score" : "Next question"}
              </button>
            </div>
          )}
        </>
      )}
      {done && (
        <div
          role="status"
          className="space-y-2"
          data-testid="chapter-quiz-result"
        >
          <p className="text-lg font-bold">
            You got {score} of {questions.length}.
          </p>
          <p className="text-muted">
            {won
              ? "Chapter passed! ★"
              : "Almost there. Watch the stories you missed and try new questions."}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => reset(round + 1)}
              className="min-h-11 rounded-lg bg-accent px-5 font-semibold text-white"
            >
              New questions
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                reset(round + 1);
              }}
              className="min-h-11 rounded-lg border border-border px-4 font-medium hover:bg-surface-2"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
