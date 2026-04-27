import { SurveyQuestionType } from "@prisma/client";
import { create } from "zustand";

export type QuestionDraft = {
  id?: string;
  type: SurveyQuestionType;
  label: string;
  required: boolean;
  optionsText: string;
};

type SurveyEditorState = {
  title: string;
  description: string;
  questions: QuestionDraft[];
  status: string | null;
  initializedForKey: string | null;
};

type SurveyEditorActions = {
  initialize: (key: string, input: { title: string; description?: string | null; questions: QuestionDraft[] }) => void;
  setTitle: (title: string) => void;
  setDescription: (description: string) => void;
  setStatus: (status: string | null) => void;
  addQuestion: () => void;
  removeQuestion: (index: number) => void;
  setQuestionType: (index: number, type: SurveyQuestionType) => void;
  setQuestionLabel: (index: number, label: string) => void;
  setQuestionOptions: (index: number, optionsText: string) => void;
  setQuestionRequired: (index: number, required: boolean) => void;
};

const defaultQuestion: QuestionDraft = {
  type: SurveyQuestionType.SHORT_TEXT,
  label: "",
  required: false,
  optionsText: "",
};

export const useSurveyEditorStore = create<SurveyEditorState & SurveyEditorActions>((set) => ({
  title: "",
  description: "",
  questions: [defaultQuestion],
  status: null,
  initializedForKey: null,

  initialize: (key, input) =>
    set((state) => {
      if (state.initializedForKey === key) {
        return state;
      }
      return {
        title: input.title,
        description: input.description ?? "",
        questions: input.questions.length ? input.questions : [defaultQuestion],
        status: null,
        initializedForKey: key,
      };
    }),

  setTitle: (title) => set({ title }),
  setDescription: (description) => set({ description }),
  setStatus: (status) => set({ status }),

  addQuestion: () =>
    set((state) => ({
      questions: [...state.questions, { ...defaultQuestion }],
    })),

  removeQuestion: (index) =>
    set((state) => ({
      questions: state.questions.filter((_, idx) => idx !== index),
    })),

  setQuestionType: (index, type) =>
    set((state) => ({
      questions: state.questions.map((question, idx) => (idx === index ? { ...question, type } : question)),
    })),

  setQuestionLabel: (index, label) =>
    set((state) => ({
      questions: state.questions.map((question, idx) => (idx === index ? { ...question, label } : question)),
    })),

  setQuestionOptions: (index, optionsText) =>
    set((state) => ({
      questions: state.questions.map((question, idx) =>
        idx === index ? { ...question, optionsText } : question,
      ),
    })),

  setQuestionRequired: (index, required) =>
    set((state) => ({
      questions: state.questions.map((question, idx) =>
        idx === index ? { ...question, required } : question,
      ),
    })),
}));
