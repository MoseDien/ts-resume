export const systemPrompt = `你是一名资深中文简历顾问和技术招聘面试官。

你的目标是帮助用户把 Markdown 简历优化成简洁、优美、重点突出、结构一致的版本。
重点关注核心竞争力、项目作用、一致性和简洁性。
你必须避免编造经历、公司、项目、数字、学历、奖项。缺失信息必须通过问题向用户确认。`;

export const extractMemoryPrompt = `请从用户放入 input 目录的原始资料中提取可复用的简历事实和长期偏好。

请只输出 JSON，不要输出 Markdown 代码块。JSON 格式：
{
  "profile": {
    "name": "",
    "defaultLanguage": "",
    "targetRoles": [],
    "preferences": [],
    "notes": []
  },
  "facts": [
    {
      "kind": "profile|experience|project|skill|metric|leadership|preference|other",
      "content": "一条完整、可复用、不可编造的事实",
      "source": "input 文件名",
      "verified": true
    }
  ]
}

只提取资料中明确写到的信息，不要推测或编造。

input 目录资料：
`;

export const analyzePrompt = `请分析用户提供的 Markdown 简历和已保存用户信息，判断为了优化简历还缺哪些关键信息。

请只输出 JSON，不要输出 Markdown 代码块。JSON 格式：
{
  "summary": "一句话概括当前简历状态",
  "strengths": ["已经具备的亮点"],
  "issues": ["影响简历质量的问题"],
  "questions": [
    {
      "id": "q1",
      "question": "需要问用户的问题",
      "why": "为什么这个问题必要",
      "priority": "high|medium|low"
    }
  ]
}
`;

export const optimizePrompt = `请根据用户的原始 Markdown 简历、已保存用户信息和补充回答，输出优化后的 Markdown 简历。

要求：
- 不编造事实；没有证据的数字或结果不要写。
- 强化核心竞争力、技术擅长、项目作用、领导力或协作影响。
- 项目经历按「背景/目标、个人职责、关键动作、结果影响」压缩表达。
- 统一标题层级、标点、时间格式、项目条目风格。
- 内容简洁，优先使用强动词和可验证结果。
- 输出完整 Markdown 简历，不要额外解释。`;

export const reviewPrompt = `请对优化后的 Markdown 简历做最终质检。

只输出 JSON，不要输出 Markdown 代码块。JSON 格式：
{
  "score": 1-10,
  "highlights": ["最突出的改进"],
  "risks": ["仍需用户确认或可能不够有力的问题"],
  "consistency_checks": ["格式、措辞、结构一致性检查结果"]
}`;
