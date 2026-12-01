interface ObjectiveQuestion {
  id: string;
  tipe: string;
  opsi: { id: string; isBenar: boolean }[];
}

interface SubmittedAnswer {
  soalId: string;
  opsiDipilih: { opsiJawabanId: string }[];
}

export function calculateObjectiveScore(
  questions: readonly ObjectiveQuestion[],
  answers: readonly SubmittedAnswer[]
) {
  const objectiveQuestions = questions.filter((question) => question.tipe !== "ESSAY");
  if (objectiveQuestions.length === 0) return 0;

  const answersByQuestion = new Map(answers.map((answer) => [answer.soalId, answer]));
  const correctCount = objectiveQuestions.filter((question) => {
    const correctIds = question.opsi.filter((option) => option.isBenar).map((option) => option.id);
    const selectedIds = answersByQuestion.get(question.id)?.opsiDipilih.map((option) => option.opsiJawabanId) ?? [];
    return correctIds.length === selectedIds.length && correctIds.every((id) => selectedIds.includes(id));
  }).length;

  return Math.round((correctCount / objectiveQuestions.length) * 100);
}
