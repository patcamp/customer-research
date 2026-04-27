import bcrypt from "bcryptjs";
import {
  SourceType,
  SurveyQuestionType,
  SurveyStatus,
  UploadStatus,
} from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import { embedText, estimateSentiment } from "../src/lib/ai";
import { enqueueClusterJob, processPendingJobs } from "../src/lib/jobs";

type SurveyTemplate = {
  title: string;
  description: string;
  status: SurveyStatus;
  questions: Array<{
    type: SurveyQuestionType;
    label: string;
    required: boolean;
    options?: string[];
  }>;
  responses: Array<{
    answers: Array<string | number | string[]>;
  }>;
};

const surveyTemplates: SurveyTemplate[] = [
  {
    title: "Post-Onboarding Experience Survey",
    description: "Capture onboarding quality, friction points, and product fit signals.",
    status: SurveyStatus.PUBLISHED,
    questions: [
      { type: SurveyQuestionType.NPS, label: "How likely are you to recommend us?", required: true },
      {
        type: SurveyQuestionType.SINGLE_CHOICE,
        label: "Which plan are you on?",
        required: true,
        options: ["Starter", "Growth", "Enterprise"],
      },
      {
        type: SurveyQuestionType.MULTIPLE_CHOICE,
        label: "Which areas felt confusing?",
        required: false,
        options: ["Setup", "Dashboard", "Imports", "Permissions", "Reports"],
      },
      {
        type: SurveyQuestionType.LONG_TEXT,
        label: "What is the biggest frustration so far?",
        required: true,
      },
      {
        type: SurveyQuestionType.LONG_TEXT,
        label: "What is working well?",
        required: false,
      },
    ],
    responses: [
      {
        answers: [
          6,
          "Starter",
          ["Setup", "Imports"],
          "CSV upload mapping was hard and validation errors were unclear.",
          "Once data is loaded, the theme clustering is useful.",
        ],
      },
      {
        answers: [
          9,
          "Growth",
          ["Permissions"],
          "Role setup is confusing for managers and analysts.",
          "Search and evidence views are excellent for weekly reviews.",
        ],
      },
      {
        answers: [
          4,
          "Enterprise",
          ["Reports", "Dashboard"],
          "Reports are slow with large datasets and trend cards often lag.",
          "Support team responded quickly to our tickets.",
        ],
      },
      {
        answers: [
          8,
          "Growth",
          ["Setup"],
          "Onboarding docs helped, but first import still required support.",
          "AI summaries saved us a lot of manual tagging work.",
        ],
      },
      {
        answers: [
          5,
          "Starter",
          ["Imports", "Reports"],
          "Import retries duplicate records and weekly exports fail randomly.",
          "Theme labels are mostly accurate.",
        ],
      },
    ],
  },
  {
    title: "Quarterly Product Feedback",
    description: "Understand sentiment and feature requests across customer segments.",
    status: SurveyStatus.PUBLISHED,
    questions: [
      {
        type: SurveyQuestionType.SINGLE_CHOICE,
        label: "What team are you in?",
        required: true,
        options: ["Product", "CX", "Support", "Research"],
      },
      {
        type: SurveyQuestionType.RATING,
        label: "How satisfied are you with insight quality?",
        required: true,
      },
      {
        type: SurveyQuestionType.LONG_TEXT,
        label: "What feature should we prioritize next?",
        required: true,
      },
      {
        type: SurveyQuestionType.LONG_TEXT,
        label: "Any recurring customer issue we should fix first?",
        required: true,
      },
    ],
    responses: [
      {
        answers: [
          "CX",
          2,
          "Better anomaly detection for sudden sentiment drops.",
          "SSO redirect loops keep appearing in high-value accounts.",
        ],
      },
      {
        answers: [
          "Product",
          4,
          "Need cluster merge and split controls that are actually functional.",
          "Export summaries are too generic without quote-level evidence.",
        ],
      },
      {
        answers: [
          "Support",
          3,
          "Direct Zendesk sync with hourly refresh.",
          "Large CSV uploads timeout during peak hours.",
        ],
      },
      {
        answers: [
          "Research",
          5,
          "Segment-based trend comparison with saved views.",
          "Search misses synonym matches like laggy vs slow.",
        ],
      },
      {
        answers: [
          "CX",
          3,
          "Notion-ready export templates for leadership briefs.",
          "Permission settings are unclear for viewers.",
        ],
      },
    ],
  },
];

const feedbackBacklog = [
  { sourceType: SourceType.REVIEW, segment: "SMB", text: "Dashboard loads are slow every Monday morning." },
  { sourceType: SourceType.TICKET, segment: "Enterprise", text: "Export job fails with timeout after applying region filters." },
  { sourceType: SourceType.TRANSCRIPT, segment: "Mid-Market", text: "Customers want better explanations for confidence scores." },
  { sourceType: SourceType.SURVEY, segment: "SMB", text: "Bulk cluster rename would save us hours each week." },
  { sourceType: SourceType.TICKET, segment: "Enterprise", text: "SSO login redirects repeatedly for some users." },
  { sourceType: SourceType.REVIEW, segment: "SMB", text: "Search is useful but misses obvious related phrases." },
  { sourceType: SourceType.TRANSCRIPT, segment: "Enterprise", text: "Need weekly anomaly alerts when sentiment drops quickly." },
  { sourceType: SourceType.SURVEY, segment: "Mid-Market", text: "Evidence quotes should include clickable source links." },
  { sourceType: SourceType.REVIEW, segment: "SMB", text: "The product is much faster than last month, great improvement." },
  { sourceType: SourceType.TICKET, segment: "Enterprise", text: "CSV parser breaks on multiline comments in uploads." },
  { sourceType: SourceType.SURVEY, segment: "Mid-Market", text: "Theme trends need side-by-side comparison by segment." },
  { sourceType: SourceType.TRANSCRIPT, segment: "Enterprise", text: "API token rotation disrupted ingestion unexpectedly." },
];

async function resetCompanyData(companyId: string) {
  await prisma.clusterEvidence.deleteMany({
    where: {
      cluster: { companyId },
    },
  });
  await prisma.insight.deleteMany({ where: { companyId } });
  await prisma.surveyAnswer.deleteMany({ where: { companyId } });
  await prisma.surveyResponse.deleteMany({ where: { companyId } });
  await prisma.surveyQuestion.deleteMany({
    where: { survey: { companyId } },
  });
  await prisma.survey.deleteMany({ where: { companyId } });
  await prisma.feedbackItem.deleteMany({ where: { companyId } });
  await prisma.cluster.deleteMany({ where: { companyId } });
  await prisma.processingJob.deleteMany({ where: { companyId } });
  await prisma.upload.deleteMany({ where: { companyId } });
  await prisma.exportJob.deleteMany({ where: { companyId } });
}

async function ensureDemoTenant() {
  const company = await prisma.company.upsert({
    where: { slug: "demo-company" },
    update: { name: "Demo Company" },
    create: { slug: "demo-company", name: "Demo Company" },
  });

  const passwordHash = await bcrypt.hash("demo1234", 10);
  await prisma.user.upsert({
    where: { email: "admin@demo.com" },
    update: {
      name: "Demo Admin",
      companyId: company.id,
      passwordHash,
    },
    create: {
      email: "admin@demo.com",
      name: "Demo Admin",
      companyId: company.id,
      passwordHash,
    },
  });

  return company;
}

async function seedSurveys(companyId: string) {
  for (const template of surveyTemplates) {
    const survey = await prisma.survey.create({
      data: {
        companyId,
        title: template.title,
        description: template.description,
        status: template.status,
        publishedAt: template.status === SurveyStatus.PUBLISHED ? new Date() : null,
        questions: {
          create: template.questions.map((question, idx) => ({
            type: question.type,
            label: question.label,
            required: question.required,
            options: question.options ?? [],
            orderIndex: idx,
          })),
        },
      },
      include: { questions: { orderBy: { orderIndex: "asc" } } },
    });

    for (const responseTemplate of template.responses) {
      const response = await prisma.surveyResponse.create({
        data: {
          companyId,
          surveyId: survey.id,
          completed: true,
          startedAt: new Date(),
          submittedAt: new Date(),
        },
      });

      for (let i = 0; i < survey.questions.length; i += 1) {
        const question = survey.questions[i];
        const value = responseTemplate.answers[i];

        let textValue: string | undefined;
        let numericValue: number | undefined;
        let choiceValues: string[] | undefined;

        if (
          question.type === SurveyQuestionType.SHORT_TEXT ||
          question.type === SurveyQuestionType.LONG_TEXT
        ) {
          textValue = String(value);
        } else if (question.type === SurveyQuestionType.SINGLE_CHOICE) {
          choiceValues = [String(value)];
        } else if (question.type === SurveyQuestionType.MULTIPLE_CHOICE) {
          choiceValues = Array.isArray(value) ? value.map(String) : [];
        } else {
          numericValue = Number(value);
        }

        const answer = await prisma.surveyAnswer.create({
          data: {
            companyId,
            surveyId: survey.id,
            responseId: response.id,
            questionId: question.id,
            textValue,
            numericValue,
            choiceValues,
            sentiment: textValue ? estimateSentiment(textValue) : undefined,
            embedding: textValue ? embedText(textValue) : undefined,
          },
        });

        if (textValue && textValue.trim().length > 0) {
          const feedback = await prisma.feedbackItem.create({
            data: {
              companyId,
              sourceType: SourceType.SURVEY,
              externalId: answer.id,
              text: textValue,
              customerSegment: "Survey Respondent",
              occurredAt: new Date(),
              sentiment: estimateSentiment(textValue),
              embedding: embedText(textValue),
            },
          });
          await prisma.surveyAnswer.update({
            where: { id: answer.id },
            data: { feedbackItemId: feedback.id },
          });
        }
      }
    }
  }
}

async function seedFeedbackBacklog(companyId: string) {
  const upload = await prisma.upload.create({
    data: {
      companyId,
      fileName: "dev-feedback-seed.csv",
      sourceType: SourceType.CSV,
      status: UploadStatus.COMPLETED,
      rawContent: "seeded-from-script",
      startedAt: new Date(),
      completedAt: new Date(),
    },
  });

  for (const item of feedbackBacklog) {
    await prisma.feedbackItem.create({
      data: {
        companyId,
        sourceType: item.sourceType,
        sourceUploadId: upload.id,
        text: item.text,
        customerSegment: item.segment,
        occurredAt: new Date(),
        sentiment: estimateSentiment(item.text),
        embedding: embedText(item.text),
      },
    });
  }
}

async function main() {
  const company = await ensureDemoTenant();
  await resetCompanyData(company.id);
  await seedSurveys(company.id);
  await seedFeedbackBacklog(company.id);

  await enqueueClusterJob(company.id);
  await processPendingJobs(10, company.id);

  const [surveyCount, responseCount, feedbackCount, clusterCount] = await Promise.all([
    prisma.survey.count({ where: { companyId: company.id } }),
    prisma.surveyResponse.count({ where: { companyId: company.id } }),
    prisma.feedbackItem.count({ where: { companyId: company.id } }),
    prisma.cluster.count({ where: { companyId: company.id } }),
  ]);

  console.log("Dev data seed complete.");
  console.log(`Company: ${company.name} (${company.slug})`);
  console.log(`Surveys: ${surveyCount}`);
  console.log(`Responses: ${responseCount}`);
  console.log(`Feedback items: ${feedbackCount}`);
  console.log(`Clusters: ${clusterCount}`);
  console.log("Login: admin@demo.com / demo1234");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
