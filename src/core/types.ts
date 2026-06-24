export type Language = "Chinese" | "English" | "same as source resume";

export type Fact = {
  kind: string;
  content: string;
  source: string;
  inputSource?: string;
  verified: boolean;
  createdAt: string;
};

export type Profile = {
  name?: string;
  defaultLanguage: Language | "zh" | "en";
  targetRoles: string[];
  preferences: string[];
  notes: string[];
};

export type Memory = {
  profile: Profile;
  facts: {
    facts: Fact[];
  };
};

export type Analysis = {
  summary: string;
  strengths: string[];
  issues: string[];
  questions: Array<{
    id: string;
    question: string;
    why: string;
    priority: "high" | "medium" | "low";
  }>;
};

export type Review = {
  score: number;
  highlights: string[];
  risks: string[];
  consistency_checks: string[];
};
