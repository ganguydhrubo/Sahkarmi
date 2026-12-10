/** Security wording: skills that need the owner's review before coworkers trust them. */
export const securityEn = {
  skillsReviewBadge: "Review needed",
  skillsReviewWhy:
    "Coworkers treat this skill as untrusted until you read it: it asks to do something risky.",
  skillsReviewFlagged: "Flagged:",
  skillsMarkReviewed: "I have read it, trust it",
};

export type SecurityDictionary = Record<keyof typeof securityEn, string>;
