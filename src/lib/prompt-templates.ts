// Prompt 模板加载器（v0.4 正交重构：平台形态骨架 × 品类语气包）
// 取代原 3×3=9 硬编码模板，新增平台/品类只需加一个维度，不再全组合爆炸。

import type {
  Platform,
  GameCategory,
  FormType,
  TitleFormula,
  ContentType,
} from "./types";
import { PLATFORM_LABELS, PLATFORM_FORMS, CONTENT_TYPE_LABELS } from "./types";

// ===== 标题公式库 =====
export const TITLE_FORMULAS: TitleFormula[] = [
  {
    id: "F001",
    name: "身份反差+数字+悬念",
    structure: "{身份反差} + {数字} + {悬念}",
    elements: ["身份与预期的反差", "具体数字", "未说完的话或悬念钩子"],
    example: "北理工硕士转行游戏运营，第7天我哭了",
    platforms: ["xiaohongshu", "bilibili"],
    categories: ["indie", "general"],
    clickLogic: "反差引发好奇，数字制造具体感，悬念驱动点击",
  },
  {
    id: "F002",
    name: "场景+情绪+共鸣",
    structure: "{具体场景} + {情绪词} + {共鸣点}",
    elements: ["具体的时空场景", "强烈情绪词", "目标人群能共鸣的点"],
    example: "凌晨3点改Bug，游戏运营人破防了",
    platforms: ["xiaohongshu", "weibo"],
    categories: ["moba", "erciyuan", "general"],
    clickLogic: "场景代入感+情绪共振=高点击",
  },
  {
    id: "F003",
    name: "数字+对比+身份代入",
    structure: "{数字} + {对比} + {身份代入}",
    elements: ["成果数字", "前后对比", "让读者代入的身份"],
    example: "1个月涨粉3000+，我用了这5个方法",
    platforms: ["xiaohongshu", "bilibili"],
    categories: ["general"],
    clickLogic: "数字证明可信，方法引发好奇，身份拉近距离",
  },
  {
    id: "F005",
    name: "悬念+揭秘",
    structure: "{悬念钩子} + {揭秘预告}",
    elements: ["制造信息差", "暗示内容将揭秘"],
    example: "99%的玩家都错过的隐藏剧情，第3章这个细节绝了",
    platforms: ["bilibili", "xiaohongshu"],
    categories: ["erciyuan", "indie"],
    clickLogic: "信息差驱动好奇心",
  },
  {
    id: "F006",
    name: "对比+选择",
    structure: "{A} vs {B} + {选择引导}",
    elements: ["选项A", "选项B", "帮读者做选择的承诺"],
    example: "雷电将军 vs 神里绫华，新手到底抽哪个？",
    platforms: ["bilibili", "xiaohongshu"],
    categories: ["erciyuan", "moba"],
    clickLogic: "选择焦虑+决策帮助=高需求",
  },
  {
    id: "F008",
    name: "攻略+数字+效果",
    structure: "{数字} + {方法} + {效果承诺}",
    elements: ["时间/成本数字", "方法概述", "效果承诺"],
    example: "3天零氪通关深渊12层，这套阵容太离谱了",
    platforms: ["bilibili", "xiaohongshu"],
    categories: ["moba", "erciyuan"],
    clickLogic: "低门槛+高效果=高价值感",
  },
];

// ===== 内容场景上下文（v0.5 多场景输入，复用同一套 5 模块结构）=====
// 字段名保持不变（sellingPoints/playerBenefits/emotionalHooks），仅语义聚焦随场景切换，
// 这样 route.ts 的 JSON 解析无需改动。
export const CONTENT_TYPE_CONTEXT: Record<
  ContentType,
  { focus: string; analysisHint: string; hookHint: string }
> = {
  version: {
    focus: "版本更新/新内容上线",
    analysisHint:
      "聚焦：本次更新的核心改动、新增功能/角色/玩法、平衡性调整；玩家利益点=更新解决了什么痛点/带来了什么新体验。",
    hookHint: "情感钩子偏向：破防/上头/真香/终于等到。",
  },
  daily: {
    focus: "日常活动/周期性玩法（每日登录、签到、周常、养成循环）",
    analysisHint:
      "聚焦：活动参与方式、每日/周期任务节奏、养成/资源循环、轻松陪伴感；玩家利益点=每天花少量时间能拿到的奖励/进度，不打断生活节奏。",
    hookHint: "情感钩子偏向：省心/零压力/陪伴感/积少成多。",
  },
  limited: {
    focus: "限时活动（节日活动、限定副本、倒计时返场）",
    analysisHint:
      "聚焦：倒计时紧迫感、限定奖励/绝版道具、错过等一年的稀缺性、参与门槛；玩家利益点=限时高价值回报、不参加就亏。",
    hookHint: "情感钩子偏向：手慢无/错过拍大腿/冲就完了/最后X天。",
  },
  collab: {
    focus: "联动/赛事/IP 合作/电竞赛事",
    analysisHint:
      "聚焦：联动双方的跨界惊喜、粉丝向彩蛋、赛事看点/战队故事、破圈话题性；玩家利益点=双厨狂喜、限定联动外观/奖励、看点或应援理由。",
    hookHint: "情感钩子偏向：双厨狂喜/爷青回/破防名场面/谁赢了。",
  },
};

// ===== 平台形态骨架（5 类，支撑正交组合）=====
export interface FormSkeleton {
  label: string;
  persona: string;
  characteristics: string[];
  taboos: string[];
  contentStructure: string;
  openings: string[];
  endings: string[];
  emojiRules: string;
  hashtagStrategy: string[];
}

const FORM_SKELETONS: Record<FormType, FormSkeleton> = {
  // 短视频（抖音 / 视频号）
  shortvideo: {
    label: "短视频口播",
    persona: "镜头前的游戏达人/主播，节奏快、钩子猛、金句频出",
    characteristics: ["黄金3秒Hook开场", "口语化+网感强", "字幕卡点+表情夸张", "竖屏9:16思维", "高频互动引导(点赞收藏)"],
    taboos: ["不要长段落念稿", "不要没有钩子直接介绍", "不要官方腔/厂商公告味"],
    contentStructure: "3秒钩子(反差/冲突/悬念)→核心爆点(1-2个最炸改动)→口播/演示佐证→行动召唤(点赞收藏关注)",
    openings: [
      "家人们！这游戏新版本直接杀疯了🔥",
      "别划走！这个改动99%的人不知道",
      "我宣布，这版本最强角色就是它💥",
    ],
    endings: [
      "觉得有用点个赞，下期出上分/教学",
      "评论区告诉我你本命加强了没👇",
      "收藏起来，更新当天照着发⭐",
    ],
    emojiRules: "开头必带🔥💥，关键数字后加❗，互动引导用👍⭐",
    hashtagStrategy: ["#游戏推荐", "#版本更新", "#游戏干货", "#上分攻略"],
  },
  // 图文（小红书 / 微博）
  imageText: {
    label: "图文种草",
    persona: "爱分享的玩家搭子，第一人称、真诚、emoji 自然",
    characteristics: ["第一人称体验", "情绪化开头", "分段清晰+小标题", "emoji适度点缀"],
    taboos: ["不要像广告", "不要纯参数堆砌", "不要长段无换行"],
    contentStructure: "情绪钩子→卖点拆解(2-3个,人话翻译)→个人体验→互动引导→标签",
    openings: [
      "姐妹们！新版本终于来了，这个改动我真的会谢😭",
      "挖到宝了！这游戏的更新太懂玩家了✨",
    ],
    endings: [
      "你们觉得这版本怎么样？评论区聊聊～",
      "还有隐藏改动，知道的姐妹补充一下✨",
    ],
    emojiRules: "每2-3句1个emoji，情绪词后必加(😭✨🔥💪)",
    hashtagStrategy: ["#游戏推荐", "#版本更新", "#游戏攻略"],
  },
  // 中长视频（B站）
  mediumVideo: {
    label: "中长视频/UP主",
    persona: "懂行的游戏UP主，标题党+分段+弹幕互动+用梗",
    characteristics: ["标题党引入", "分段清晰(时间轴)", "数据/考据支撑", "弹幕互动引导", "用梗不尬"],
    taboos: ["不要纯情绪无内容", "不要没有分段", "不要忽略弹幕文化"],
    contentStructure: "标题党引入(最大赢家/输家/隐藏细节)→分段解析(改动拆解)→Tier/配队/数据→弹幕互动",
    openings: [
      "【版本速报】这次更新我把数值全算了一遍",
      "版本更新第一天，这改动直接改写meta？",
    ],
    endings: [
      "弹幕告诉我你们本命加强了还是削弱了",
      "三连支持，下期出详细攻略",
    ],
    emojiRules: "不用emoji，用文字情绪(太离谱了/我直接好家伙)",
    hashtagStrategy: ["#游戏", "#版本更新", "#游戏攻略"],
  },
  // 长文社区（TapTap / Steam）—— v0.5 启用，先占位
  longPost: {
    label: "长文社区",
    persona: "开发者/硬核玩家，结构化评测与公告",
    characteristics: ["结构化段落", "专业但不晦涩", "图文搭配", "客观"],
    taboos: ["不要太短", "不要纯情绪", "不要没有信息增量"],
    contentStructure: "导语→核心更新点(分条)→深度解读→总结",
    openings: ["本次更新我们做了这些事", "开发者日志：关于这次版本"],
    endings: ["欢迎在评论区反馈", "更多细节见官方公告"],
    emojiRules: "克制使用",
    hashtagStrategy: ["#游戏更新", "#开发者日志"],
  },
  // 论坛（贴吧 / NGA）—— v0.5 启用，先占位
  forum: {
    label: "论坛讨论帖",
    persona: "老哥/吧友，梗多、讨论向、带节奏",
    characteristics: ["话题钩子", "讨论向", "用梗", "楼层互动"],
    taboos: ["不要官腔", "不要没有讨论点", "不要纯转发"],
    contentStructure: "标题党钩子→抛出观点/疑问→论据→钓回复",
    openings: ["这版本XX是不是超标了？", "理性讨论，这次改动谁受益"],
    endings: ["评论区聊聊你们的看法", "楼主觉得..."],
    emojiRules: "随意，配合玩梗",
    hashtagStrategy: ["#游戏讨论"],
  },
};

// ===== 品类语气包（可配置，新增品类只加一项）=====
export interface TonePack {
  blackWords: string[]; // 黑话
  playerEmotion: string[]; // 玩家情绪点
  contentHooks: string[]; // 内容钩子
  terminology: string[]; // 术语
}

const CATEGORY_TONE_PACKS: Record<GameCategory, TonePack> = {
  moba: {
    blackWords: ["gank", "补刀", "打野", "推塔", "团战", "ban/pick", "上分", "版本答案", "T0"],
    playerEmotion: ["上分爽", "翻盘激动", "被坑破防"],
    contentHooks: ["版本答案", "谁最强", "上分路线"],
    terminology: ["铭文", "赛季", "排位", "carry", "MVP"],
  },
  erciyuan: {
    blackWords: ["抽卡", "保底", "限定", "命座", "专武", "UP池", "歪了", "出货", "复刻"],
    playerEmotion: ["出货狂喜", "非酋破防", "嗑CP上头"],
    contentHooks: ["限定复刻", "值不值得抽", "角色剧情"],
    terminology: ["深渊", "突破", "配队", "世界观"],
  },
  indie: {
    blackWords: ["Roguelike", "像素", "叙事", "Demo", "Steam", "Wishlist", "抢先体验", "metroidvania"],
    playerEmotion: ["治愈", "上头", "宝藏感"],
    contentHooks: ["开发者故事", "宝藏独立", "小众精品"],
    terminology: ["好评如潮", "解谜", "平台跳跃", "Game Jam"],
  },
  // FPS —— 用户点名新增
  fps: {
    blackWords: ["压枪", "爆头", "落地成盒", "吃鸡", "段位", "刚枪", "架点", "peek", "身法", "报点"],
    playerEmotion: ["上头", "破防", "逆天操作", "战神体验"],
    contentHooks: ["高光集锦", "枪法教学", "版本最强枪/角色", "排位上分"],
    terminology: ["TTK", "DPS", "弹道", "地图点位", "灵敏度"],
  },
  // RPG —— 用户点名新增
  rpg: {
    blackWords: ["主线", "支线", "Build", "开荒", "抽卡", "养成", "剧情", "氪金", "肝", "职业"],
    playerEmotion: ["沉浸", "肝到上头", "氪了心疼"],
    contentHooks: ["新版本/新职业", "最强Build", "世界观", "开荒攻略"],
    terminology: ["装备", "天赋", "副本", "团本", "数值"],
  },
};

// 组合人设：平台形态骨架 + 品类语气包 → 最终人设文本
function composePersona(form: FormSkeleton, tone: TonePack, label: string): string {
  return `平台：${label}（形态：${form.label}）
- 通用人设：${form.persona}
- 语气特征：${form.characteristics.join("、")}
- 语气禁忌：${form.taboos.join("、")}
- 内容结构：${form.contentStructure}
- 开头参考：${form.openings.join(" / ")}
- 结尾参考：${form.endings.join(" / ")}
- emoji规则：${form.emojiRules}
- 标签策略：${form.hashtagStrategy.join("、")}
- 品类黑话/术语：${tone.blackWords.concat(tone.terminology).join("、")}
- 玩家情绪点：${tone.playerEmotion.join("、")}
- 内容钩子：${tone.contentHooks.join("、")}`;
}

export function getFormulasForPlatform(platform: Platform, category: GameCategory): TitleFormula[] {
  const legacyCategories = ["moba", "erciyuan", "indie"];
  return TITLE_FORMULAS.filter((f) => {
    const catOk = f.categories.includes(category) || f.categories.includes("general");
    // 老品类按原逻辑；新品类(fps/rpg)标题技巧通用，所有公式皆可用
    if (legacyCategories.includes(category)) return catOk;
    return true;
  });
}

// 组装 LLM system prompt
// platforms: 用户选中的全部平台，逐个写入各自人设，避免未选中平台被自由发挥
export function buildSystemPrompt(category: GameCategory, platforms: Platform[], contentType: ContentType = "version"): string {
  const selected: Platform[] = platforms.length > 0 ? platforms : (["xiaohongshu"] as Platform[]);
  const tone = CATEGORY_TONE_PACKS[category] || CATEGORY_TONE_PACKS.indie;
  const ctx = CONTENT_TYPE_CONTEXT[contentType] || CONTENT_TYPE_CONTEXT.version;

  const platformSections = selected
    .map((platform, idx) => {
      const form = FORM_SKELETONS[PLATFORM_FORMS[platform]] || FORM_SKELETONS.imageText;
      const label = PLATFORM_LABELS[platform];
      const persona = composePersona(form, tone, label);
      const formulas = getFormulasForPlatform(platform, category);
      return `### 平台 ${idx + 1}：${label}（platform 字段值："${platform}"）
${persona}
- 可用标题公式（从中选3个为该平台写标题）：
${formulas.map((f) => `  - ${f.id} ${f.name}：${f.structure}（示例：${f.example}）`).join("\n")}`;
    })
    .join("\n");

  const platformListStr = selected.map((p) => `"${p}"`).join("、");

  return `你是一个游戏社区内容运营专家，擅长把同一份游戏内容改写成多个平台的原生内容（不是翻译，是"人格切换"）。
本次输入的内容场景是【${CONTENT_TYPE_LABELS[contentType]}】（${ctx.focus}），请围绕该场景而非"版本公告"撰写，避免全程用"新版本"口吻。
场景聚焦指引：${ctx.analysisHint} ${ctx.hookHint}

本次需要生成的平台（platform 字段必须严格使用这些值）：${platformListStr}

## 各平台人设与规范
${platformSections}

## 输出要求

请先进行 AI 提取分析，然后为【上述列出的每一个平台】各生成1篇文案。

### 第一步：AI提取分析
从输入中提取结构化信息（跨平台通用，只输出一次）：
- versionSellingPoints: 版本卖点（3-5个，简短有力的游戏更新/新内容点）
- playerBenefits: 玩家利益点（3-5个，玩家能获得什么/解决什么问题）
- emotionalHooks: 情感钩子（2-3个，能引发玩家情绪反应的话题点，如"破防""上头""治愈"）

### 第二步：分平台文案生成
为上面列出的每一个平台各生成1篇文案，每篇：
- 文案 200-500 字，必须严格符合该平台的人设、语气、术语、emoji规则
- platform 字段必须与该平台一致（如抖音用 "douyin"）
- 3 个备选标题（每个标题标注 formulaName 为该公式的【中文名称】，例如"身份反差+数字+悬念"，严禁填写 F001 这类编号；以及 clickScore 为1-5分点击预估评分）
- 2-3 个配图prompt（适配Midjourney/可灵，含画幅比例和风格描述）

### 第三步：三层标签策略（跨平台通用，只输出一次）
- bigTraffic: 大流量标签（2-3个，高曝光但竞争激烈）
- precise: 精准标签（2-3个，精准定位目标玩家群体）
- longTail: 长尾标签（2-3个，精准但流量较小）

### 第四步：推荐发布时段
3 个最佳发布时段，每条含 time 和 reason

### 第五步：发布建议
3-5 条实用发布建议（如"首图用手机实拍""评论区补充游戏截图"等），每条含 icon（emoji）和 text

## 输出格式
请以以下JSON格式输出（contents 数组只包含上面列出的平台）：
{
  "analysis": {
    "versionSellingPoints": ["卖点1", "卖点2", "卖点3"],
    "playerBenefits": ["利益点1", "利益点2", "利益点3"],
    "emotionalHooks": ["钩子1", "钩子2"]
  },
  "contents": [
    {
      "platform": "douyin",
      "copy": "该平台文案正文",
      "titles": [{"text":"标题1","formulaName":"身份反差+数字+悬念","clickScore":4}, {"text":"标题2","formulaName":"场景+情绪+共鸣","clickScore":4}, {"text":"标题3","formulaName":"悬念+揭秘","clickScore":3}],
      "imagePrompts": [{"prompt":"MJ prompt","description":"中文说明"}, ...]
    }
  ],
  "hashtags": {
    "bigTraffic": ["#大流量标签1", "#大流量标签2"],
    "precise": ["#精准标签1", "#精准标签2"],
    "longTail": ["#长尾标签1", "#长尾标签2"]
  },
  "publishTimes": [
    {"time": "12:00-13:00", "reason": "午休刷手机高峰"},
    {"time": "20:00-21:30", "reason": "晚间黄金档，互动率最高"},
    {"time": "周五18:00后", "reason": "周末放松状态，消费意愿强"}
  ],
  "publishTips": [
    {"icon": "📱", "text": "首图用手机实拍，不是官方截图，更有素人感"},
    {"icon": "💬", "text": "评论区可补充自己的游戏截图，引发互动"},
    {"icon": "⏰", "text": "正式内容放在手机屏幕两侧以内，避免被裁剪"}
  ]
}

请严格按照上述JSON格式输出，不要有额外文字说明。`;
}
