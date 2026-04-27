import { create } from "zustand";

type AiChatState = {
  selectedSessionId: string | null;
  input: string;
  expandedEvidence: Record<string, boolean>;
};

type AiChatActions = {
  setSelectedSessionId: (sessionId: string | null) => void;
  setInput: (value: string) => void;
  clearInput: () => void;
  toggleEvidence: (messageId: string) => void;
  resetChatUi: () => void;
};

const initialState: AiChatState = {
  selectedSessionId: null,
  input: "",
  expandedEvidence: {},
};

export const useAiChatStore = create<AiChatState & AiChatActions>((set) => ({
  ...initialState,
  setSelectedSessionId: (sessionId) => set({ selectedSessionId: sessionId }),
  setInput: (value) => set({ input: value }),
  clearInput: () => set({ input: "" }),
  toggleEvidence: (messageId) =>
    set((state) => ({
      expandedEvidence: {
        ...state.expandedEvidence,
        [messageId]: !state.expandedEvidence[messageId],
      },
    })),
  resetChatUi: () => set(initialState),
}));
