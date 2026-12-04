/**
 * src/utils/moderation.ts
 *
 * Client-side user-generated content (UGC) moderation utility for Real Leveling.
 * Filters profanity, hate speech, abusive terms, and harassment before submission.
 *
 * Designed with strict word boundaries and fitness domain awareness to eliminate
 * false positives for common gym/workout terminology (e.g., "bench press",
 * "squats ass to grass", "trained to failure", "pump", "sweat", "PR").
 */

export interface ModerationResult {
  isValid: boolean;
  error?: string;
  flaggedWord?: string;
}

const COMMUNITY_GUIDELINE_ERROR =
  'Content contains language that violates community standards. Please keep discussions respectful and supportive.';

/**
 * Whitelisted phrases specific to fitness, strength training, and encouragement
 * that might otherwise trigger partial profanity heuristics.
 */
const ALLOWED_FITNESS_PHRASES = [
  'ass to grass',
  'ass-to-grass',
  'a2g',
  'badass',
  'kickass',
  'kick ass',
  'kick-ass',
  'killed it',
  'killer workout',
  'killing it',
  'kill it',
  'power snatch',
  'snatch grip',
  'hang snatch',
  'olympic snatch',
  'snatch',
];

/**
 * Regex patterns for prohibited terms, slurs, threats, and harassment.
 * All entries use strict word boundaries (\b) to avoid false substring matching.
 */
const PROHIBITED_PATTERNS: RegExp[] = [
  // Severe threats & harassment
  /\bkys\b/i,
  /\bkill\s+your\s*self\b/i,
  /\bgo\s+die\b/i,
  /\brape\b/i,
  /\braping\b/i,
  /\brapist\b/i,

  // Hate speech & severe slurs (racial, ethnic, LGBTQ+, ableist)
  /\bnigg(er|a|ah|az|ers|as)\b/i,
  /\bfag(got|gots)?\b/i,
  /\bdyke(s)?\b/i,
  /\btranny\b/i,
  /\bkike(s)?\b/i,
  /\bchink(s)?\b/i,
  /\bspic(s)?\b/i,
  /\bwetback(s)?\b/i,
  /\bretard(ed|s)?\b/i,

  // Severe profanity & abuse
  /\bfuck(ing|er|ed|s)?\b/i,
  /\bmotherfuck(er|ing|ers)?\b/i,
  /\bshit(ty|s)?\b/i,
  /\bbullshit\b/i,
  /\bdipshit\b/i,
  /\bbitch(es|ing)?\b/i,
  /\bcunt(s)?\b/i,
  /\bwhore(s)?\b/i,
  /\bslut(s|ty)?\b/i,
  /\bpussy\b/i,
  /\bdickhead(s)?\b/i,
  /\basshole(s)?\b/i,
  /\bdumbass(es)?\b/i,
  /\bjackass(es)?\b/i,
  /\bcocksuck(er|ing)?\b/i,
];

/**
 * Normalizes text to detect common evasion tactics like leetspeak,
 * symbol substitution, and punctuation separation (e.g., "f.u.c.k", "b!tch", "sh!t").
 */
function normalizeForModeration(input: string): string {
  let normalized = input.toLowerCase();

  // Leetspeak character mapping
  normalized = normalized
    .replace(/[@4]/g, 'a')
    .replace(/[3]/g, 'e')
    .replace(/[1!|]/g, 'i')
    .replace(/[0]/g, 'o')
    .replace(/[$5]/g, 's')
    .replace(/[7+]/g, 't');

  // Collapse 3+ identical consecutive characters down to 1 (e.g., "fuuuuck" -> "fuck")
  normalized = normalized.replace(/(.)\1{2,}/g, '$1');

  // Remove common separators between letters within single words (e.g., "f.u.c.k" or "f_u_c_k")
  // Matches letters separated by single dots, underscores, hyphens, or asterisks
  normalized = normalized.replace(/([a-z])[._\-*](?=[a-z])/g, '$1');

  return normalized;
}

/**
 * Validates text against community moderation rules.
 *
 * @param content The user-submitted text string
 * @returns ModerationResult with isValid flag and friendly error message
 */
export function validateUserContent(content: string | null | undefined): ModerationResult {
  if (!content) {
    return { isValid: true };
  }

  const trimmed = content.trim();
  if (!trimmed) {
    return { isValid: true };
  }

  // 1. Check if the content is an allowed fitness expression
  const lowerContent = trimmed.toLowerCase();
  for (const phrase of ALLOWED_FITNESS_PHRASES) {
    if (lowerContent.includes(phrase)) {
      // Temporarily redact the whitelisted phrase to allow checking the rest of the text
      const sanitizedRemainder = lowerContent.split(phrase).join(' ');
      // If the remainder has no other text, it's immediately valid
      if (!sanitizedRemainder.trim()) {
        return { isValid: true };
      }
    }
  }

  // 2. Direct pattern check on original input
  for (const pattern of PROHIBITED_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        isValid: false,
        error: COMMUNITY_GUIDELINE_ERROR,
      };
    }
  }

  // 3. Normalized pattern check for obfuscated / leetspeak content
  const normalized = normalizeForModeration(trimmed);

  // If after normalization it contains whitelisted phrases, check carefully
  let checkText = normalized;
  for (const phrase of ALLOWED_FITNESS_PHRASES) {
    if (checkText.includes(phrase)) {
      checkText = checkText.split(phrase).join(' ');
    }
  }

  for (const pattern of PROHIBITED_PATTERNS) {
    if (pattern.test(checkText)) {
      return {
        isValid: false,
        error: COMMUNITY_GUIDELINE_ERROR,
      };
    }
  }

  return { isValid: true };
}
