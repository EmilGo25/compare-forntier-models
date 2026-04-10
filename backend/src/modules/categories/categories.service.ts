import { Injectable } from '@nestjs/common';
import { PromptCategoryEnum } from '@prisma/client';

interface CategorizeResult {
  category: PromptCategoryEnum;
  tags: string[];
}

const CODE_PATTERNS = [
  /```/,
  /\bfunction\s+\w+/,
  /\bclass\s+\w+/,
  /\bimport\s+/,
  /\bconst\s+\w+\s*=/,
  /\bdef\s+\w+/,
  /\breturn\s+/,
  /[{};]\s*$/m,
  /\b(javascript|typescript|python|java|rust|go|sql|html|css|react|node)\b/i,
];

const QUESTION_PATTERNS = [
  /\b(what|how|why|explain|describe|tell me about|can you)\b/i,
  /\b(definition|meaning|difference between)\b/i,
  /\?$/m,
];

const REASONING_PATTERNS = [
  /\b(solve|calculate|prove|logic|puzzle|riddle|math|equation)\b/i,
  /\b(step by step|reasoning|deduc|induc|analyz)\b/i,
  /\b(if.*then|therefore|consequently)\b/i,
  /\d+\s*[+\-*/]\s*\d+/,
];

const IMAGE_PATTERNS = [
  /\b(image|photo|picture|screenshot|diagram|visual|look at|see the)\b/i,
  /\b(describe this image|what do you see|analyze this)\b/i,
];

const LANGUAGE_TAGS: [RegExp, string][] = [
  [/\b(python|django|flask|pandas)\b/i, 'python'],
  [/\b(javascript|js|node|react|vue|angular|next)\b/i, 'javascript'],
  [/\b(typescript|ts)\b/i, 'typescript'],
  [/\b(java|spring|kotlin)\b/i, 'java'],
  [/\b(rust|cargo)\b/i, 'rust'],
  [/\b(go|golang)\b/i, 'go'],
  [/\b(sql|database|postgres|mysql)\b/i, 'database'],
  [/\b(html|css|tailwind|scss)\b/i, 'web'],
  [/\b(api|rest|graphql|grpc)\b/i, 'api'],
  [/\b(docker|kubernetes|devops|ci\/cd)\b/i, 'devops'],
  [/\b(machine learning|ml|ai|neural|model)\b/i, 'ml'],
  [/\b(math|calculus|algebra|statistics)\b/i, 'math'],
  [/\b(science|physics|chemistry|biology)\b/i, 'science'],
  [/\b(history|geography|politics)\b/i, 'humanities'],
];

@Injectable()
export class CategoriesService {
  categorize(content: string): CategorizeResult {
    const tags: string[] = [];

    // Extract tags
    for (const [pattern, tag] of LANGUAGE_TAGS) {
      if (pattern.test(content)) {
        tags.push(tag);
      }
    }

    // Score each category
    const codeScore = CODE_PATTERNS.filter((p) => p.test(content)).length;
    const questionScore = QUESTION_PATTERNS.filter((p) => p.test(content)).length;
    const reasoningScore = REASONING_PATTERNS.filter((p) => p.test(content)).length;
    const imageScore = IMAGE_PATTERNS.filter((p) => p.test(content)).length;

    let category: PromptCategoryEnum = PromptCategoryEnum.OTHER;

    if (imageScore >= 1) {
      category = PromptCategoryEnum.IMAGE_ANALYSIS;
    } else if (codeScore >= 2) {
      category = PromptCategoryEnum.CODING;
    } else if (reasoningScore >= 2) {
      category = PromptCategoryEnum.REASONING;
    } else if (questionScore >= 1) {
      category = PromptCategoryEnum.INFORMATIVE_QUESTIONS;
    } else if (codeScore >= 1) {
      category = PromptCategoryEnum.CODING;
    }

    return { category, tags };
  }
}
