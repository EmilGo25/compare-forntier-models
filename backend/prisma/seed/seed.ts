import { PrismaClient, PromptCategoryEnum } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create admin user
  const admin = await prisma.user.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      role: 'ADMIN',
    },
  });
  console.log('Created admin user:', admin.id);

  // Create mock models
  const modelData = [
    { name: 'llama', provider: 'ollama', supportsVision: false },
    { name: 'gemma4', provider: 'ollama', supportsVision: true },
    { name: 'qwen-coder', provider: 'ollama', supportsVision: false },
  ];

  const models = [];
  for (const m of modelData) {
    const model = await prisma.model.upsert({
      where: { name: m.name },
      update: { supportsVision: m.supportsVision },
      create: m,
    });
    models.push(model);
  }
  console.log(`Created ${models.length} models`);

  // Create sample prompts
  const prompts = [
    {
      content:
        'Write a Python function that implements binary search on a sorted array. Include error handling and type hints.',
      category: PromptCategoryEnum.CODING,
      tags: ['python', 'algorithms'],
    },
    {
      content:
        'What are the main differences between TCP and UDP protocols? When would you choose one over the other?',
      category: PromptCategoryEnum.INFORMATIVE_QUESTIONS,
      tags: ['networking'],
    },
    {
      content:
        'A farmer has 17 sheep. All but 9 die. How many sheep does the farmer have left? Explain your reasoning step by step.',
      category: PromptCategoryEnum.REASONING,
      tags: ['math', 'logic'],
    },
    {
      content:
        'Explain the concept of quantum entanglement in simple terms that a high school student could understand.',
      category: PromptCategoryEnum.INFORMATIVE_QUESTIONS,
      tags: ['science', 'physics'],
    },
    {
      content:
        'Create a React component that implements an infinite scroll list with virtualization. Use TypeScript.',
      category: PromptCategoryEnum.CODING,
      tags: ['javascript', 'typescript', 'web'],
    },
  ];

  const labels = ['Response A', 'Response B'];
  const session = await prisma.session.create({
    data: { userId: admin.id },
  });

  for (const promptData of prompts) {
    const prompt = await prisma.prompt.create({
      data: {
        sessionId: session.id,
        content: promptData.content,
        category: promptData.category,
        tags: promptData.tags,
      },
    });

    // Create model runs and responses for each model
    const runIds: string[] = [];
    for (let i = 0; i < models.length; i++) {
      const model = models[i];
      const latency = 500 + Math.floor(Math.random() * 2500);
      const failed = Math.random() < 0.1;

      const run = await prisma.modelRun.create({
        data: {
          promptId: prompt.id,
          modelId: model.id,
          status: failed ? 'FAILED' : 'COMPLETED',
          startedAt: new Date(),
          completedAt: new Date(),
          latencyMs: failed ? null : latency,
          tokenUsage: failed
            ? undefined
            : { promptTokens: 50, completionTokens: 200, totalTokens: 250 },
          error: failed ? 'Simulated seed failure' : null,
        },
      });

      if (!failed) {
        await prisma.response.create({
          data: {
            modelRunId: run.id,
            content: `This is a sample response from ${model.name} for the prompt about "${promptData.content.slice(0, 40)}..." — in a real scenario, this would be the actual model output with detailed, varied content.`,
          },
        });
        runIds.push(run.id);
      }
    }

    // Create blind presentation with exactly 2 responses
    if (runIds.length >= 2) {
      const shuffled = [...runIds].sort(() => Math.random() - 0.5);
      const selected = shuffled.slice(0, 2);
      const mapping: Record<string, string> = {};
      selected.forEach((id, i) => {
        mapping[labels[i]] = id;
      });

      const presentation = await prisma.blindPresentation.create({
        data: {
          promptId: prompt.id,
          mapping,
        },
      });

      // Create evaluation for some prompts
      if (Math.random() > 0.3) {
        const bestLabel = labels[Math.floor(Math.random() * 2)];
        await prisma.evaluation.create({
          data: {
            blindPresentationId: presentation.id,
            bestResponseLabel: bestLabel,
            scores: {
              create: selected.map((_, i) => ({
                responseLabel: labels[i],
                score: Math.floor(Math.random() * 5) + 5, // 5-9 range
              })),
            },
          },
        });
      }
    }
  }

  console.log(`Created ${prompts.length} sample prompts with responses`);
  console.log('Seeding complete!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
