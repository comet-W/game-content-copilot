// 核心类型定义

export type Platform = "xiaohongshu" | "weibo" | "bilibili" | "douyin" | "shipinhao";
export type GameCategory = "moba" | "erciyuan" | "indie" | "fps" | "rpg";

// 内容场景类型（输入不再限于版本公告，扩展至活动/赛事/联动等）
export type ContentType = "version" | "daily" | "limited" | "collab";

// 平台形态骨架类型（用于模板正交组合，避免品类×平台全组合爆炸）
export type FormType = "shortvideo" | "imageText" | "mediumVideo" | "longPost" | "forum";

export const PLATFORM_LABELS: Record<Platform, string> = {
  xiaohongshu: "小红书",
  weibo: "微博",
  bilibili: "B站",
  douyin: "抖音",
  shipinhao: "视频号",
};

export const CATEGORY_LABELS: Record<GameCategory, string> = {
  moba: "MOBA",
  erciyuan: "二次元",
  indie: "独立游戏",
  fps: "FPS",
  rpg: "RPG",
};

// 内容场景标签（v0.5 多场景输入）
export const CONTENT_TYPE_LABELS: Record<ContentType, string> = {
  version: "版本更新",
  daily: "日常活动",
  limited: "限时活动",
  collab: "联动/赛事",
};

// 平台 → 形态骨架映射（B站归"中长视频"）
export const PLATFORM_FORMS: Record<Platform, FormType> = {
  douyin: "shortvideo",
  shipinhao: "shortvideo",
  xiaohongshu: "imageText",
  weibo: "imageText",
  bilibili: "mediumVideo",
};

// 平台品牌色（Tailwind 自定义类，需在 tailwind.config 定义对应颜色）
export const PLATFORM_BRAND: Record<Platform, string> = {
  xiaohongshu: "bg-xhs",
  weibo: "bg-weibo",
  bilibili: "bg-bili",
  douyin: "bg-douyin",
  shipinhao: "bg-shipinhao",
};

// 用户输入
export interface GenerateRequest {
  input: string;
  platforms: Platform[];
  category: GameCategory;
  contentType: ContentType;
  tonePreference?: "种草向" | "攻略向" | "预热向";
}

// AI 提取分析（输入的解构）
export interface InputAnalysis {
  sellingPoints: string[];   // 版本卖点
  playerBenefits: string[];  // 玩家利益点
  emotionalHooks: string[];  // 情感钩子
}

// 三层标签结构
export interface HashtagStrategy {
  bigTraffic: string[];    // 大流量标签
  precise: string[];       // 精准标签
  longTail: string[];      // 长尾标签
}

// 发布时间建议
export interface PublishTimeSlot {
  time: string;       // "12:00-13:00"
  reason: string;     // "午休刷手机高峰，女性用户活跃"
}

// 发布建议
export interface PublishTip {
  icon: string;       // emoji
  text: string;       // 建议内容
}

// 单个标题
export interface TitleResult {
  text: string;
  formulaId: string;
  formulaName: string;
  clickScore: number;
}

// 单个配图 Prompt
export interface ImagePromptResult {
  prompt: string;
  platform: Platform;
  description: string;
}

// 单个平台的完整生成结果
export interface PlatformContent {
  platform: Platform;
  copy: string;
  titles: TitleResult[];
  imagePrompts: ImagePromptResult[];
}

// 完整生成结果
export interface GenerateResult {
  analysis: InputAnalysis;
  contents: PlatformContent[];
  hashtags: HashtagStrategy;       // 三层标签（跨平台通用）
  publishTimes: PublishTimeSlot[]; // 推荐发布时段
  publishTips: PublishTip[];       // 发布建议
  metadata: {
    id: string;
    category: GameCategory;
    contentType: ContentType;
    inputLength: number;
    generatedAt: string;
    model: string;
    usage?: {
      promptTokens: number;
      completionTokens: number;
    };
    cost?: number; // 估算人民币成本（元）
  };
}

// 标题公式
export interface TitleFormula {
  id: string;
  name: string;
  structure: string;
  elements: string[];
  example: string;
  platforms: string[];
  categories: string[];
  clickLogic: string;
}

// 品类×平台模板
export interface CategoryPlatformTemplate {
  category: GameCategory;
  platform: Platform;
  terminology: string[];
  tone: {
    persona: string;
    characteristics: string[];
    taboos: string[];
  };
  contentStructure: string;
  nativeExpressions: {
    openings: string[];
    endings: string[];
    emojiRules: string;
    hashtagStrategy: string[];
  };
  differentiator: string;
}
