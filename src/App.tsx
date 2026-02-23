/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, 
  Heart, 
  Brain, 
  Coins, 
  Star, 
  Zap, 
  ChevronRight, 
  AlertCircle,
  Activity,
  User,
  Globe,
  Sword
} from 'lucide-react';

// --- Types ---

type Nationality = 'CN' | 'GER' | 'JPN';
type Background = 'ATHLETE' | 'WORKER' | 'RICH';
type Trait = 'COOL' | 'FIRE';
type Hand = 'LEFT' | 'RIGHT';
type Style = 'PENHOLD' | 'SHAKEHAND';

interface Stats {
  skill: number;
  mental: number;
  health: number;
  wealth: number;
  fame: number;
}

interface GameEvent {
  id: string;
  title: string;
  description: string;
  options: {
    label: string;
    result: string;
    diff: Partial<Stats>;
  }[];
}

interface GameState {
  stage: number; // 0: Init, 1: Dragon Gate, 2: Journey, 3: Beachhead, 4: Peak, 5: End
  month: number; // Used as counter for quarters/months
  ap: number;
  stats: Stats;
  nationality: Nationality | null;
  background: Background | null;
  trait: Trait | null;
  hand: Hand | null;
  style: Style | null;
  logs: string[];
  ranking: number;
  isGameOver: boolean;
  gameOverReason: string;
  pendingEvents: GameEvent[];
  currentEvent: GameEvent | null;
  currentEventResult: {
    text: string;
    diff: Partial<Stats>;
  } | null;
  usedEventIds: string[];
  showTransition: boolean;
  transitionText: string;
  showIntro: boolean;
  showStageIntro: boolean;
}

// --- Constants ---

const STAGE_NAMES = [
  "起点 (Origin)",
  "龙门 (Dragon Gate)",
  "征途 (Journey)",
  "抢滩 (Beachhead)",
  "巅峰 (Peak)",
  "落幕 (End)"
];

const STAGE_INTRO_TEXTS = [
  "",
  "【龙门：省队少年】\n你现在是一名省队的边缘球员。每天重复着数万次的挥拍，只为在那张绿色的球台前站稳脚跟。你的目标是：在这一年的四次考核中证明自己，敲开国家队的大门。",
  "【征途：国乒新星】\n你终于穿上了那件印着国旗的球衣。这里是天才的聚集地，也是压力的火药桶。你将代表国家出征国际赛场。你的目标是：在世界巡回赛中崭露头角，拿到属于你的第一枚大赛奖牌。",
  "【抢滩：奥运周期】\n你是世界排名顶尖的选手，但奥运名额只有两个。每一场比赛的胜负都关乎积分，关乎那个通往最高殿堂的机会。你的目标是：疯狂刷排名，确保你的奥运席位。",
  "【巅峰：大满贯之路】\n你站在了世界的顶端。所有的对手都在研究你，所有的聚光灯都在追随你。你的目标是：完成最后一块拼图，成就大满贯的伟业。",
  "【落幕：传奇终章】\n身体在老去，但斗志未减。这是你最后的一舞。你的目标是：优雅地告别，留下属于你的传奇。"
];

const STAGE_GOALS = [
  "选择你的命运",
  "目标：进入国家队",
  "目标：获得大赛奖牌",
  "目标：奥运计分周期刷排名",
  "目标：大满贯",
  "人生总结"
];

// --- Components ---

const StatItem = ({ icon: Icon, label, value, color }: { icon: any, label: string, value: number, color: string }) => (
  <div className="flex flex-col items-center justify-center p-2 border border-white/10 rounded-lg bg-black/40">
    <div className={`flex items-center gap-1 mb-1 ${color}`}>
      <Icon size={14} />
      <span className="text-[10px] uppercase tracking-widest font-bold opacity-70">{label}</span>
    </div>
    <span className="text-lg font-mono font-medium">{Math.round(value)}</span>
  </div>
);

const ActionCard = ({ title, description, cost, onClick, disabled }: { title: string, description: string, cost: string, onClick: () => void, disabled?: boolean }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={`w-full text-left p-4 border border-white/10 rounded-xl transition-all duration-300 group
      ${disabled ? 'opacity-40 cursor-not-allowed' : 'hover:border-[#d4af37] hover:bg-white/5 active:scale-[0.98]'}`}
  >
    <div className="flex justify-between items-start mb-2">
      <h3 className="text-[#d4af37] font-bold tracking-tight group-hover:translate-x-1 transition-transform">{title}</h3>
      <span className="text-[10px] text-white/40 font-mono">{cost}</span>
    </div>
    <p className="text-xs text-white/60 leading-relaxed">{description}</p>
  </button>
);

export default function App() {
  const [state, setState] = useState<GameState>({
    stage: 0,
    month: 1,
    ap: 3,
    stats: {
      skill: 10,
      mental: 50,
      health: 100,
      wealth: 3000,
      fame: 0
    },
    nationality: null,
    background: null,
    trait: null,
    hand: null,
    style: null,
    logs: ["命运之轮开始转动。"],
    ranking: 500,
    isGameOver: false,
    gameOverReason: "",
    pendingEvents: [],
    currentEvent: null,
    currentEventResult: null,
    usedEventIds: [],
    showTransition: false,
    transitionText: "",
    showIntro: true,
    showStageIntro: false
  });

  const [selectionStep, setSelectionStep] = useState(0);

  // --- Game Logic ---

  const addLog = (msg: string) => {
    setState(prev => ({
      ...prev,
      logs: [msg, ...prev.logs].slice(0, 10)
    }));
  };

  const checkGameOver = (stats: Stats) => {
    if (stats.health <= 0) return "伤病摧毁了你的职业生涯。";
    if (stats.wealth <= 0) return "贫穷让你不得不离开球台。";
    return null;
  };

  const updateStats = (diff: Partial<Stats>) => {
    setState(prev => {
      const newStats = {
        ...prev.stats,
        skill: Math.max(0, prev.stats.skill + (diff.skill || 0)),
        mental: Math.min(100, Math.max(0, prev.stats.mental + (diff.mental || 0))),
        health: Math.min(100, Math.max(0, prev.stats.health + (diff.health || 0))),
        wealth: Math.max(0, prev.stats.wealth + (diff.wealth || 0)),
        fame: Math.max(0, prev.stats.fame + (diff.fame || 0))
      };

      const reason = checkGameOver(newStats);
      if (reason) {
        return { ...prev, stats: newStats, isGameOver: true, gameOverReason: reason };
      }
      return { ...prev, stats: newStats };
    });
  };

  const getThreshold = () => {
    if (state.nationality === 'CN') return { skill: 80, mental: 75 };
    return { skill: 60, mental: 60 };
  };

  const Stage1_EventLibrary: GameEvent[] = [
    {
      id: 'broken_racket',
      title: '球拍受损',
      description: '有人在跑动中不小心踩坏了你的主力球拍。木纹裂开的声音很清脆，像极了你此刻的心碎声。那是你攒了半年钱才买下的底板。',
      options: [
        { label: '心态崩了', result: '你看着断裂的底板，感觉自己的职业梦想也随之断裂了。你整天魂不守舍，甚至在训练中对着空台发呆，任由绝望在心中蔓延。', diff: { mental: -20 } },
        { label: '换备用拍', result: '你面无表情地从包里掏出备用拍，虽然手感生涩，但生活总得继续。你花光了本月的伙食费去重新粘胶皮，默默告诉自己：器材只是工具，我才是主宰。', diff: { wealth: -2000 } },
        { label: '借口万岁', result: '“反正输了也有借口。”你自嘲地笑了笑，紧绷的神经反而松弛了下来。你发现用烂拍子打球反而让你敢于尝试一些离谱的动作，这种近乎摆烂的自由竟然让你打出了几个神球。', diff: { mental: 20, skill: -10 } }
      ]
    },
    {
      id: 'top_player_sparring',
      title: '顶级诱惑',
      description: '队内的头号种子突然走到你面前，邀请你担任他/地的陪练。这是近距离观察顶级技术的绝佳机会，但也意味着你必须放弃自己的训练计划。',
      options: [
        { label: '接受邀请', result: '在高强度的对抗中，你领悟到了顶级的节奏。你像海绵一样吸收着对方的技巧，但身体也因为过度紧绷而近乎透支。每一次接球都像是在与死神博弈，你的技术在极限中升华。', diff: { skill: 15, health: -10 } },
        { label: '委婉拒绝', result: '你决定按自己的节奏训练。虽然错失了机会，但你的内心更加坚定，你不想成为任何人的影子。你明白，盲目追随强者的脚步，只会让你迷失自我。', diff: { fame: -10, mental: 5 } }
      ]
    },
    {
      id: 'romance',
      title: '暗生情愫',
      description: '训练馆的灯光下，某位队友的身影格外清晰。你发现自己最近总是无法集中注意力，球台对面的球似乎都带上了某种温柔的弧线。',
      options: [
        { label: '大胆表白', result: '你吐露了心声。命运的硬币在空中旋转，你们成为了队内公认的搭档。这种甜蜜让你的训练充满了动力，但也引来了教练的侧目。这种情感的波动，让你的心态变得极不稳定。', diff: { mental: Math.random() > 0.5 ? 30 : -30, fame: 5 } },
        { label: '埋藏心底', result: '你将这份情感深埋。这种酸涩的感觉偶尔会让你在深夜更加专注，你决定用世界冠军的奖牌作为未来的表白礼。你告诉自己：在拿到冠军之前，爱情只是奢侈品。', diff: { skill: 5 } }
      ]
    },
    {
      id: 'style_change',
      title: '技术改型',
      description: '教练强制要求你更改发球动作。这意味着你要推翻过去十年的肌肉记忆，重新开始。这是一个痛苦的过程，稍有不慎就会满盘皆输。',
      options: [
        { label: '听从建议', result: '阵痛期是痛苦的，你的失误率激增，甚至连发球都发不出台。但你坚持了下来，看到了更高的天花板。你像个初学者一样重新练习挥拍，每一球都充满了对未知的探索。', diff: { skill: -20, mental: -10 } },
        { label: '坚持自我', result: '你相信自己的直觉。虽然上限受限，但你保持了当下的稳定性，你认为适合自己的才是最好的。你用熟悉的动作击退了质疑，守住了自己的阵地。', diff: { skill: 5, mental: 5 } }
      ]
    },
    {
      id: 'underground_match',
      title: '地下黑赛',
      description: '一个神秘人找到你，请你打一场非官方的商业赛。奖金丰厚到足以让你买下十把顶级球拍，但风险自负。',
      options: [
        { label: '接活挣钱', result: '你在昏暗的灯光下赢得了比赛。钱包鼓了，但名声受损，身体也因为这种不规范的比赛而疲惫不堪。那种在灰色地带游走的快感，让你在深夜感到一丝不安。', diff: { wealth: 8000, health: -15, fame: -5 } },
        { label: '保持自律', result: '你拒绝了诱惑。这种对职业的尊重让你在圈内赢得了更多尊重，你深知羽毛必须爱惜。你明白，真正的名声是靠汗水换来的，而不是金钱。', diff: { fame: 15 } }
      ]
    },
    {
      id: 'tactical_intel',
      title: '战术情报',
      description: '你在更衣室捡到了对手的战术笔记。上面密密麻麻写满了对你弱点的分析，甚至包括你接发球时的微小习惯。',
      options: [
        { label: '偷偷翻看', result: '你掌握了对手的底牌。下场比赛你将占据绝对优势，但内心总有一丝不安，仿佛在作弊。你看着镜子里的自己，感到有些陌生，这种胜利真的有意义吗？', diff: { fame: -20, mental: -5 } },
        { label: '物归原主', result: '你将笔记还给了对手。这种光明磊落的行为让你赢得了对手的敬意，你们约定在赛场上堂堂正正一战。那种英雄惜英雄的感觉，让你的心态得到了极大的升华。', diff: { fame: 20, mental: 10 } }
      ]
    },
    {
      id: 'late_night_training',
      title: '深夜加练',
      description: '球馆熄灯了。你是唯一还留着的人。黑暗中，只有乒乓球撞击球台的声音在回荡，那是你与命运的对话。',
      options: [
        { label: '继续加练', result: '孤独是强者的必经之路。你的技术在黑暗中悄然精进，你甚至能感觉到球在空中的每一丝旋转。每一次挥拍，都是对极限的又一次挑战。', diff: { skill: 10, health: -10 } },
        { label: '早点休息', result: '你决定听从身体的信号。充足的睡眠让你的肌肉得到了充分修复，你深知休息也是训练的一部分。你躺在床上，听着窗外的风声，内心一片宁静。', diff: { health: 10 } }
      ]
    },
    {
      id: 'old_injury',
      title: '旧伤复发',
      description: '手腕突然传来一阵熟悉的刺痛。这种感觉让你心惊肉跳，仿佛回到了那个因为伤病而不得不休赛的黑暗赛季。',
      options: [
        { label: '咬牙硬撑', result: '你靠意志力压制了痛觉。技术在磨砺中提升，但代价是沉重的，你甚至能听到骨骼摩擦的声音。你感觉到手腕在哭泣，但你的眼神依然坚定。', diff: { health: -20, skill: 5 } },
        { label: '立刻求医', result: '你选择了理智。虽然耗费了金钱，但你保住了职业生涯的根基，你明白来日方长的道理。你躺在理疗床上，看着天花板，思考着未来的路。', diff: { health: 10, wealth: -3000 } }
      ]
    },
    {
      id: 'senior_experience',
      title: '前辈经验',
      description: '一位退役多年的老将路过球馆，想传授你一些关于‘关键球’的处理心得。这种经验在教科书上是学不到的。',
      options: [
        { label: '虚心求教', result: '你请老将喝了顿好酒。他的只言片语让你对比赛有了全新的理解，你开始学会如何控制比赛的节奏。你仿佛站在巨人的肩膀上，看到了更广阔的赛场。', diff: { mental: 15, wealth: -1000 } },
        { label: '不感兴趣', result: '你礼貌地拒绝了。你相信自己的路要靠自己走出来，别人的经验未必适合你。你想要属于自己的传奇，哪怕这条路更加艰辛。', diff: { mental: 0 } }
      ]
    },
    {
      id: 'teammate_conflict',
      title: '队友矛盾',
      description: '你的竞争对手在背后议论你的流派已经过时，说你只是在浪费时间。这些话传到了你的耳朵里。',
      options: [
        { label: '正面回击', result: '你当众让他下不来台。虽然出了气，但队内气氛变得异常诡异，你发现自己被孤立了。你明白，这种口头上的胜利并不能让你变得更强。', diff: { mental: 10, fame: 5 } },
        { label: '沉默努力', result: '你一言不发，转身走向训练台。你决定用成绩作为最有力的回击，让他在领奖台下仰望你。每一球的撞击声，都是你无声的宣言。', diff: { skill: 10 } }
      ]
    },
    {
      id: 'ad_offer',
      title: '广告邀约',
      description: '一个地方小品牌想用你的肖像印在球包上。虽然品牌不大，但这是你第一份商业合同，意味着你开始有了商业价值。',
      options: [
        { label: '签约合作', result: '你的脸出现在了球包上。虽然设计有点土，但收入是实打实的，你终于可以改善一下生活了。你看着存折上的数字，感到一丝欣慰，这也是对你努力的一种肯定。', diff: { wealth: 5000, fame: 5 } },
        { label: '果断拒绝', result: '你认为现在还不是分心的时候。这种专注让你在教练心中加了分，他认为你是个纯粹的运动员。你明白，真正的品牌是靠冠军打出来的，而不是靠肖像。', diff: { fame: 10 } }
      ]
    },
    {
      id: 'family_letter',
      title: '家庭来信',
      description: '家里寄来了家乡的特产，信里满是关怀，但也问你什么时候能进国家队。这份沉甸甸的爱让你感到压力。',
      options: [
        { label: '感到压力', result: '你看着特产，沉重的期望让你在训练中更加拼命，你不敢有一丝一毫的懈怠。每一口家乡的味道，都化作了沉重的责任，压在你的肩头。', diff: { skill: 10, mental: -10 } },
        { label: '感到动力', result: '家人的支持是你最坚强的后盾。你感到浑身充满了力量，你发誓要让他们在电视上看到你。你明白，你不是一个人在战斗，身后有无数双眼睛在注视着你。', diff: { mental: 15 } }
      ]
    },
    {
      id: 'late_night_snack',
      title: '深夜食堂',
      description: '训练结束后，你独自去吃路边摊。热气腾腾的面条让你暂时忘却了疲惫，这种平凡的快乐弥足珍贵。',
      options: [
        { label: '大吃一顿', result: '碳水的快乐是无穷的，你的心情变好了，但第二天称重时你感到了一丝悔意。你满足地打了个饱嗝，感觉灵魂得到了救赎，哪怕只有这一刻。', diff: { mental: 10, health: -2 } },
        { label: '克制饮食', result: '你只喝了一瓶水。这种自律让你感到自己离成功又近了一步，你已经学会了控制欲望。你看着别人大快朵颐，内心毫无波澜，只有对目标的执着。', diff: { mental: 5 } }
      ]
    },
    {
      id: 'gear_upgrade',
      title: '器材升级',
      description: '赞助商送来了新研发的套胶，据说能增加20%的旋转。这种新科技可能会彻底改变你的打法。',
      options: [
        { label: '立即更换', result: '新器材需要磨合，你的失误增加了，但当你拉出一记完美的弧圈球时，你感到了前所未有的威力。你感受着指尖传来的细微变化，那是科技与力量的结合。', diff: { skill: 5, mental: -5 } },
        { label: '保持现状', result: '你更信任自己用惯了的武器。你认为人才是决定胜负的关键，而不是器材。你明白，人拍合一才是最高境界，不需要外物的加持。', diff: { mental: 5 } }
      ]
    },
    {
      id: 'fan_letter',
      title: '粉丝来信',
      description: '你收到了第一封粉丝来信，信里说被你拼搏的样子感动了。这种被陌生人支持的感觉让你有些不知所措。',
      options: [
        { label: '认真回信', result: '你花了一个小时回信。这种被需要的感觉让你充满了使命感，你意识到自己不再是为一个人而战。你的努力正在照亮别人的生活，这让你感到无比自豪。', diff: { fame: 10, mental: 10 } },
        { label: '默默收藏', result: '你将信夹在笔记本里，它成了你训练时的动力源泉。每当你坚持不下去时，都会拿出来看看，那句简单的“加油”胜过千言万语。', diff: { mental: 5 } }
      ]
    },
    {
      id: 'fitness_test',
      title: '体能测试',
      description: '队内进行体能大比武，前三名可以获得额外的营养补贴。这是一场硬碰硬的较量。',
      options: [
        { label: '全力以赴', result: '你拿到了第一名，但腿部肌肉有些拉伤。你站在领奖台上，享受着同伴们敬佩的目光，这种荣誉是用痛苦换来的。', diff: { health: -10, wealth: 2000, fame: 5 } },
        { label: '保留体力', result: '你平稳过关，没有引起注意，但也保护了身体。你深知真正的战场在球台边，不需要在这里浪费过多的精力。', diff: { health: 5 } }
      ]
    },
    {
      id: 'video_analysis',
      title: '录像分析',
      description: '你熬夜研究对手的比赛录像，眼睛里布满了血丝。你试图从每一个像素中寻找对方的破绽。',
      options: [
        { label: '继续钻研', result: '你发现了一个致命的漏洞。虽然很累，但你信心大增，你已经迫不及待想在赛场上验证它。你仿佛在棋盘上预判了对手的所有走位。', diff: { skill: 10, mental: 5, health: -5 } },
        { label: '上床睡觉', result: '你认为休息比战术更重要。清醒的头脑才是执行战术的前提。你明白，只有保持最佳的身体状态，才能发挥出应有的水平。', diff: { health: 10 } }
      ]
    },
    {
      id: 'doping_test',
      title: '突击药检',
      description: '凌晨三点，药检人员敲响了你的房门。虽然你问心无愧，但睡眠被打断的感觉糟糕透了。',
      options: [
        { label: '配合检查', result: '检查很顺利，但你第二天训练时哈欠连天。你意识到职业球员的生活充满了这种意外，你必须学会适应。', diff: { mental: -5, health: -5 } },
        { label: '抱怨几句', result: '你发泄了不满，但还是得乖乖配合。这种情绪波动让你早上的训练状态全无，你感到一种深深的无力感。', diff: { mental: -10 } }
      ]
    },
    {
      id: 'folk_master',
      title: '球友切磋',
      description: '你在公园散步时遇到一位用瓦楞纸板打球的大爷，他向你发起了挑战。围观的群众都在起哄。',
      options: [
        { label: '接受挑战', result: '大爷的怪球让你大开眼界，你意识到乒乓球的世界远比想象中广阔，民间自有高手。那种返璞归真的境界，让你深受启发，对球感有了新的认识。', diff: { skill: 5, mental: 10 } },
        { label: '婉言谢绝', result: '你不想在非正式场合暴露技术。你礼貌地走开，身后传来了大爷得意的笑声，你内心毫无波澜，只是觉得有些好笑。', diff: { mental: 2 } }
      ]
    },
    {
      id: 'media_interview',
      title: '媒体采访',
      description: '地方报纸想采访你这个‘希望之星’，这可能会增加你的曝光度，但也可能让你成为众矢之的。',
      options: [
        { label: '接受采访', result: '你在镜头前略显羞涩，但你的故事激励了很多人。你开始意识到名声是一把双刃剑，它能带给你荣誉，也能带给你压力。', diff: { fame: 15, wealth: 1000 } },
        { label: '保持低调', result: '你拒绝了采访，教练夸你心态沉稳。你深知在没有拿到冠军前，一切赞美都是虚幻的，只有手中的球拍才是真实的。', diff: { mental: 10 } }
      ]
    },
    {
      id: 'plateau_training',
      title: '高原集训',
      description: '队伍被拉到高原进行封闭集训，空气稀薄，环境极其艰苦。每一次呼吸都像是在吞咽火炭。',
      options: [
        { label: '咬牙坚持', result: '你的心肺功能得到了极大提升，感觉自己能跑一整天。那种窒息后的新生，让你感到前所未有的强大，你已经超越了过去的自己。', diff: { health: 15, skill: 5, mental: -10 } },
        { label: '申请减量', result: '你保护了关节，但错失了提升体能的最佳时机。你看着队友们拼命的样子，心中有一丝愧疚，但也有一丝庆幸。', diff: { health: 5 } }
      ]
    },
    {
      id: 'psychology_lecture',
      title: '心理讲座',
      description: '队里请来一位专家讲授‘如何面对压力’，台下的你听得昏昏欲睡。这种理论真的能帮到你吗？',
      options: [
        { label: '强打精神', result: '你记住了几个呼吸技巧，或许在关键时刻有用。你意识到心态才是决定冠军归属的关键，你开始尝试控制自己的情绪。', diff: { mental: 10 } },
        { label: '偷偷补觉', result: '你睡了个好觉，精力充沛地投入了下午的训练。你认为实战才是最好的心理辅导，只有在压力下生存，才能真正学会面对压力。', diff: { health: 5 } }
      ]
    },
    {
      id: 'lost_gear',
      title: '装备丢失',
      description: '训练前你发现球鞋找不到了，只能借队友的旧鞋穿。这种不确定性让你感到烦躁。',
      options: [
        { label: '将就着打', result: '脚感很奇怪，你不得不改变步法，意外锻炼了核心。你学会了在逆境中寻找转机，这种适应能力也是球员必备的素质。', diff: { skill: 5, health: -5 } },
        { label: '去买新的', result: '你花了一笔钱，但心情很糟糕。你发誓以后一定要看管好自己的装备，这种低级错误不能再犯第二次。', diff: { wealth: -1500, mental: -5 } }
      ]
    },
    {
      id: 'viral_video',
      title: '意外走红',
      description: '你的一段高难度救球视频被路人拍下发到网上，瞬间获得了百万点赞。你突然成了网红。',
      options: [
        { label: '享受关注', result: '你涨了很多粉，甚至有品牌找上门来。这种虚荣感让你有些飘飘然，但也带来了实实在在的收益。你开始思考如何平衡名声与训练。', diff: { fame: 30, wealth: 3000 } },
        { label: '屏蔽外界', result: '你关掉了手机，教练对你的专注表示赞赏。你深知流量是暂时的，只有实力是永恒的。你重新回到了球台前，内心无比平静。', diff: { mental: 15 } }
      ]
    }
  ];

  const triggerEventPhase = () => {
    const availableEvents = Stage1_EventLibrary.filter(e => !state.usedEventIds.includes(e.id));
    
    // If pool is too small, reset it but keep current turn unique
    let pool = availableEvents;
    if (pool.length < 4) {
      pool = [...Stage1_EventLibrary];
    }

    const shuffled = [...pool].sort(() => 0.5 - Math.random());
    const selected = shuffled.slice(0, 4);
    
    setState(prev => ({
      ...prev,
      pendingEvents: selected.slice(1),
      currentEvent: selected[0],
      usedEventIds: [...prev.usedEventIds, ...selected.map(e => e.id)]
    }));
  };

  const handleEventChoice = (option: any) => {
    setState(prev => ({
      ...prev,
      currentEventResult: {
        text: option.result,
        diff: option.diff
      }
    }));
  };

  const closeEventResult = () => {
    setState(prev => {
      const result = prev.currentEventResult;
      if (!result) return prev;

      // Apply stats now
      const newStats = {
        ...prev.stats,
        skill: Math.max(0, prev.stats.skill + (result.diff.skill || 0)),
        mental: Math.min(100, Math.max(0, prev.stats.mental + (result.diff.mental || 0))),
        health: Math.min(100, Math.max(0, prev.stats.health + (result.diff.health || 0))),
        wealth: Math.max(0, prev.stats.wealth + (result.diff.wealth || 0)),
        fame: Math.max(0, prev.stats.fame + (result.diff.fame || 0))
      };

      const reason = checkGameOver(newStats);
      const isGameOver = !!reason;

      if (prev.pendingEvents.length > 0) {
        return {
          ...prev,
          stats: newStats,
          isGameOver,
          gameOverReason: reason || "",
          currentEvent: prev.pendingEvents[0],
          pendingEvents: prev.pendingEvents.slice(1),
          currentEventResult: null
        };
      } else {
        return {
          ...prev,
          stats: newStats,
          isGameOver,
          gameOverReason: reason || "",
          currentEvent: null,
          pendingEvents: [],
          currentEventResult: null
        };
      }
    });
  };

  const getActionValues = (type: string) => {
    const efficiency = state.nationality === 'CN' ? 1.2 : 1.0;
    const healthLossMod = state.nationality === 'GER' ? 0.8 : 1.0;
    const styleMod = state.style === 'PENHOLD' ? { skill: 1.2, health: 1.3 } : { skill: 1.0, health: 1.0 };

    switch (type) {
      case 'BASIC_TRAIN':
        return { skill: 8 * efficiency * styleMod.skill, health: -3 * healthLossMod * styleMod.health, mental: -1 };
      case 'HARD_TRAIN':
        return { skill: 18 * efficiency * styleMod.skill, health: -10 * healthLossMod * styleMod.health, mental: -5 };
      case 'COMMERCIAL':
        return { wealth: (state.stats.fame * 200) + 2000, fame: 4 };
      case 'PSYCHOLOGY':
        return { mental: 20, wealth: -800 };
      case 'MEDICAL':
        return { health: 25, wealth: -1200 };
      default:
        return {};
    }
  };

  const handleAction = (type: string) => {
    if (state.ap <= 0 || state.isGameOver || state.currentEvent) return;

    const diff = getActionValues(type);
    let logMsg = "";

    switch (type) {
      case 'BASIC_TRAIN':
        logMsg = "挥拍，接球，重复。汗水浸透了地板。";
        break;
      case 'HARD_TRAIN':
        logMsg = "肌肉在哀鸣，意志在燃烧。你超越了极限。";
        break;
      case 'COMMERCIAL':
        logMsg = `在聚光灯下微笑。财富增加了 ${diff.wealth}。`;
        break;
      case 'PSYCHOLOGY':
        logMsg = "深呼吸。与内心的恐惧达成和解。";
        break;
      case 'MEDICAL':
        logMsg = "冰敷，按摩，理疗。身体正在修复。";
        break;
    }

    updateStats(diff);
    addLog(logMsg);
    setState(prev => {
      const newAp = prev.ap - 1;
      if (newAp === 0) {
        setTimeout(() => triggerEventPhase(), 500);
      }
      return { ...prev, ap: newAp };
    });
  };

  const nextMonth = () => {
    if (state.isGameOver || state.currentEvent) return;

    // Stage 1 Selection Logic (Quarter 4)
    if (state.stage === 1 && state.month === 4) {
      const threshold = getThreshold();
      if (state.stats.skill >= threshold.skill && state.stats.mental >= threshold.mental) {
        setState(prev => ({ 
          ...prev, 
          showTransition: true, 
          transitionText: "选拔日：你凭借出色的表现入选了国家队！新的征程开始了。"
        }));
        setTimeout(() => {
          setState(prev => ({ ...prev, stage: 2, month: 1, ap: 3, showTransition: false, showStageIntro: true }));
        }, 3000);
      } else {
        setState(prev => ({ 
          ...prev, 
          isGameOver: true, 
          gameOverReason: `选拔日：你的能力(${Math.round(state.stats.skill)})或心态(${Math.round(state.stats.mental)})未达标(要求:${threshold.skill}/${threshold.mental})，遗憾落选。` 
        }));
      }
      return;
    }

    // Match Settlement Logic
    const opponentStrength = state.stage * 40 + (state.month * 15);
    const myPower = state.stats.skill * (state.stats.mental / 50);
    const win = myPower > opponentStrength;

    let logMsg = "";
    let sDiff: Partial<Stats> = {};
    let transitionMsg = "";

    if (win) {
      const fameGain = 10 + state.stage * 5;
      const wealthGain = 1000 + state.stage * 2000;
      sDiff = { fame: fameGain, wealth: wealthGain, mental: 5 };
      logMsg = `季度循环赛：胜利。你在积分榜上位列前茅。名声+${fameGain}。`;
      transitionMsg = "这个季度的汗水没有白流，你在赛场上证明了自己。";
    } else {
      sDiff = { mental: -10, fame: -2 };
      logMsg = "季度循环赛：失利。排名下滑，压力倍增。";
      transitionMsg = "失利并不可怕，可怕的是失去斗志。下个季度，一定要赢回来。";
    }

    updateStats(sDiff);
    addLog(logMsg);
    
    setState(prev => ({ 
      ...prev, 
      showTransition: true, 
      transitionText: transitionMsg 
    }));

    setTimeout(() => {
      setState(prev => ({ 
        ...prev, 
        month: prev.month + 1, 
        ap: 3, 
        showTransition: false 
      }));
    }, 2000);
  };

  // --- Stage 0 Initialization ---

  const selectNationality = (n: Nationality) => {
    let s = { ...state.stats };
    if (n === 'JPN') s.skill += 10;
    setState(prev => ({ ...prev, nationality: n, stats: s }));
    setSelectionStep(1);
  };

  const selectBackground = (b: Background) => {
    let s = { ...state.stats };
    if (b === 'ATHLETE') { s.skill += 20; s.fame += 10; }
    if (b === 'WORKER') { s.mental += 20; s.health += 10; }
    if (b === 'RICH') { s.wealth += 50000; s.fame += 5; }
    setState(prev => ({ ...prev, background: b, stats: s }));
    setSelectionStep(2);
  };

  const selectTrait = (t: Trait) => {
    setState(prev => ({ ...prev, trait: t }));
    setSelectionStep(3);
  };

  const selectStyle = (h: Hand, st: Style) => {
    let s = { ...state.stats };
    if (h === 'LEFT') s.fame += 5;
    if (st === 'PENHOLD') s.skill += 15;
    setState(prev => ({ ...prev, hand: h, style: st, stage: 1, showStageIntro: true }));
    addLog("你的职业生涯正式开启。");
  };

  // --- Render Helpers ---

  if (state.isGameOver) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white flex items-center justify-center p-6 font-sans">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full text-center space-y-8"
        >
          <div className="inline-block p-4 border border-[#d4af37]/30 rounded-full bg-[#d4af37]/5">
            <AlertCircle size={48} className="text-[#d4af37]" />
          </div>
          <h1 className="text-4xl font-bold tracking-tighter uppercase italic">落幕</h1>
          <p className="text-white/60 leading-relaxed">{state.gameOverReason}</p>
          <div className="p-6 border border-white/10 rounded-2xl bg-white/5 space-y-4">
            <div className="flex justify-between text-sm">
              <span className="opacity-50 uppercase tracking-widest">最终能力</span>
              <span className="font-mono text-[#d4af37]">{state.stats.skill}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="opacity-50 uppercase tracking-widest">最终名声</span>
              <span className="font-mono text-[#d4af37]">{state.stats.fame}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="opacity-50 uppercase tracking-widest">职业时长</span>
              <span className="font-mono text-[#d4af37]">{state.month} 季度</span>
            </div>
          </div>
          <button 
            onClick={() => window.location.reload()}
            className="w-full py-4 bg-[#d4af37] text-black font-bold rounded-xl hover:bg-[#c4a030] transition-colors uppercase tracking-widest"
          >
            重新投胎
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white font-sans selection:bg-[#d4af37]/30">
      {/* Opening Narrative */}
      <AnimatePresence>
        {state.showIntro && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[300] flex items-center justify-center bg-black p-12 text-center"
          >
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="max-w-2xl space-y-8"
            >
              <div className="text-[#d4af37] text-xs uppercase tracking-[0.4em] font-bold">序章：宿命的球台</div>
              <div className="space-y-6 text-xl font-serif italic leading-relaxed text-white/80">
                <p>乒乓球，直径40毫米，重量2.7克。</p>
                <p>在普通人眼中，它只是一项运动；但在你眼中，它是你对抗平庸、改写命运的唯一武器。</p>
                <p>你即将开启一段充满挑战的职业生涯。从简陋的训练馆到万众瞩目的奥运赛场，每一步抉择都将刻在你的生命里。</p>
                <p>准备好了吗？你的乒乓人生，即将开始。</p>
              </div>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setState(prev => ({ ...prev, showIntro: false }))}
                className="px-12 py-4 border border-[#d4af37] text-[#d4af37] font-bold rounded-full hover:bg-[#d4af37] hover:text-black transition-all uppercase tracking-widest text-xs"
              >
                开启命运
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Bar Stats */}
      {state.stage > 0 && (
        <div className="sticky top-0 z-50 bg-[#0a0a0a]/80 backdrop-blur-md border-bottom border-white/10 px-4 py-3">
          <div className="max-w-2xl mx-auto grid grid-cols-5 gap-2">
            <StatItem icon={Zap} label="能力" value={state.stats.skill} color="text-yellow-400" />
            <StatItem icon={Brain} label="心态" value={state.stats.mental} color="text-blue-400" />
            <StatItem icon={Heart} label="健康" value={state.stats.health} color="text-red-400" />
            <StatItem icon={Coins} label="财富" value={state.stats.wealth} color="text-emerald-400" />
            <StatItem icon={Star} label="名声" value={state.stats.fame} color="text-purple-400" />
          </div>
          <div className="max-w-2xl mx-auto mt-2 flex justify-between items-center px-2">
            <div className="text-[10px] text-white/40 uppercase tracking-widest">
              {STAGE_NAMES[state.stage]} | 第 {state.month} 季度
            </div>
            <div className="text-[10px] text-[#d4af37] uppercase tracking-widest font-bold">
              行动点: {state.ap} / 3
            </div>
          </div>
        </div>
      )}

      {/* Stage Intro Overlay */}
      <AnimatePresence>
        {state.showStageIntro && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[250] bg-black/95 flex items-center justify-center p-8 text-center"
          >
            <div className="max-w-md space-y-8">
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="space-y-6"
              >
                <h2 className="text-2xl font-bold text-[#d4af37] tracking-widest uppercase italic">
                  {STAGE_NAMES[state.stage]}
                </h2>
                <div className="w-12 h-[1px] bg-[#d4af37]/50 mx-auto" />
                <p className="text-white/80 leading-relaxed font-serif italic whitespace-pre-wrap">
                  {STAGE_INTRO_TEXTS[state.stage]}
                </p>
              </motion.div>
              
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setState(prev => ({ ...prev, showStageIntro: false }))}
                className="px-8 py-3 bg-[#d4af37] text-black font-bold rounded-full uppercase tracking-widest text-xs"
              >
                接受挑战
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="max-w-2xl mx-auto p-6 space-y-8 pb-24">
        {/* Intro Screen */}
        <AnimatePresence>
          {state.showIntro && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[300] bg-black flex items-center justify-center p-8 text-center"
            >
              <div className="max-w-md space-y-8">
                <motion.div
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.5 }}
                  className="space-y-4"
                >
                  <h1 className="text-4xl font-bold tracking-tighter text-[#d4af37] italic">宿命的球台</h1>
                  <div className="w-12 h-[1px] bg-[#d4af37]/50 mx-auto" />
                </motion.div>
                
                <motion.p
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 1 }}
                  className="text-white/80 leading-relaxed font-serif italic"
                >
                  乒乓球的直径是40毫米，重量是2.7克。<br/>
                  但在你手中，它承载着整个世界的重量。<br/><br/>
                  你即将开启一段名为“职业球员”的人生。<br/>
                  每一次挥拍，每一次抉择，都在编织你的命运。<br/>
                  是成为划破长空的流星，还是照亮时代的恒星？<br/><br/>
                  球台已经准备好了，你呢？
                </motion.p>

                <motion.button
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 2 }}
                  onClick={() => setState(prev => ({ ...prev, showIntro: false }))}
                  className="px-8 py-3 border border-[#d4af37] text-[#d4af37] rounded-full hover:bg-[#d4af37] hover:text-black transition-all uppercase tracking-widest text-xs font-bold"
                >
                  开启命运
                </motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {state.stage === 0 && (
          <div className="space-y-12 py-12">
            <div className="text-center space-y-4">
              <h1 className="text-5xl font-bold tracking-tighter uppercase italic text-[#d4af37]">乒乓人生</h1>
              <p className="text-white/40 uppercase tracking-[0.2em] text-xs">Ping Pong Life Simulator</p>
            </div>

            <AnimatePresence mode="wait">
              {selectionStep === 0 && (
                <motion.div 
                  key="step0"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="space-y-6"
                >
                  <div className="flex items-center gap-2 text-white/40 uppercase text-[10px] tracking-widest">
                    <Globe size={12} />
                    <span>选择你的出生地</span>
                  </div>
                  <div className="grid gap-4">
                    <ActionCard title="中国 (CN)" description="乒乓王国，这里的空气中都弥漫着竞争的味道。你将获得最顶级的训练资源，但也要面对最残酷的选拔。每一个球台后面都站着十个想取代你的人。" cost="天赋：训练效率极高" onClick={() => selectNationality('CN')} />
                    <ActionCard title="德国 (GER)" description="严谨的职业化体系，科学的康复保障。你在这里学会如何像机器一样精准，并拥有更长的职业寿命。健康是你最宝贵的资产。" cost="天赋：健康损耗降低" onClick={() => selectNationality('GER')} />
                    <ActionCard title="日本 (JPN)" description="少年成名的摇篮，充满灵性的打法。你将在极早的年纪就踏入国际赛场，虽然身体条件略逊，但你的灵气无人能敌。" cost="天赋：初始能力加成" onClick={() => selectNationality('JPN')} />
                  </div>
                </motion.div>
              )}

              {selectionStep === 1 && (
                <motion.div 
                  key="step1"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="space-y-6"
                >
                  <div className="flex items-center gap-2 text-white/40 uppercase text-[10px] tracking-widest">
                    <User size={12} />
                    <span>选择家庭背景</span>
                  </div>
                  <div className="grid gap-4">
                    <ActionCard title="体育世家" description="你的父母曾是国手，你的童年是在训练馆的球台下度过的。你拥有与生俱来的球感和广泛的人脉，起点远超常人。" cost="优势：能力与名声加成" onClick={() => selectBackground('ATHLETE')} />
                    <ActionCard title="普通工薪" description="你没有显赫的背景，只有一颗不服输的心。在简陋的球台上，你磨砺出了钢铁般的意志和强健的体魄，你深知机会来之不易。" cost="优势：心态与健康加成" onClick={() => selectBackground('WORKER')} />
                    <ActionCard title="富二代" description="金钱可以买到最好的器材和私人教练。你不需要为生活发愁，可以全身心地投入到这项运动中，甚至能通过商业运作提升名气。" cost="优势：巨额初始财富" onClick={() => selectBackground('RICH')} />
                  </div>
                </motion.div>
              )}

              {selectionStep === 2 && (
                <motion.div 
                  key="step2"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="space-y-6"
                >
                  <div className="flex items-center gap-2 text-white/40 uppercase text-[10px] tracking-widest">
                    <Activity size={12} />
                    <span>选择性格特点</span>
                  </div>
                  <div className="grid gap-4">
                    <ActionCard title="冷静 (Cool)" description="你像冰块一样冷静。无论比分如何胶着，你的手都不会抖。你擅长在关键时刻寻找对手的破绽，平分时你就是神。" cost="心态稳定, 关键球加成" onClick={() => selectTrait('COOL')} />
                    <ActionCard title="狂热 (Fire)" description="你是一团燃烧的火。当你领先时，你的进攻无可阻挡；但当你落后时，情绪的波动也可能让你瞬间崩盘。你为大场面而生。" cost="爆发力强, 易受波动" onClick={() => selectTrait('FIRE')} />
                  </div>
                </motion.div>
              )}

              {selectionStep === 3 && (
                <motion.div 
                  key="step3"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="space-y-6"
                >
                  <div className="flex items-center gap-2 text-white/40 uppercase text-[10px] tracking-widest">
                    <Sword size={12} />
                    <span>选择身体与流派</span>
                  </div>
                  <div className="grid gap-4">
                    <ActionCard title="右手横板" description="最主流的打法，攻守平衡。你拥有极佳的防守面积和后期潜力，虽然起步平稳，但上限极高，是通往大满贯的康庄大道。" cost="均衡发展" onClick={() => selectStyle('RIGHT', 'SHAKEHAND')} />
                    <ActionCard title="左手横板" description="稀缺的左手打法，天然的线路优势。你会在双打中成为香饽饽，名声的积累速度远超常人，你是赛场上最独特的风景。" cost="优势：名声获取快" onClick={() => selectStyle('LEFT', 'SHAKEHAND')} />
                    <ActionCard title="右手直拍" description="日渐稀缺的艺术打法。前三板进攻如暴风骤雨，极具观赏性。虽然对体能要求极高，但你的爆发力足以让任何对手胆寒。" cost="优势：初始能力极高" onClick={() => selectStyle('RIGHT', 'PENHOLD')} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Stage 1-4: Main Game Loop */}
        {state.stage > 0 && (
          <div className="space-y-8">
            {/* Stage 1 Goal Display */}
            {state.stage === 1 && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 border border-[#d4af37]/30 rounded-xl bg-[#d4af37]/5 space-y-2"
              >
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#d4af37]">国家队选拔倒计时</span>
                  <span className="text-lg font-mono font-bold text-[#d4af37]">{5 - state.month} 季度</span>
                </div>
                <div className="flex justify-between text-[10px] text-white/60 uppercase tracking-widest">
                  <span>入选门槛</span>
                  <span>能力 ≥ {getThreshold().skill} | 心态 ≥ {getThreshold().mental}</span>
                </div>
                <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-[#d4af37] transition-all duration-500" 
                    style={{ width: `${((state.month - 1) / 4) * 100}%` }}
                  />
                </div>
              </motion.div>
            )}

            {/* Transition Overlay */}
            <AnimatePresence>
              {state.showTransition && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-[200] flex items-center justify-center bg-black p-12 text-center"
                >
                  <motion.div
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    className="space-y-6"
                  >
                    <div className="text-[#d4af37] text-xs uppercase tracking-[0.3em] font-bold">时光流转</div>
                    <p className="text-2xl font-serif italic leading-relaxed text-white/90">
                      {state.transitionText}
                    </p>
                    <div className="w-12 h-[1px] bg-[#d4af37]/50 mx-auto" />
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Event Overlay */}
            <AnimatePresence>
              {state.currentEvent && !state.currentEventResult && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm"
                >
                  <div className="max-w-md w-full bg-[#111] border border-[#d4af37]/50 rounded-2xl p-8 space-y-6 shadow-2xl shadow-[#d4af37]/10">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-[#d4af37] uppercase text-[10px] tracking-widest font-bold">
                        <AlertCircle size={14} />
                        <span>突发事件</span>
                      </div>
                      <h3 className="text-2xl font-bold tracking-tight">{state.currentEvent.title}</h3>
                    </div>
                    <p className="text-white/60 leading-relaxed">{state.currentEvent.description}</p>
                    <div className="grid gap-3 pt-4">
                      {state.currentEvent.options.map((opt, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleEventChoice(opt)}
                          className="w-full p-4 border border-white/10 rounded-xl text-left hover:border-[#d4af37] hover:bg-white/5 transition-all group"
                        >
                          <div className="font-bold text-sm group-hover:text-[#d4af37] transition-colors">{opt.label}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}

              {state.currentEventResult && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-black/90 backdrop-blur-md"
                >
                  <div className="max-w-md w-full bg-[#111] border border-[#d4af37]/50 rounded-2xl p-8 space-y-6 shadow-2xl">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-[#d4af37] uppercase text-[10px] tracking-widest font-bold">
                        <Activity size={14} />
                        <span>抉择结果</span>
                      </div>
                      <h3 className="text-xl font-bold tracking-tight">命运的回响</h3>
                    </div>
                    <p className="text-white/80 leading-relaxed italic">"{state.currentEventResult.text}"</p>
                    
                    <div className="grid grid-cols-2 gap-2 pt-4">
                      {Object.entries(state.currentEventResult.diff).map(([key, val]) => (
                        val !== 0 && (
                          <div key={key} className="flex justify-between items-center p-2 border border-white/5 rounded-lg bg-white/5">
                            <span className="text-[10px] uppercase opacity-50">{key}</span>
                            <span className={`font-mono font-bold ${Number(val) > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                              {Number(val) > 0 ? `+${val}` : val}
                            </span>
                          </div>
                        )
                      ))}
                    </div>

                    <button
                      onClick={closeEventResult}
                      className="w-full py-4 bg-[#d4af37] text-black font-bold rounded-xl hover:bg-[#c4a030] transition-colors uppercase tracking-widest text-xs"
                    >
                      继续前进
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Header Info */}
            <div className="flex justify-between items-end border-b border-white/10 pb-4">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-[#d4af37]">{STAGE_NAMES[state.stage]}</h2>
                <p className="text-xs text-white/40 uppercase tracking-widest">{STAGE_GOALS[state.stage]}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-white/40 uppercase tracking-widest mb-1">第 {state.month} 个月</p>
                <div className="flex gap-1">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className={`w-2 h-2 rounded-full ${i < state.ap ? 'bg-[#d4af37]' : 'bg-white/10'}`} />
                  ))}
                </div>
              </div>
            </div>

            {/* Action Panel */}
            <div className="grid gap-4">
              <div className="flex items-center gap-2 text-white/40 uppercase text-[10px] tracking-widest mb-2">
                <Activity size={12} />
                <span>行动面板 (AP: {state.ap})</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <ActionCard 
                  title="基础训练" 
                  description={`磨练基本功，提升稳定性。虽然枯燥，但是一切技术的基石。`} 
                  cost={`能力 +${Math.round(getActionValues('BASIC_TRAIN').skill)}, 健康 ${Math.round(getActionValues('BASIC_TRAIN').health)}, 心态 ${Math.round(getActionValues('BASIC_TRAIN').mental)}`} 
                  disabled={state.ap < 1}
                  onClick={() => handleAction('BASIC_TRAIN')} 
                />
                <ActionCard 
                  title="魔鬼训练" 
                  description={`挑战身体和意志的极限。肌肉在哀鸣，但你的技术在飞跃。`} 
                  cost={`能力 +${Math.round(getActionValues('HARD_TRAIN').skill)}, 健康 ${Math.round(getActionValues('HARD_TRAIN').health)}, 心态 ${Math.round(getActionValues('HARD_TRAIN').mental)}`} 
                  disabled={state.ap < 1}
                  onClick={() => handleAction('HARD_TRAIN')} 
                />
                <ActionCard 
                  title="商业活动" 
                  description={`参加赞助商活动或拍摄广告。名声越高，收益越丰厚。`} 
                  cost={`财富 +${Math.round(getActionValues('COMMERCIAL').wealth)}, 名声 +${Math.round(getActionValues('COMMERCIAL').fame)}`} 
                  disabled={state.ap < 1}
                  onClick={() => handleAction('COMMERCIAL')} 
                />
                <ActionCard 
                  title="心理调节" 
                  description={`在冥想中寻找内心的平静。学会如何与压力共处。`} 
                  cost={`心态 +${Math.round(getActionValues('PSYCHOLOGY').mental)}, 财富 ${Math.round(getActionValues('PSYCHOLOGY').wealth)}`} 
                  disabled={state.ap < 1}
                  onClick={() => handleAction('PSYCHOLOGY')} 
                />
                <ActionCard 
                  title="医疗恢复" 
                  description={`专业的理疗和按摩。你在修复疲惫的身体。`} 
                  cost={`健康 +${Math.round(getActionValues('MEDICAL').health)}, 财富 ${Math.round(getActionValues('MEDICAL').wealth)}`} 
                  disabled={state.ap < 1}
                  onClick={() => handleAction('MEDICAL')} 
                />
                <button
                  disabled={state.ap > 0}
                  onClick={nextMonth}
                  className={`w-full text-center p-4 border rounded-xl transition-all duration-300 flex items-center justify-center gap-2
                    ${state.ap > 0 ? 'border-white/5 text-white/20 cursor-not-allowed' : 'border-[#d4af37] text-[#d4af37] hover:bg-[#d4af37] hover:text-black font-bold'}`}
                >
                  <span>{state.stage === 1 && state.month === 4 ? '进入国家队选拔' : '进入季度结算'}</span>
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>

            {/* Logs */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-white/40 uppercase text-[10px] tracking-widest">
                <Activity size={12} />
                <span>生涯日志</span>
              </div>
              <div className="p-4 border border-white/10 rounded-xl bg-black/40 min-h-[200px] font-mono text-xs space-y-2">
                {state.logs.map((log, i) => (
                  <motion.p 
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className={i === 0 ? 'text-[#d4af37]' : 'text-white/40'}
                  >
                    {`> ${log}`}
                  </motion.p>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer Decoration */}
      <div className="fixed bottom-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-[#d4af37]/30 to-transparent" />
    </div>
  );
}
