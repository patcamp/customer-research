import { hasSufficientEvidence, ResearchCitation } from "@/lib/research";

type GenerateGroundedAnswerInput = {
  question: string;
  systemPrompt: string;
  groundedContext: string;
  citations: ResearchCitation[];
};

type GenerateGroundedAnswerOutput = {
  answer: string;
  model: string;
  insufficientEvidence: boolean;
};

function fallbackAnswer(input: GenerateGroundedAnswerInput): GenerateGroundedAnswerOutput {
  const top = input.citations.slice(0, 3);
  const insufficient = !hasSufficientEvidence(input.citations);

  if (insufficient) {
    return {
      answer:
        "I could not find enough strong evidence in your company data to answer confidently. Try narrowing the timeframe, segment, or theme.",
      model: "fallback-extractive",
      insufficientEvidence: true,
    };
  }

  const summary = top
    .map((citation, idx) => `${idx + 1}. ${citation.label}: ${citation.quote}`)
    .join("\n");

  return {
    answer: `Based on the retrieved company evidence, here are the strongest signals:\n${summary}`,
    model: "fallback-extractive",
    insufficientEvidence: false,
  };
}

export async function generateGroundedAnswer(
  input: GenerateGroundedAnswerInput,
): Promise<GenerateGroundedAnswerOutput> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return fallbackAnswer(input);
  }

  const model = process.env.OPENAI_CHAT_MODEL ?? "gpt-4.1-mini";

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        messages: [
          {
            role: "system",
            content: `${input.systemPrompt}\n\nRules:\n- Use only the provided context.\n- If evidence is weak, explicitly say so.\n- Keep answer concise.\n- Do not use external knowledge.`,
          },
          {
            role: "user",
            content: `Question: ${input.question}\n\nContext:\n${input.groundedContext}`,
          },
        ],
      }),
    });

    if (!response.ok) {
      return fallbackAnswer(input);
    }

    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    const content = json.choices?.[0]?.message?.content?.trim();
    if (!content) {
      return fallbackAnswer(input);
    }

    return {
      answer: content,
      model,
      insufficientEvidence: !hasSufficientEvidence(input.citations),
    };
  } catch {
    return fallbackAnswer(input);
  }
}
