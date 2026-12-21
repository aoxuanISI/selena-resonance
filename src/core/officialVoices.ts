import { FGO_VOICE_BANKS, RawFgoVoiceEntry } from './fgoOfficialVoices';
import { FormId } from './types';

export type OfficialVoiceCategory =
  | 'entry'
  | 'greeting'
  | 'affection'
  | 'interact'
  | 'companion'
  | 'combat'
  | 'system';

export type OfficialVoiceTrigger =
  | 'switchIn'
  | 'patHead'
  | 'touchBody'
  | 'affection'
  | 'dragLift'
  | 'instrument'
  | 'rest'
  | 'idle'
  | 'return'
  | 'combat'
  | 'system';

export interface OfficialVoiceLine {
  id: string;
  /** Optional shared raw entry ID so multi-ascension FGO voice banks count accurately once */
  sourceId?: string;
  formId: FormId;
  title: string;
  category: OfficialVoiceCategory;
  trigger: OfficialVoiceTrigger;
  zh: string;
  jp?: string;
  en?: string;
}

export const VOICE_CATEGORY_LABELS: Record<OfficialVoiceCategory, string> = {
  entry: '入场与召唤',
  greeting: '日常问候',
  affection: '好感羁绊',
  interact: '触摸与互动',
  companion: '陪伴与休息',
  combat: '演奏 / 宝具战斗',
  system: '养成与完成',
};

export const OFFICIAL_VA_INFO: Record<FormId, { zh: string; jp: string; en: string; source: string }> = {
  tempest: { zh: '柳知萧', jp: '佐藤聪美', en: 'Judy Lee', source: '库街区官方资料站 · 77条完整原版语音' },
  capriccio: { zh: '柳知萧', jp: '佐藤聪美', en: 'Judy Lee', source: '库街区官方资料站 · 77条完整原版语音' },
  pianissimo: { zh: '柳知萧', jp: '佐藤聪美', en: 'Judy Lee', source: '库街区官方资料站 · 82条完整原版语音' },
  opera: { zh: '柳知萧（人设）', jp: '佐藤聪美（人设）', en: 'Judy Lee', source: '剧情经典台词精选（支持导入自定义音频）' },
  siren: { zh: '柳知萧（剧情）', jp: '佐藤聪美（剧情）', en: 'Judy Lee', source: '隐藏剧情形态代表语录（支持导入自定义音频）' },
  melusine_lancer_1: { zh: '官方日配', jp: '高野麻里佳', en: 'Marika Kouno', source: 'FGO Mooncell · Lancer 一二破官方中日语音' },
  melusine_lancer_2: { zh: '官方日配', jp: '高野麻里佳', en: 'Marika Kouno', source: 'FGO Mooncell · Lancer 一二破官方中日语音' },
  melusine_lancer_3: { zh: '官方日配', jp: '高野麻里佳', en: 'Marika Kouno', source: 'FGO Mooncell · 阿尔比恩三破官方中日语音' },
  melusine_lancer_red: { zh: '官方日配', jp: '高野麻里佳', en: 'Marika Kouno', source: 'FGO Mooncell · 阿尔比恩/赤热偏位官方语音' },
  melusine_ruler_1: { zh: '官方日配', jp: '高野麻里佳', en: 'Marika Kouno', source: 'FGO Mooncell · Ruler 泳装一二破官方语音' },
  melusine_ruler_2: { zh: '官方日配', jp: '高野麻里佳', en: 'Marika Kouno', source: 'FGO Mooncell · Ruler 泳装一二破官方语音' },
  melusine_ruler_3: { zh: '官方日配', jp: '高野麻里佳', en: 'Marika Kouno', source: 'FGO Mooncell · 翁蒂娜三破官方中日语音' },
  draco_beast_1: { zh: '官方日配', jp: '丹下樱', en: 'Sakura Tange', source: 'FGO Mooncell · Beast 幼体一二破官方语音' },
  draco_beast_2: { zh: '官方日配', jp: '丹下樱', en: 'Sakura Tange', source: 'FGO Mooncell · Beast 幼体一二破官方语音' },
  draco_beast_3: { zh: '官方日配', jp: '丹下樱', en: 'Sakura Tange', source: 'FGO Mooncell · 天动说三破成女官方语音' },
  draco_alterego: { zh: '官方日配', jp: '丹下樱', en: 'Sakura Tange', source: 'FGO Arcade / Mooncell · Alter Ego 语音' },
  draco_queen: { zh: '官方日配', jp: '丹下樱', en: 'Sakura Tange', source: 'FGO Mooncell · 隐藏兽王形态官方语音' },
};

function bindFgoBank(formId: FormId, bankKey: keyof typeof FGO_VOICE_BANKS): OfficialVoiceLine[] {
  const entries: RawFgoVoiceEntry[] = FGO_VOICE_BANKS[bankKey] ?? [];
  return entries.map((e) => ({
    ...e,
    id: `${formId}-${e.id}`,
    sourceId: `fgo:${bankKey}:${e.id}`,
    formId,
  }));
}

export const OFFICIAL_VOICE_LINES: Record<FormId, OfficialVoiceLine[]> = {
  "tempest": [
    {
      "id": "tempest-01",
      "formId": "tempest",
      "title": "构造体加入",
      "category": "entry",
      "trigger": "switchIn",
      "zh": "您好。我的名字是赛……赛琳娜",
      "jp": "御機嫌よう。私は、せ、セレーナです。",
      "en": "Hello, my name is Se... Selena..."
    },
    {
      "id": "tempest-02",
      "formId": "tempest",
      "title": "升级",
      "category": "system",
      "trigger": "system",
      "zh": "机体升级……对于现在的我还有必要么？",
      "jp": "機体のレベルアップですか、今の私に必要があるのでしょうか。",
      "en": "Frame upgrades... Do you think I still need them now?"
    },
    {
      "id": "tempest-03",
      "formId": "tempest",
      "title": "晋升",
      "category": "entry",
      "trigger": "switchIn",
      "zh": "晋升……是指成为首席的意思么？",
      "jp": "ランクアップ…コンチェルトマイスターになるということですか。",
      "en": "Promote... Do you mean being the concertmaster?"
    },
    {
      "id": "tempest-04",
      "formId": "tempest",
      "title": "进化",
      "category": "entry",
      "trigger": "switchIn",
      "zh": "无论我最后变成什么样，你都会将我当作赛琳娜么?",
      "jp": "私はどうなったとしても、セレーナとして受け入れてくれますか。",
      "en": "No matter who I turned out to be, will you always regard me as Selena?"
    },
    {
      "id": "tempest-05",
      "formId": "tempest",
      "title": "技能升级",
      "category": "system",
      "trigger": "system",
      "zh": "可以个更加熟稔的演奏乐章了。",
      "jp": "楽章をもっとうまく演奏できるようになったんです。",
      "en": "I can now play the music more proficiently."
    },
    {
      "id": "tempest-06",
      "formId": "tempest",
      "title": "武器装备",
      "category": "system",
      "trigger": "system",
      "zh": "我会用它将暴风雨隔断在你身前。",
      "jp": "これで嵐を止めて見せます。",
      "en": "I'll use it to shield the tempest from you."
    },
    {
      "id": "tempest-07",
      "formId": "tempest",
      "title": "编入队伍",
      "category": "system",
      "trigger": "system",
      "zh": "希望可以和各位一同完成一场完美的演出。",
      "jp": "皆様と一緒にこの舞台を完璧に演出したいのです。",
      "en": "I hope I can put on a perfect performance with all of you."
    },
    {
      "id": "tempest-08",
      "formId": "tempest",
      "title": "设为队长",
      "category": "system",
      "trigger": "system",
      "zh": "由我指挥这场“歌剧”？明白了。",
      "jp": "私はこのオペラの指揮を…？分かりました。",
      "en": "Shall I conduct this \"opera\"? As you wish."
    },
    {
      "id": "tempest-09",
      "formId": "tempest",
      "title": "任务完成",
      "category": "system",
      "trigger": "system",
      "zh": "任务就跟声乐辅导一样重要，不好好完成可不行。",
      "jp": "ミッションは声楽指導と同じくらい重要ですから、ちゃんと達成しないといけません。",
      "en": "The mission is as important as vocal coaching, and you must pay attention."
    },
    {
      "id": "tempest-10",
      "formId": "tempest",
      "title": "日常问候1",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我听见了……暴风雨深处传来的信号。",
      "jp": "聞こえてきます、嵐の奥から合図の音が。",
      "en": "I heard... a signal from the depths of the tempest."
    },
    {
      "id": "tempest-11",
      "formId": "tempest",
      "title": "日常问候2",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "凡是过往，皆是序章[2]……过去的事情，我已经记得不是很清楚了。",
      "jp": "過ぎ去った物事は序幕と同じ、過去のことはもうよく覚えていません。",
      "en": "What's past is prologue—I don't remember the past very clearly."
    },
    {
      "id": "tempest-12",
      "formId": "tempest",
      "title": "日常问候3",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "请不要太过于靠近我，现在的我并不能好好地控制自己。",
      "jp": "あまり近寄らないでください、今の私はまだ自分自身のことをちゃんとコントロールできていないので…",
      "en": "Please don't get too close to me. I can't control myself right now."
    },
    {
      "id": "tempest-13",
      "formId": "tempest",
      "title": "日常问候4",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "谢谢你，让我拥有了躲避风雨的地方……这里就够了，不如说这里才好。",
      "jp": "ありがとうございます。おかげで、嵐から身を守れる場所を見つけることができました。もうこれで十分です。いいえ、ここだからこそ…です。",
      "en": "Thank you for giving me shelter... This is enough. No—this... this is good."
    },
    {
      "id": "tempest-14",
      "formId": "tempest",
      "title": "日常问候5",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "不要再向我絮语了，我已经……是你，刚刚？刚刚……没什么，我只是偶尔会自言自语而已。",
      "jp": "これ以上私に話しかけないでください、私はもう…あなた…？今？今は…あ、いいえ、なんでもありません。たまにこうして独り言を言うことがあるみたいなので、お気になさらないでください。",
      "en": "Don't murmur beside me, I can't bear... Oh, it was you...? Nothing. I just talk to myself sometimes."
    },
    {
      "id": "tempest-15",
      "formId": "tempest",
      "title": "日常问候6",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "怒海呼啸，狂风悲叹，殉难者的嘶鸣…这就是一直萦绕在我耳畔的声音，自那以后，从未断绝。",
      "jp": "海の怒りに風の嘆き、そし殉ずる人の叫び声。この声や音は私の耳に残り響いているんです。あれ以来ずっとです。",
      "en": "The sea roars, the wind sighs, the martyr cries... These sounds have been ringing in my ears ever since."
    },
    {
      "id": "tempest-16",
      "formId": "tempest",
      "title": "日常问候7",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我可否将你比作一个夏日[3]……没什么，只是一段诗歌而已。",
      "jp": "貴方を夏の一日に例えてみましょうか…なんでもありません、ただの独り言です。",
      "en": "Shall I compare thee to a Summers day?... Nothing, but a verse."
    },
    {
      "id": "tempest-17",
      "formId": "tempest",
      "title": "日常问候8",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "只要和你进行意识链接，在我耳畔缭绕不绝的暴雨狂澜就会戛然而止",
      "jp": "貴方と意識接続すれば、ずっと耳に響いている嵐の音が落ち着くような気がするんです。",
      "en": "Once I am connected to you, the sounds of storm and wind ringing in my ears stop suddenly."
    },
    {
      "id": "tempest-18",
      "formId": "tempest",
      "title": "日常问候9",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我做了一个十分漫长的噩梦，在孤独之中徘徊到忘了自己最初的模样，然后我看见了光，我循着光走了很久，最后我看见了你。",
      "jp": "とても長い悪夢を見ていたんです。暗い孤独感に苛まれて、今までの私を忘れてしまった。暫くして差し込んできた一筋の光、その光を辿って歩いて行ったら、あなたに出会ったんです。",
      "en": "I had a long nightmare, wandering in solitude till I forgot what I was like at the beginning. Later I saw the light and followed it for quite a while, then I saw you."
    },
    {
      "id": "tempest-19",
      "formId": "tempest",
      "title": "日常问候10",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我们都是梦中的人物，我们的一生都在酣睡之中……我很担心，现在这样平静的时光也只是一场幻梦。如果这也只是一场梦的话，请让我酣睡得更久一点。",
      "jp": "我々は夢と同じようなものですから、我々の命は眠りから覚めるとともに終わりを告げます。だから、私はとても不安なのです。この穏やかの日々はただの夢ではないかっと…夢だというのなら、どうかこのままずっと夢から覚めないように、長く、深く、眠らせてください。",
      "en": "We are such stuff as dreams are made on; and our little life is rounded with a sleep... I'm worried that this peaceful time is just a dream. If this is just a dream, please let me sleep longer."
    },
    {
      "id": "tempest-20",
      "formId": "tempest",
      "title": "日常问候11",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "如果那个时候，有你在身边的话，我是不是就不用忍耐那么漫长的苦难了?",
      "jp": "もしあの時、あなたがそばにいてくれたのなら、あんな辛いことに耐え続ける必要もなかったのでぢょうか。",
      "en": "If you had been around at that time, would I have had to endure such long suffering?"
    },
    {
      "id": "tempest-21",
      "formId": "tempest",
      "title": "日常问候12",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "希望我祈祷的歌声，能够成为你跨越荆棘时的抚慰。",
      "jp": "どうか、私の祈りの唄声が、困難に挑むあなたの癒しになりますように。",
      "en": "May my song of prayer be a comfort to you as you cross the thorns."
    },
    {
      "id": "tempest-22",
      "formId": "tempest",
      "title": "日常问候13",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "就像是你在暴风雨中呼唤我的名字那样，无论发生什么，我都会无数次呼唤你的名字。",
      "jp": "貴方が嵐の中で私の名前を呼んでくれたように、何かあった時は、私も何度でも貴方の名前を呼びますから。",
      "en": "No matter what happens, I'll call your name a million times just like you call mine in the tempest."
    },
    {
      "id": "tempest-23",
      "formId": "tempest",
      "title": "日常问候14",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "不需要意识链接，我想继续聆听你的呼吸声和心跳声……它们柔软而平和，会让我意识海中的狂岚短暂地停歇下来。",
      "jp": "意識接続の必要はありますん。私はこのままあなたの呼吸の音と心臓の音を聞いていたいのです。柔らかくて穏やかで、私の意識海の中で吹き続けている嵐が落ち着くような気が…するんです。",
      "en": "I want to continue listening to your breathing and heartbeats without M.I.N.D. connection... They are soft and peaceful, and make me pause briefly in the wild haze of M.I.N.D."
    },
    {
      "id": "tempest-24",
      "formId": "tempest",
      "title": "日常问候15",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我无法想象这场战争结束之后，这个世界会变成什么模样，但是我能想象得出，你在那样和平安逸的世界里，我绽放的笑容——我想，这就是我奋战至今的全部意义。",
      "jp": "この戦いが終わった後、世界はどうなっていくのか、想像できません。でも、貴方が平和な穏やかな世界で浮かべる笑顔は想像できます。私はそのために戦っていますから。",
      "en": "I can't picture the world after the war is over. But I can see the smile in your face in that peaceful world. I guess it's all I've been fighting for so far."
    },
    {
      "id": "tempest-25",
      "formId": "tempest",
      "title": "信赖提升1",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "感谢你的慷慨。",
      "jp": "お気遣い、ありがとうございます。",
      "en": "Thank you for your generosity."
    },
    {
      "id": "tempest-26",
      "formId": "tempest",
      "title": "信赖提升2",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "……谢谢？",
      "jp": "どうもありがとうございます。",
      "en": "...Thank you?"
    },
    {
      "id": "tempest-27",
      "formId": "tempest",
      "title": "信赖提升3",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "请不要太靠近我，我现在这幅身躯，可能会给你造成负担。",
      "jp": "あまり近寄らないでください、今のこの体は貴方に迷惑をかけてしまうかもしれないので。",
      "en": "Please don't get too close to me. I may be a burden to you now."
    },
    {
      "id": "tempest-28",
      "formId": "tempest",
      "title": "信赖提升4",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "不必给百合花镀金。",
      "jp": "ユリに金箔を被せないでください。",
      "en": "No need to gild the lily."
    },
    {
      "id": "tempest-29",
      "formId": "tempest",
      "title": "信赖提升5",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "胸口的亮度提高了一点？那是你的错觉……",
      "jp": "胸の光が強くなったですか？気のせいでしょう。",
      "en": "Has the light on my chest got brighter? It must be your imagination..."
    },
    {
      "id": "tempest-30",
      "formId": "tempest",
      "title": "信赖提升6",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "谢谢你的礼物，我会珍惜它的。",
      "jp": "プレゼント、ありがとうございます。大事にします。",
      "en": "Thank you for your gift. I'll cherish it."
    },
    {
      "id": "tempest-31",
      "formId": "tempest",
      "title": "信赖提升7",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "可以靠近一点，只是近一点点，应该不会有什么问题。",
      "jp": "あと、もう少しだけなら、私に近づいてもいいですよ。少しだけなら、平気な気がするんです。",
      "en": "You can get a little closer, just a little bit. It should be fine."
    },
    {
      "id": "tempest-32",
      "formId": "tempest",
      "title": "信赖提升8",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "鸢尾花的另一个名字是伊利斯，暴风雨后的彩虹，谢谢你将彩虹送给了我。",
      "jp": "あやめはアイリスとも呼ばれています。嵐の後の虹のような素敵な贈り物を、ありがとうございます。",
      "en": "Iris, what a beautiful name, just like the rainbow after a tempest. Thank you for giving me the rainbow."
    },
    {
      "id": "tempest-33",
      "formId": "tempest",
      "title": "信赖提升9",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "就跟被解救的爱丽儿一样，因为你，我在痛苦之中窥见了光明。",
      "jp": "貴方に救われたエーリエルのように、私もあなたのおかげで苦しみの中から光を見つけることができたんです。",
      "en": "Like Ariel being rescued, because of you, I saw the light in my pain."
    },
    {
      "id": "tempest-34",
      "formId": "tempest",
      "title": "信赖提升10",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "可以将手收回得慢一点么？是的，我想要和你指尖交汇得更久一些。",
      "jp": "もう少しこのまま手を出しておいてもらってもいいですか？もう少し、指を絡めて…このままで。",
      "en": "Can you leave your hand on mine a little longer? Yes, I want to keep our fingers touching as long as possible."
    },
    {
      "id": "tempest-35",
      "formId": "tempest",
      "title": "信赖提升11",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我绝对不会让你遭受到我曾忍耐的痛苦。",
      "jp": "私が耐えていた苦しみを貴方に味わわせるようなことは絶対にしません。",
      "en": "I will never let you suffer what I ever endured."
    },
    {
      "id": "tempest-36",
      "formId": "tempest",
      "title": "信赖提升12",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "请给我一点时间，现在和你进行意识链接的话，内心反而没有办法平静下来。",
      "jp": "少し時間を頂いても良いでしょうか。今あなたと意識接続すると、逆に、落ち着かなくなってしまうので…",
      "en": "Please give me a second. I'm afraid it won't calm me down if we connect right now."
    },
    {
      "id": "tempest-37",
      "formId": "tempest",
      "title": "信赖提升13",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "你会是我的斐迪南吗？还是说，你是我的伊利斯？[4] [5]",
      "jp": "貴方は、私のフェルディナンドになってくれるでしょうか、それとも、私のアイリスになってくれるのでしょうか。",
      "en": "Would you be my Ferdinand? Or are you my Iris?"
    },
    {
      "id": "tempest-38",
      "formId": "tempest",
      "title": "信赖提升14",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "如果鸢尾花的话，可以帮我将它别在我的鬓发上么？……嗯，发带上面。",
      "jp": "あやめを私の髪に飾ってもらっても良いでしょうか。ええ、ヘアバンドの所に。",
      "en": "If it's an iris, could you pin it to my sideburns? Yeah, above the hairband."
    },
    {
      "id": "tempest-39",
      "formId": "tempest",
      "title": "信赖提升15",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "爱无坦途，我已经准备好和你面临接下来的所有暴风雨。[6]",
      "jp": "本当の愛というものは、決して穏やかな旅路ではありません。あなたと一緒にこれから嵐へ立つ向かっていきましょう。",
      "en": "The course of true love never did run smooth. I'm ready to face all the coming tempests with you."
    },
    {
      "id": "tempest-40",
      "formId": "tempest",
      "title": "信赖提升16",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我可以再提一个要求么？嗯，是，能拥抱一下我么？没什么，我只是想更加直观地感受你的体温，倾听你的心跳而已……它们会让我很平静。",
      "jp": "もう一つ、いいですか…と、抱き締めていただきたいのです。もっと、直接あなたの体温を感じて、あなたの心臓の音を聞かせてほしくて…私を落ち着かせてくれますから。",
      "en": "May I make one more request? Can you... hold me? Nothing, I just want to feel your warmth and listen to your heartbeat... They calm me down."
    },
    {
      "id": "tempest-41",
      "formId": "tempest",
      "title": "空闲1",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "不可以在这种地方睡着。",
      "jp": "こんなところで寝てはいけませんよ。",
      "en": "You can't fall asleep in such a place."
    },
    {
      "id": "tempest-42",
      "formId": "tempest",
      "title": "空闲2",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "去别的地方休息吧，我演奏的声音有点吵闹。",
      "jp": "どこか別のところで休まれるが良いかと、私の演奏は少しうるさいかもしれないので。",
      "en": "Go rest somewhere else. I'm playing the music here. It will bother you."
    },
    {
      "id": "tempest-43",
      "formId": "tempest",
      "title": "空闲3",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "睡着了么？……这样的话，稍微在你的胸口上依偎一下，也不会被发现吧？",
      "jp": "もう眠ってしまいました？なら、こうしてあなたの胸に寄りかかっても気づかれないですよね。",
      "en": "Are you asleep?... In that case, I guess you wouldn't notice if I nestle in your embrace for a while, right?"
    },
    {
      "id": "tempest-44",
      "formId": "tempest",
      "title": "空闲4",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "呼——哈——",
      "jp": "は…は……",
      "en": "(Intimate breathing)"
    },
    {
      "id": "tempest-45",
      "formId": "tempest",
      "title": "空闲5",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "要是时间能凝固在这一刻就好了。",
      "jp": "この瞬間が止まればいいのですが…",
      "en": "If only time could stop in this moment."
    },
    {
      "id": "tempest-46",
      "formId": "tempest",
      "title": "长时链接1",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "唉——",
      "jp": "は…",
      "en": "Sigh—"
    },
    {
      "id": "tempest-47",
      "formId": "tempest",
      "title": "长时链接2",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "你也在发呆吗？",
      "jp": "貴方も、ボーっとしていました？",
      "en": "Were you thinking about something else as well?"
    },
    {
      "id": "tempest-48",
      "formId": "tempest",
      "title": "长时链接3",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "虽然我很想要这样一直和你保持链接，但是长时间和现在的我进行意识链接，会给你的身体造成负担。",
      "jp": "貴方とずっとこうして接続していたいのですが、今の私と長時間意識接続すると、あなたの体に負担がかかってしまいますから。",
      "en": "Although I'd like to keep connecting with you like this, connecting my M.I.N.D. for a long time is a burden on your body."
    },
    {
      "id": "tempest-49",
      "formId": "tempest",
      "title": "长时链接4",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "略感疲惫的话，就休憩片刻吧，我来给你唱一首安眠曲如何？",
      "jp": "疲れを感じたのなら、少し休憩しましょう。安眠できるように歌を歌ってあげましょうか？",
      "en": "If you're feeling a little tired, take a break, and I'll sing you a lullaby."
    },
    {
      "id": "tempest-50",
      "formId": "tempest",
      "title": "长时链接5",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "过来，枕在我的腿上，嗯，就这样静静地……",
      "jp": "どうぞ、私のひざを枕にしてください。…そう、こうやって静かに。",
      "en": "Come and rest on my lap. Well, just like this, quietly..."
    },
    {
      "id": "tempest-51",
      "formId": "tempest",
      "title": "链接接入1",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "对于还是人类之躯的你而言，一直往我这个地方跑并不是什么好事。",
      "jp": "人間の体をしているあなたにとって、長く私のそばにいるというのは、あまり良いことではないを思うのですが。",
      "en": "It's not a good idea for you, as a human being, to keep visiting me."
    },
    {
      "id": "tempest-52",
      "formId": "tempest",
      "title": "链接接入2",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "……嗯？抱歉，刚刚在发呆。",
      "jp": "っえ、ごめんなさい、ボーっとしていました。",
      "en": "... Huh? Sorry, my mind was wandering just now."
    },
    {
      "id": "tempest-53",
      "formId": "tempest",
      "title": "链接接入3",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "是你来了，嗯，我早就听见你的脚步声了。",
      "jp": "やはりあなただったのですね。ええ、貴方の足音が聞こえていたので。",
      "en": "There you are. Well, I heard your footsteps."
    },
    {
      "id": "tempest-54",
      "formId": "tempest",
      "title": "链接接入4",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "看见你，意识海中的暴风雨就会平静下来。",
      "jp": "意識海に吹き荒れる嵐は、貴方を見ると落ち着いていくのです。",
      "en": "Once I see you, the tempest in my M.I.N.D. will calm down."
    },
    {
      "id": "tempest-55",
      "formId": "tempest",
      "title": "链接接入5",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "上次的鸢尾花已经枯萎了，你今天给我带来了新的鸢尾花么？",
      "jp": "この前のあやめは、もう枯れてしまいました。今日はもしかして、新しいあやめを持ってきてくれたのですか？",
      "en": "The last iris has withered. Did you bring me a new one today?"
    },
    {
      "id": "tempest-56",
      "formId": "tempest",
      "title": "链接接入6",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "是，就算有再多的杂音，我也不会错认你的声音。",
      "jp": "ええ、どんなに多くな雑音があったとしても、貴方の声を間違えることは絶対にありません。",
      "en": "Yeah, there's a lot of noise, but I wouldn't mistake your voice."
    },
    {
      "id": "tempest-57",
      "formId": "tempest",
      "title": "链接接入7",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "看见你，不知道为什么，意识海再次掀起了波澜。",
      "jp": "何故か分かりませんが、貴方を見てから、意識海の中がまたざわつき始めたんです。",
      "en": "When I see you, I don't know why, my M.I.N.D. is stirring again."
    },
    {
      "id": "tempest-58",
      "formId": "tempest",
      "title": "链接接入8",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "今天的鸢尾花十分美丽，请你一定要多看她一眼。",
      "jp": "今日のあやめはとても綺麗ですから、ぜひ彼女を見てほしいです。",
      "en": "The iris is stunning today, please take a look at her."
    },
    {
      "id": "tempest-59",
      "formId": "tempest",
      "title": "长时未接入1",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "指挥……在哪里？我不要……一个人呆在这样的地方……",
      "jp": "コンダクターはどこにいらっしゃいますか？一人でこんな場所にいるのは、いやです。",
      "en": "Conductor... where are you? I don't want to... be here alone..."
    },
    {
      "id": "tempest-60",
      "formId": "tempest",
      "title": "摇晃1",
      "category": "interact",
      "trigger": "dragLift",
      "zh": "头发乱了",
      "jp": "髪の毛も乱れてしまいました。",
      "en": "My hair is messed up."
    },
    {
      "id": "tempest-61",
      "formId": "tempest",
      "title": "摇晃2",
      "category": "interact",
      "trigger": "dragLift",
      "zh": "我的裙摆",
      "jp": "私のスカートが…",
      "en": "My skirt..."
    },
    {
      "id": "tempest-62",
      "formId": "tempest",
      "title": "摇晃3",
      "category": "interact",
      "trigger": "dragLift",
      "zh": "啊——，可以握住我的手么？",
      "jp": "手を握って…！",
      "en": "Ah—will you hold my hand?"
    },
    {
      "id": "tempest-63",
      "formId": "tempest",
      "title": "快速点击1",
      "category": "interact",
      "trigger": "patHead",
      "zh": "嗯？",
      "jp": "え？",
      "en": "Huh?"
    },
    {
      "id": "tempest-64",
      "formId": "tempest",
      "title": "快速点击2",
      "category": "interact",
      "trigger": "patHead",
      "zh": "……再停留一会儿，也没有关系。",
      "jp": "もう少しこうしていても、大丈夫です。",
      "en": "...You can stay a little longer. It doesn't matter."
    },
    {
      "id": "tempest-65",
      "formId": "tempest",
      "title": "快速点击3",
      "category": "interact",
      "trigger": "patHead",
      "zh": "可以将手，一直贴在我的脸颊上么？",
      "jp": "手を、私のほほに当ててくれますか？",
      "en": "Put your hand here for a while, will you?"
    },
    {
      "id": "tempest-66",
      "formId": "tempest",
      "title": "活跃度已满",
      "category": "companion",
      "trigger": "rest",
      "zh": "今天已经足够活跃了，现在来休息一下吧。给，这是润喉糖，虽然我已经不再需要它了。",
      "jp": "今日はもう十分活動しましたから、休憩にしましょう。喉飴をどうぞ、私にはもう必要ないものなので。",
      "en": "We have done enough for today, let's take a break. Here, have a cough drop. I don't need them any more, you can have it."
    },
    {
      "id": "tempest-67",
      "formId": "tempest",
      "title": "战斗开始",
      "category": "combat",
      "trigger": "instrument",
      "zh": "慢板，行板，演奏开始。",
      "jp": "アダジオ、アンダンテ、演奏開始。",
      "en": "Adagio, andante, and start."
    },
    {
      "id": "tempest-68",
      "formId": "tempest",
      "title": "战斗1",
      "category": "combat",
      "trigger": "instrument",
      "zh": "序曲开始。",
      "jp": "オーバーキュアを始めましょう。",
      "en": "Overture begins."
    },
    {
      "id": "tempest-69",
      "formId": "tempest",
      "title": "战斗2",
      "category": "combat",
      "trigger": "instrument",
      "zh": "现在是咏叹调的时间。",
      "jp": "アリアの時間です。",
      "en": "It's time for the aria."
    },
    {
      "id": "tempest-70",
      "formId": "tempest",
      "title": "战斗3",
      "category": "combat",
      "trigger": "instrument",
      "zh": "慈悲不是出于勉强。[7]",
      "jp": "慈悲は義務のように強制されるものではありません。",
      "en": "The quality of mercy is not strain'd."
    },
    {
      "id": "tempest-71",
      "formId": "tempest",
      "title": "必杀",
      "category": "combat",
      "trigger": "instrument",
      "zh": "由我献上终曲。",
      "jp": "私がコーダーを捧げてあげましょう。",
      "en": "I hereby present you a final coda."
    },
    {
      "id": "tempest-72",
      "formId": "tempest",
      "title": "受伤",
      "category": "combat",
      "trigger": "instrument",
      "zh": "嗯？！",
      "jp": "っえ？！",
      "en": "Hm?!"
    },
    {
      "id": "tempest-73",
      "formId": "tempest",
      "title": "危险警告",
      "category": "combat",
      "trigger": "instrument",
      "zh": "这种程度、和那时相比——",
      "jp": "たったのこの程度、あの時に比べたら…",
      "en": "Compared to what happened then, this level of threat..."
    },
    {
      "id": "tempest-74",
      "formId": "tempest",
      "title": "力尽",
      "category": "combat",
      "trigger": "instrument",
      "zh": "如果现在不把暴风雨挡住的话……那指挥……",
      "jp": "今すぐ嵐を止めないと、コンダクターは…",
      "en": "If I don't stop the tempest now... Conductor will..."
    },
    {
      "id": "tempest-75",
      "formId": "tempest",
      "title": "助战",
      "category": "combat",
      "trigger": "instrument",
      "zh": "介意和我一同演奏大协奏曲么？",
      "jp": "私と一緒に、コンチェルトグロッソを演奏していただけますか？",
      "en": "Do you mind playing the concerto grosso with me?"
    },
    {
      "id": "tempest-76",
      "formId": "tempest",
      "title": "QTE",
      "category": "combat",
      "trigger": "instrument",
      "zh": "回旋曲的时间到了。",
      "jp": "ロンドの時間です。",
      "en": "It's time for Rondo."
    },
    {
      "id": "tempest-77",
      "formId": "tempest",
      "title": "战斗结束",
      "category": "combat",
      "trigger": "instrument",
      "zh": "这首安魂曲，献给所有在战场上消逝的生命。",
      "jp": "このレクイエムは、戦場に消えてしまったすべての命に捧げる物です。",
      "en": "A requiem for all the lives lost on the battlefield."
    }
  ],
  "capriccio": [
    {
      "id": "capriccio-01",
      "formId": "capriccio",
      "title": "构造体加入",
      "category": "entry",
      "trigger": "switchIn",
      "zh": "你好，我的名字是赛琳娜。请问……我们是否，在哪里见过？",
      "jp": "御機嫌よう、セレーナです。あの、どこかでお会いしてことがありますか？",
      "en": "Nice to meet you. My name is Selena. If I may... have we met before?"
    },
    {
      "id": "capriccio-02",
      "formId": "capriccio",
      "title": "升级",
      "category": "system",
      "trigger": "system",
      "zh": "技术在日益精进，感谢您不吝认可。",
      "jp": "スキルが徐々に上達してきました。認めてくださって、ありがとうございます。",
      "en": "My skills have been improving. Thank you for your unwavering support."
    },
    {
      "id": "capriccio-03",
      "formId": "capriccio",
      "title": "晋升",
      "category": "entry",
      "trigger": "switchIn",
      "zh": "我得到的荣耀已经十分足够了。",
      "jp": "栄光なら、もう十分過ぎるほどいただきました。",
      "en": "I have received more than enough praise."
    },
    {
      "id": "capriccio-04",
      "formId": "capriccio",
      "title": "进化",
      "category": "entry",
      "trigger": "switchIn",
      "zh": "无论变成什么样，我依然是我……是赛琳娜。",
      "jp": "どんな風になったとしても、私は私…セレーナです。",
      "en": "No matter how I look, I am still me... I am still Selena."
    },
    {
      "id": "capriccio-05",
      "formId": "capriccio",
      "title": "技能升级",
      "category": "system",
      "trigger": "system",
      "zh": "距理想中的彩虹又近了一步。",
      "jp": "また一歩理想の虹に近づきました。",
      "en": "I'm one step closer to the rainbow of my dreams."
    },
    {
      "id": "capriccio-06",
      "formId": "capriccio",
      "title": "武器装备",
      "category": "system",
      "trigger": "system",
      "zh": "它将成为我们共面风雨的纽带。",
      "jp": "ともに嵐に立ち向かうための要です。",
      "en": "It will be the bond that sees us through the storm."
    },
    {
      "id": "capriccio-07",
      "formId": "capriccio",
      "title": "编入队伍",
      "category": "system",
      "trigger": "system",
      "zh": "能与各位进行这场演奏，是我的荣幸。",
      "jp": "皆様と一緒に演奏できるとは、光栄です。",
      "en": "It is my honor to perform with you all."
    },
    {
      "id": "capriccio-08",
      "formId": "capriccio",
      "title": "设为队长",
      "category": "system",
      "trigger": "system",
      "zh": "感谢您让我担任这场协奏曲的独奏。",
      "jp": "このコンチェルトのソリストをさせていただき、ありがとうございます。",
      "en": "I appreciate you letting me play as the soloist in this concerto."
    },
    {
      "id": "capriccio-09",
      "formId": "capriccio",
      "title": "任务完成",
      "category": "system",
      "trigger": "system",
      "zh": "每日都不懈练习，正式上场时发音才能流畅自如。",
      "jp": "毎日怠けずに練習することが、本番の時にうまくやれるコツですから。",
      "en": "The performance will only go well if I keep practicing every day."
    },
    {
      "id": "capriccio-10",
      "formId": "capriccio",
      "title": "日常问候1",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "在考古行动中，我拜见过无数旧时代璀璨的光辉。即使它们如今早已蒙尘，在看到它们的那一刻，我依然被天光冲刷。",
      "jp": "考古学の調査をする中で、たくさんの古代の輝きを目にすることができました。埃を被っていましたが、目にした瞬間、まるで天の光の洗礼を受けたかのようでした。",
      "en": "I've seen countless wonders of the past during the many archaeological excavations. Even if only dust remains, I'm still overwhelmed by their light."
    },
    {
      "id": "capriccio-11",
      "formId": "capriccio",
      "title": "日常问候2",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "生命中注定有无数缺陷，我已不再为过去的惆怅而惆怅。",
      "jp": "人生は叶わないことだらけですから、過去を悲しむことは、もうありません。",
      "en": "Lives are fated to be imperfect. I have stopped sighing or weeping for the mournful past."
    },
    {
      "id": "capriccio-12",
      "formId": "capriccio",
      "title": "日常问候3",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "这里有适合练习的地方吗……不，失礼了。我还没做好准备，让人听见未经打磨的笛声。",
      "jp": "ここに、楽器の練習をできる場所はあるでしょうか…いいえ、練習不足の笛の音をお聞かせすることはできないので。",
      "en": "Is there a place for me to practice here...? My apologies, I'm not yet ready to present others with my unpolished flute performance."
    },
    {
      "id": "capriccio-13",
      "formId": "capriccio",
      "title": "日常问候4",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "调查旧艺术品时，我总是遐想过去时代的人们，是如何生活，如何迎来日出日落……那些转瞬即逝的瞬间，就这样凝聚在古物上，被如今的我们捧在手心……这很美，不是吗？",
      "jp": "発掘されたものを見ていると、昔の人々の暮らしぶりや、夜明け、そして、日没を迎える姿を想像してしまうんです。古代の一瞬の出来事が、ここに凝縮されて、現在の私たちの掌に載っている。…美しいでしょう。",
      "en": "When investigating old art works, I always try to imagine how the people in the past lived and breathed, how they welcomed dusks and dawns... All those passing moments eternalized into ancient artifacts that we hold inside our palms... Isn't that beautiful?"
    },
    {
      "id": "capriccio-14",
      "formId": "capriccio",
      "title": "日常问候5",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "潮水退去，砂砾飘荡，人们在角落里低吟……一路走来，这些声音，我都真切地听着。",
      "jp": "潮が引き、砂が舞い上がり、人々が囁く。そうした音を聞きながら、此処まで辿り着いたんです。",
      "en": "The tide recedes as the sand drifts while people hum in the corners... I've been listening to their sounds all this way."
    },
    {
      "id": "capriccio-15",
      "formId": "capriccio",
      "title": "日常问候6",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我钟情于这里，这里能让我躲避那狂风骤雨。但终有一天，我必须再一次直面它。",
      "jp": "私はここが好きです。ここなら、嵐から身を守ることができますから。でも、いつかはまた、嵐に立ち向かわなければなりません。",
      "en": "I like this place. It hides me from the tempest... even though one day I shall face them once more."
    },
    {
      "id": "capriccio-16",
      "formId": "capriccio",
      "title": "日常问候7",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "艺术……是现实吹起的一阵烟，世人眼里落着它净化过的星火。时至今日，我依然追寻着那缕烟。",
      "jp": "芸術とは、現実から生まれる煙です。それによって、世の中の人々の目に浄化された火が点ります。未だに私は、その煙を追いかけているんです。",
      "en": "Art is a smoke raised with the fume of sighs; Being purged, a fire sparkling in humanity's eyes. I'm still searching for that smoke to this day."
    },
    {
      "id": "capriccio-17",
      "formId": "capriccio",
      "title": "日常问候8",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "你是否愿意空出时间，听听我的笛声？在你面前，我或许能吹奏出不同以往的声响。",
      "jp": "私の笛を聞いていただきたいのですが、ご都合はいかがでしょうか。あなたを目の前にすると、今までにない音色を奏でられるような気がして…",
      "en": "Are you willing to take some time to listen to my flute performance? Maybe I can play a new sound before you."
    },
    {
      "id": "capriccio-18",
      "formId": "capriccio",
      "title": "日常问候9",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "指挥，你是否见过鸢尾花盛开的瞬间？就像人们歌颂太阳带来的黎明那般，我也期盼着，能在那样的瞬间，为之献上赞颂。",
      "jp": "コンダクター、満開のあやめを見たことはありますか？太陽が齎す夜明けを人々が讃えるように、私も、その瞬間に讃美歌を捧げたいのです。",
      "en": "Commandant, have you seen the brief moment an iris blooms? I hope I can offer it my praise the same way people praise the fleeting dawn."
    },
    {
      "id": "capriccio-19",
      "formId": "capriccio",
      "title": "日常问候10",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "歌剧，艺术，这些在战场上，或许全无用处。但仅仅是记录那些已故之人的故事，叙述至今，就能给当下的人们以慰藉……仅是如此，就有足够的意义了，对吗？",
      "jp": "オペラ、アート、これらは戦場では全く役に立たないのかもしれません。でも、亡くなった方々の物語を記録して、後の世に伝えるだけでも、その時を生きる人々の慰めになりますから…十分意味があるのではないでしょうか？",
      "en": "Opera and art might not be useful on the battlefield, but recording and retelling stories of the passed is enough to bring people comfort... Isn't that meaningful enough?"
    },
    {
      "id": "capriccio-20",
      "formId": "capriccio",
      "title": "日常问候11",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "要是这场战争终能迎来结束的那天，你会希望看到如何的景象？膏田，堤岸，薮丛，海滨……那些我们不曾见过的地方，我都能与你一起见证。",
      "jp": "この戦いの終わりを迎えることができるのなら、貴方はどんな景色を見たいのですか？膏田、堤防、藪、海浜…見たことのない場所一つ一つをあなたと一緒に、この目で堪能したいと思います。",
      "en": "If there is an end to this war, what would you like to see? Farmlands, riverbanks, groves, seashore... We can go visit all the places we have yet to see together."
    },
    {
      "id": "capriccio-21",
      "formId": "capriccio",
      "title": "日常问候12",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "在你身边，纷扰的黑夜也变成了宁静的清晨。请让这晨曦，持续得再久一些。",
      "jp": "貴方の傍にいれば、落ち着かない夜でも、静かな朝になります。どうか、この朝が、少しでも長く続きますように。",
      "en": "'Tis fresh morning with me when you are by at night. Please let this morning last a little longer."
    },
    {
      "id": "capriccio-22",
      "formId": "capriccio",
      "title": "日常问候13",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "世界乃是一座舞台，台上男女，皆是演员。即使下一刻，我们脚下的舞台就会坍塌，我也愿紧握着你的手，共面那样的灾厄。",
      "jp": "この世の中が全て舞台であり、男も女も皆役者です。例え、次の瞬間にこの舞台が崩れ落ちたとしても、私は貴方の手を強く握って、共に災厄に立ち向かっていきます。",
      "en": "All the world's a stage, and all the men and women merely players. Even if the stage beneath us shall crumble and fall the next second, I would like to hold your hand and face it with you."
    },
    {
      "id": "capriccio-23",
      "formId": "capriccio",
      "title": "日常问候14",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "你的旅途会去往何方？无论是无路可通的大海，还是梦想不及的海滨，我都愿与你一同。",
      "jp": "貴方はどこへ旅立つのでしょう？道のない海でも、夢にも思わない海辺でも、貴方と共に向かいましょう。",
      "en": "Where will your journey lead? Whether it is unpathed waters or undreamed shores, I will stay by your side."
    },
    {
      "id": "capriccio-24",
      "formId": "capriccio",
      "title": "日常问候15",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我一直都走在一条长路上，这条路如此漫长，我甚至已记不清启程时的风景。但我清晰地记得，起点和终点，都有你在。",
      "jp": "私は、長い道のりを歩んできました。最初の一歩を踏み出したの風景さえ思い出せないほど長い道のりです。でも、道の始まりにも、そして終わりにも、貴方がいたことははっきり覚えています。",
      "en": "I've traveled on this road for so long that I don't even remember the views when I started. All I remember is that you were there at the beginning and the end."
    },
    {
      "id": "capriccio-25",
      "formId": "capriccio",
      "title": "信赖提升1",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "感谢您如此慷慨。",
      "jp": "お気遣いどうもありがとうございます。",
      "en": "Thank you for your generosity."
    },
    {
      "id": "capriccio-26",
      "formId": "capriccio",
      "title": "信赖提升2",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "谢谢您。",
      "jp": "ありがとうございます。",
      "en": "Thank you."
    },
    {
      "id": "capriccio-27",
      "formId": "capriccio",
      "title": "信赖提升3",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "这份厚意，是否出自误会？",
      "jp": "これほどのプレゼントを受け取る理由が…私にはないのですが。",
      "en": "The cause of this fair gift in me is wanting."
    },
    {
      "id": "capriccio-28",
      "formId": "capriccio",
      "title": "信赖提升4",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "是研究的素材吗？",
      "jp": "研究用の素材ですか？",
      "en": "Is this material for research?"
    },
    {
      "id": "capriccio-29",
      "formId": "capriccio",
      "title": "信赖提升5",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "在这疲钝的世界里，善行如此闪耀……不，这只是一句台词而已。",
      "jp": "善い行いは、このように穢れた世界を照らす。いいえ、なんでもありません。戯曲の一説です。",
      "en": "So shines a good deed in a weary world... Sorry, it was just a line."
    },
    {
      "id": "capriccio-30",
      "formId": "capriccio",
      "title": "信赖提升6",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "作为回礼，让我为你吹奏一小段卡农如何？",
      "jp": "お礼にカノンを演奏するので、聞いていただけませんか？",
      "en": "How about I play you an excerpt of Canon in return?"
    },
    {
      "id": "capriccio-31",
      "formId": "capriccio",
      "title": "信赖提升7",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我的手指一直在音孔上滑动？这只是……指法练习的一环……",
      "jp": "っえ、笛を指なぞって、何をしているのか、ですか？これが、運指の練習を…少し…",
      "en": "My fingers have been twitching over the flute? It's... just me practicing the finger positions..."
    },
    {
      "id": "capriccio-32",
      "formId": "capriccio",
      "title": "信赖提升8",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "如果我能为你讲解这件物品的历史渊源，你是否会在这里多驻留一阵……？",
      "jp": "この発掘品の由来を説明して差し上げたら、もう少し、ここにいていただけませんか？",
      "en": "Will you stay for a little bit longer if I can explain the history of this piece here?"
    },
    {
      "id": "capriccio-33",
      "formId": "capriccio",
      "title": "信赖提升9",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "你送来的鸢尾花，我都收在一个培养皿里，等着下次去地球时播种。比起在课堂上被拆解，或许还是播撒在大地上，更适合它。",
      "jp": "貴方にいただいたあやめは、全部このシャーレにしまってあるんです。次に地球に行った時に、種を蒔こうと思いまして。授業の実験で使われるより、大地に根を張るほうが、あやめも嬉しいでしょうから。",
      "en": "I've been saving the irises you sent me in a cultivation chamber so that I can plant them the next time I'm on the surface. More fitting for it to grace the earth instead of being dissected in a lecture room."
    },
    {
      "id": "capriccio-34",
      "formId": "capriccio",
      "title": "信赖提升10",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "如此接近你，我反而感到有些不安……我害怕意识海中加快的悸动声，会被你听见。",
      "jp": "こんなに近くにいると、逆に不安になってしまいます。速くなった鼓動が、貴方に聞こえてしまうのではないかと…",
      "en": "I feel nervous being so close to you... I'm afraid that you can hear the rising poundings in my M.I.N.D."
    },
    {
      "id": "capriccio-35",
      "formId": "capriccio",
      "title": "信赖提升11",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我最近作了一首曲子，你是否介意欣赏一二？或许还有点不大成熟，但……我想先将这首曲子与你分享。",
      "jp": "新しい曲を作ったのですが、聞いていただけますか？まだ完成度は高くないですが、貴方に…一番に聞いてほしくて…",
      "en": "I composed a song recently. Would you like to hear it? It's still a work in progress, but... I want to share it with you first."
    },
    {
      "id": "capriccio-36",
      "formId": "capriccio",
      "title": "信赖提升12",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "被你如此馈赠时，我得到的好像远不止一个物件，还有……奇特的声音。",
      "jp": "貴方からプレゼントをいただくと、何だか、言葉までいただけたようで…不思議です。",
      "en": "Whenever you gift me something like this, I always seem to receive something more than just a present... There's a curious sound as well."
    },
    {
      "id": "capriccio-37",
      "formId": "capriccio",
      "title": "信赖提升13",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "嗯……如果以后指挥有机会去地球的这个区域，请务必告诉我，那里有一片我偶然发现的花丛。是的，只有我知道……",
      "jp": "えっと、もしコンダクターが地球のこの辺りに行くことになったら、教えていただけませんか？そこには、私が偶然見つけた小さな花園があって…ええ、私しか知らない場所なんです。",
      "en": "Hmm... Please let me know if you ever visit this region on the surface in the future. There is a flower field that I discovered by chance. Yes, only I know about it..."
    },
    {
      "id": "capriccio-38",
      "formId": "capriccio",
      "title": "信赖提升14",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "你能听见吗？在意识海深处回响的浪潮声……越是触碰你，那声音便越是响亮……越是动听。",
      "jp": "聞こえますか？意識の奥深くに響く波の音が…貴方に触れるほど、大きくて、美しい音になるんです。",
      "en": "Can you hear it? The echoing waves in my M.I.N.D... The more I touch you, the louder it is... the more wonderful it sounds."
    },
    {
      "id": "capriccio-39",
      "formId": "capriccio",
      "title": "信赖提升15",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "艺术能凌驾于造化，造出无机质的生命……只因被赋予了感情，造物竟能变得如此鲜活。谢谢你，能将如此珍贵的生命赠与我。",
      "jp": "芸術は想像を超えて、命無き者に命を与えます。感情を与えられるだけで、想像はとても生き生きとしたものになるのです。尊い命をプレゼントしていただいて、本当にありがとうございます。",
      "en": "In scorn of nature, art gave lifeless life... All of them can come to life when instilled with emotions. Thank you for giving me such a precious life."
    },
    {
      "id": "capriccio-40",
      "formId": "capriccio",
      "title": "信赖提升16",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "可以再注视我久一点吗？一触碰到你的目光，我便仿佛沐浴在那被神火烧沸的清泉中。",
      "jp": "もっと、私を見つめていただけませんか？貴方と目が合う度に、聖なる炎で暖められた泉に入っているような感覚になるんです。",
      "en": "Can you look at me a little bit longer? Meeting your gaze has bathed me in the fountain touched by the holy fire."
    },
    {
      "id": "capriccio-41",
      "formId": "capriccio",
      "title": "空闲1",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "请注意礼仪。",
      "jp": "マナーをお守りください。",
      "en": "Please watch your manners."
    },
    {
      "id": "capriccio-42",
      "formId": "capriccio",
      "title": "空闲2",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "或许我也该研究一下，如何布置剧院氛围，能让听众更加振奋……",
      "jp": "もっと考えるべきなのかもしれません。観客の心をもっと掴むために、劇所の雰囲気をどのように変えるのがいいのか。",
      "en": "Perhaps I can look into how to decorate the theatre so that the audience will get more excited..."
    },
    {
      "id": "capriccio-43",
      "formId": "capriccio",
      "title": "空闲3",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "在这种地方都能放松的你，会不会唱出奇特的梦呓呢……偷听一下，应该没问题吧。",
      "jp": "こんな場所で寛いで、寝言で歌でも歌わないかしら？少しだけ聞いてでも、大丈夫よね。",
      "en": "I wonder if you'll sing something strange in your dream if you can sleep somewhere like this... I suppose it's fine that I listen in."
    },
    {
      "id": "capriccio-44",
      "formId": "capriccio",
      "title": "空闲4",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "睡吧，在我身边。愿酣睡安抚你眼，愿平静安息你心……",
      "jp": "眠りに落ちましょう、私の傍で。貴方の目に眠りが、貴方の胸に安らぎが宿りますように。",
      "en": "Sleep. I'm by your side. May sleep dwell upon thine eyes, peace in thy breast..."
    },
    {
      "id": "capriccio-45",
      "formId": "capriccio",
      "title": "空闲5",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "你的体温，原来是如此温暖吗……",
      "jp": "貴方の体は、こんなにも暖かかったのですね。",
      "en": "So... this is how warm your body is..."
    },
    {
      "id": "capriccio-46",
      "formId": "capriccio",
      "title": "长时链接1",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "嗯……",
      "jp": "うん…",
      "en": "Right..."
    },
    {
      "id": "capriccio-47",
      "formId": "capriccio",
      "title": "长时链接2",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "太长时间的练习会伤害身体，该休息了。",
      "jp": "長く練習し過ぎても良くありませんよ。そろそろ、休憩を取りましょう。",
      "en": "Practicing too long will hurt your body. Time to take a break."
    },
    {
      "id": "capriccio-48",
      "formId": "capriccio",
      "title": "长时链接3",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我能听到你意识的歌唱……它在说，它累了，需要驻足片刻，在宁静的夏夜之梦中……",
      "jp": "貴方の心の唄が聞こえてきます。疲れたので、少し休憩をしなければっと…静かな真夏の夜の夢の中で。",
      "en": "I can hear your mind singing... It's saying it's getting tired, and it needs to rest... in a quiet midsummer night's dream..."
    },
    {
      "id": "capriccio-49",
      "formId": "capriccio",
      "title": "长时链接4",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "你看起来已经疲惫不堪了，我可否，邀你一同进入梦乡？",
      "jp": "大分お疲れのようですね。私と一緒に、夢の世界に帰りませんか？",
      "en": "You look tired. Can I invite you to rest with me?"
    },
    {
      "id": "capriccio-50",
      "formId": "capriccio",
      "title": "长时链接5",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "让我为你道声晚安吧。晚安，晚安，愿恬静的安息，能降临到你我两人的心头。",
      "jp": "おやすみなさいって言わせてください。おやすみ、おやすみ。静かな休息が貴方と私に訪れますように。",
      "en": "Let me wish you a good night. Good night, good night. As sweet repose and rest come to thy heart, as that within my breast."
    },
    {
      "id": "capriccio-51",
      "formId": "capriccio",
      "title": "链接接入1",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "……啊，早上好。",
      "jp": "あ…おはようございます。",
      "en": "...Ah. Good morning."
    },
    {
      "id": "capriccio-52",
      "formId": "capriccio",
      "title": "链接接入2",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "指挥。",
      "jp": "コンダクター。",
      "en": "Conductor."
    },
    {
      "id": "capriccio-53",
      "formId": "capriccio",
      "title": "链接接入3",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "指挥，你来了。嗯，你走路时，衣服摩擦的节律很特别，我不会错认。",
      "jp": "コンダクター、来てくださったのですね。ええ、歩く時の衣擦れのリズムが独特ですから、間違えることはありません。",
      "en": "You're here, Conductor. Of course I realize it's you. It's hard to mistake the unique rhythm your clothes make when you walk."
    },
    {
      "id": "capriccio-54",
      "formId": "capriccio",
      "title": "链接接入4",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "看见你，我好像就能闻到花的香味……我肩上这朵？不，这只是个装饰……",
      "jp": "貴方を見つめるたびに、花の香りがするような気がするんです。…私の肩にある花、ですか？いいえ、これはただの飾りで…",
      "en": "I feel like I can smell the scent of flowers when I see you... The one on my shoulder? No, that one is just an ornament."
    },
    {
      "id": "capriccio-55",
      "formId": "capriccio",
      "title": "链接接入5",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "早安，嗯……请问你是否有时间，与我演奏一首奏鸣曲？",
      "jp": "おはようございます。その、いま、お時間はありますか？良かったら、私と一緒にソナタを一曲演奏しませんか？",
      "en": "Good morning. Umm... May I take some of your time for a sonata with me?"
    },
    {
      "id": "capriccio-56",
      "formId": "capriccio",
      "title": "链接接入6",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "哼嗯……啊，指挥，抱歉，我在思考新的曲段……是的，是想之后……给你听的。",
      "jp": "♪ーーっあ、コンダクター、ございます、新曲のメロディーを考えていて…もしよかったら、後で聞いていただけますか？",
      "en": "Hmm-hmm... Oh, Conductor, my apologies. I was coming up with a new melody... Right, I was hoping that... you'd listen to it later."
    },
    {
      "id": "capriccio-57",
      "formId": "capriccio",
      "title": "链接接入7",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我喜欢这里，也愿意在此消磨时光……有你在的地方，就是我的亚登森林。",
      "jp": "私はこの場所が大好きで、ずっと居たいなっと思っています。貴方がいる場所が、私にとってのアーデンの森ですから。",
      "en": "I like this place and could willingly waste my time in it... Anywhere with you is the Forest of Arden to me."
    },
    {
      "id": "capriccio-58",
      "formId": "capriccio",
      "title": "链接接入8",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "你在这里，就已经备齐了让鸢尾花绽放的所有条件。你愿意多看看她盛开的样子吗？",
      "jp": "貴方のおかげで、あやめが咲く条件がすべて揃いました。満開の様子をもっと見てみたいと思いませんか？",
      "en": "You are everything advantageous to the iris. Will you take another look at how she blooms?"
    },
    {
      "id": "capriccio-59",
      "formId": "capriccio",
      "title": "长时未接入1",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "指挥……指挥……我终于能听见你的声音了，请不要留我在寂静中……",
      "jp": "コンダクター、コンダクター…やっと貴方の声が聞こえてきました。どうか、私を静寂の中に置いていかないでください…",
      "en": "Conductor... Conductor... I can finally hear your voice. Please don't leave me alone in the silence..."
    },
    {
      "id": "capriccio-60",
      "formId": "capriccio",
      "title": "摇晃1",
      "category": "interact",
      "trigger": "dragLift",
      "zh": "呀……",
      "jp": "っお…",
      "en": "Ah..."
    },
    {
      "id": "capriccio-61",
      "formId": "capriccio",
      "title": "摇晃2",
      "category": "interact",
      "trigger": "dragLift",
      "zh": "得保护好……！",
      "jp": "…しっかり守らないと！",
      "en": "I have to protect...!"
    },
    {
      "id": "capriccio-62",
      "formId": "capriccio",
      "title": "摇晃3",
      "category": "interact",
      "trigger": "dragLift",
      "zh": "风雨要来了，请抱紧我……",
      "jp": "嵐がやってきます。どうか抱き締めてください。",
      "en": "A storm is coming. Please hold on to me..."
    },
    {
      "id": "capriccio-63",
      "formId": "capriccio",
      "title": "快速点击1",
      "category": "interact",
      "trigger": "patHead",
      "zh": "可以，再多这样一会儿吗……？",
      "jp": "もう少しこうしていても、いいですか？",
      "en": "Can we stay like this for a little bit longer...?"
    },
    {
      "id": "capriccio-64",
      "formId": "capriccio",
      "title": "快速点击2",
      "category": "interact",
      "trigger": "patHead",
      "zh": "这时候，我该……如何回应？",
      "jp": "この場合、私はどうすればいいのでしょうか？",
      "en": "How... should I respond now?"
    },
    {
      "id": "capriccio-65",
      "formId": "capriccio",
      "title": "快速点击3",
      "category": "interact",
      "trigger": "patHead",
      "zh": "你触碰我的每个地方，仿佛都要开出花朵来……",
      "jp": "貴方に触れられた場所に、花が咲くかのよう…",
      "en": "Everywhere you touch me, a flower seems to bloom..."
    },
    {
      "id": "capriccio-66",
      "formId": "capriccio",
      "title": "活跃度已满",
      "category": "companion",
      "trigger": "rest",
      "zh": "今天已经做得非常好了，可以惬意地放松一下……一起跳支舞如何？",
      "jp": "今日は本当によくできましたね。もっとリラックスしていてもいいと思いますが、一緒にダンスを踊りましょうか？",
      "en": "You've done well today. You can relax and take a break now... How about a dance with me?"
    },
    {
      "id": "capriccio-67",
      "formId": "capriccio",
      "title": "战斗开始",
      "category": "combat",
      "trigger": "instrument",
      "zh": "准备就绪，开始序曲。",
      "jp": "準備完了、オーバーキュアが始まります。",
      "en": "Everything's ready. The overture begins."
    },
    {
      "id": "capriccio-68",
      "formId": "capriccio",
      "title": "战斗1",
      "category": "combat",
      "trigger": "instrument",
      "zh": "展开部，起。",
      "jp": "展開部です。",
      "en": "Next is development."
    },
    {
      "id": "capriccio-69",
      "formId": "capriccio",
      "title": "战斗2",
      "category": "combat",
      "trigger": "instrument",
      "zh": "开始幻想曲。",
      "jp": "ファンタジアが始まります。",
      "en": "The fantasia begins."
    },
    {
      "id": "capriccio-70",
      "formId": "capriccio",
      "title": "战斗3",
      "category": "combat",
      "trigger": "instrument",
      "zh": "该到小步舞曲了。",
      "jp": "メヌエットの時間です。",
      "en": "It's time for a minuet."
    },
    {
      "id": "capriccio-71",
      "formId": "capriccio",
      "title": "必杀",
      "category": "combat",
      "trigger": "instrument",
      "zh": "感谢您欣赏华彩乐段。",
      "jp": "カデンツァ、ご清聴ありがとうございました。",
      "en": "Thank you for appreciating the cadenza."
    },
    {
      "id": "capriccio-72",
      "formId": "capriccio",
      "title": "受伤",
      "category": "combat",
      "trigger": "instrument",
      "zh": "呃……",
      "jp": "っう…",
      "en": "Uh..."
    },
    {
      "id": "capriccio-73",
      "formId": "capriccio",
      "title": "危险警告",
      "category": "combat",
      "trigger": "instrument",
      "zh": "就算错音，也必须完成演奏……",
      "jp": "間違った音を出してしまっても、最後まで演奏しなければなりません。",
      "en": "I have to finish the performance even if I play out of tune..."
    },
    {
      "id": "capriccio-74",
      "formId": "capriccio",
      "title": "力尽",
      "category": "combat",
      "trigger": "instrument",
      "zh": "指挥，你在哪……我听不见，你的声音……",
      "jp": "コンダクター、何処へいらっしゃいますか…貴方の声が、聞こえません…",
      "en": "Conductor, where are you... I can't hear your voice..."
    },
    {
      "id": "capriccio-75",
      "formId": "capriccio",
      "title": "助战",
      "category": "combat",
      "trigger": "instrument",
      "zh": "呼啸吧。",
      "jp": "ジェットホイッスルといきましょう。",
      "en": "What kind of chorus do you like?"
    },
    {
      "id": "capriccio-76",
      "formId": "capriccio",
      "title": "QTE语音",
      "category": "combat",
      "trigger": "instrument",
      "zh": "你喜欢怎样的和声呢？",
      "jp": "どんなハーモニーがお好きですか？",
      "en": "Howl."
    },
    {
      "id": "capriccio-77",
      "formId": "capriccio",
      "title": "战斗结束",
      "category": "combat",
      "trigger": "instrument",
      "zh": "愿此曲，响彻在我们共同期许的明天。",
      "jp": "この余韻が、戦場で苦しむ魂の癒しになりますように。",
      "en": "I hope the music lingers and comforts the broken souls on this battlefield."
    }
  ],
  "pianissimo": [
    {
      "id": "pianissimo-01",
      "formId": "pianissimo",
      "title": "构造体加入",
      "category": "entry",
      "trigger": "switchIn",
      "zh": "我向时间许愿，只期待有朝一日能隔着樊篱再看你一眼，却不敢妄想，还能有再次并肩的这天……好久不见，指挥。我是赛琳娜，也是你的伊利斯。"
    },
    {
      "id": "pianissimo-02",
      "formId": "pianissimo",
      "title": "升级",
      "category": "system",
      "trigger": "system",
      "zh": "是行进的旋律。"
    },
    {
      "id": "pianissimo-03",
      "formId": "pianissimo",
      "title": "晋升",
      "category": "entry",
      "trigger": "switchIn",
      "zh": "你的赞美远胜奖彰。"
    },
    {
      "id": "pianissimo-04",
      "formId": "pianissimo",
      "title": "进化",
      "category": "entry",
      "trigger": "switchIn",
      "zh": "随音符流淌向前。"
    },
    {
      "id": "pianissimo-05",
      "formId": "pianissimo",
      "title": "技能升级",
      "category": "system",
      "trigger": "system",
      "zh": "我好像听见了，更动人的曲调。"
    },
    {
      "id": "pianissimo-06",
      "formId": "pianissimo",
      "title": "武器装备",
      "category": "system",
      "trigger": "system",
      "zh": "它会演绎你我相伴的每一个朝夕。"
    },
    {
      "id": "pianissimo-07",
      "formId": "pianissimo",
      "title": "编入队伍",
      "category": "system",
      "trigger": "system",
      "zh": "很荣幸能为各位协奏。"
    },
    {
      "id": "pianissimo-08",
      "formId": "pianissimo",
      "title": "设为队长",
      "category": "system",
      "trigger": "system",
      "zh": "希望你们能喜欢我领奏的节拍。"
    },
    {
      "id": "pianissimo-09",
      "formId": "pianissimo",
      "title": "任务完成",
      "category": "system",
      "trigger": "system",
      "zh": "感谢各位的莅临，本次演出完满结束，期待再会。"
    },
    {
      "id": "pianissimo-10",
      "formId": "pianissimo",
      "title": "日常问候1",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "或许是一种认知上的相似与灵魂上的共感，才让你觉得我们之间如此熟悉。"
    },
    {
      "id": "pianissimo-11",
      "formId": "pianissimo",
      "title": "日常问候2",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "无须担心，我所面对的，不及先行者们遭遇的万一。相反，我很高兴，因为我不再是台下揣测真实的编剧，而是能与你们并肩的战友。"
    },
    {
      "id": "pianissimo-12",
      "formId": "pianissimo",
      "title": "日常问候3",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "人们总是寄希望于“完成一些事情”，期盼以此为节点，结束某些苦难。而实际上，生活本身就是一场漫长的旅途，好与不好如影随形。节点不过只是月台，可以休憩，却不能停驻。"
    },
    {
      "id": "pianissimo-13",
      "formId": "pianissimo",
      "title": "日常问候4",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "命运从未有过怜悯，奔向理想的长夜没有尽期。我也曾因现实的重压惶悚。直到我见到了理想本身，得到了为之拼搏的勇气。"
    },
    {
      "id": "pianissimo-14",
      "formId": "pianissimo",
      "title": "日常问候5",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我曾经劝慰自己，人始终孤独，接纳这个的过程很难，我以为自己应当早已习惯，可在回望时看见灯塔才明白，原来有光伴着我，从未离开。"
    },
    {
      "id": "pianissimo-15",
      "formId": "pianissimo",
      "title": "日常问候6",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "没有人会觉得自己在做错误的事情，她也在践行自己的信念，“胜败”无法动摇斗争者的意志，所以才需要更加拼命地去证明……"
    },
    {
      "id": "pianissimo-16",
      "formId": "pianissimo",
      "title": "日常问候7",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "人唯一无法舍弃的，就是被他者理解的渴望，所以我们才会在相遇相识后，如此欣喜。"
    },
    {
      "id": "pianissimo-17",
      "formId": "pianissimo",
      "title": "日常问候8",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "不论后继的夜色温软或是冷寂，黄昏总是令人不安。但更令人不安的，是那抹余晖的消逝。它意味着尘世不再有天光庇佑，人们只能以身相抵，举火前行。"
    },
    {
      "id": "pianissimo-18",
      "formId": "pianissimo",
      "title": "日常问候9",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "历史的光影模糊了遥远的记忆，我就此失去了世界，它的狰狞刺痛了我，本以为需要一直忍耐。直到世界影绰地还予了一点温柔。风还是原来的风，你还是原来的你。"
    },
    {
      "id": "pianissimo-19",
      "formId": "pianissimo",
      "title": "日常问候10",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我并不讨厌相顾无言的感觉，因为我想和你这样虚度时光，连着慵懒与恬静一同浪费在每一个傍晚或清晨。"
    },
    {
      "id": "pianissimo-20",
      "formId": "pianissimo",
      "title": "日常问候11",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "这个世界总是变化的很快，雅致的，急躁的，激昂的，哀沉的……太多调子混在了一起，使得耳畔的回音杂乱无序。但还好，你始终如一。"
    },
    {
      "id": "pianissimo-21",
      "formId": "pianissimo",
      "title": "日常问候12",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "感性是难以分享，不具体，无规律的触动。我无法向他人阐释灵感在胸腔萌发的过程，它们又是如何组成这样的旋律或文字。亦如我难以表述，为什么每次见到你，都会感觉有花朵在胸腔中绽放。"
    },
    {
      "id": "pianissimo-22",
      "formId": "pianissimo",
      "title": "日常问候13",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "舞台上的音律大都抑扬顿挫，完美无瑕。但偶有磕绊和杂音的演奏才更让人感到亲切。我想当你偶然的不谐，略带期许的停顿，不自觉慌张的谬误。"
    },
    {
      "id": "pianissimo-23",
      "formId": "pianissimo",
      "title": "日常问候14",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "每当我不知该如何编写下一个音符，就会尝试勾勒你的情绪。而后光和景，人与事都会联袂来到眼前，它们的意蕴是那样的饱满，向我倾诉比我还我的你。"
    },
    {
      "id": "pianissimo-24",
      "formId": "pianissimo",
      "title": "日常问候15",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我用眼看，用耳听，用心依，力求每封信的笺封墨上，字里行间，都能清楚表述我此刻的心迹。它们是我藏在话里的话，诗里的诗。"
    },
    {
      "id": "pianissimo-25",
      "formId": "pianissimo",
      "title": "信赖提升1",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "不妨将我看做一个久别重逢的故友。"
    },
    {
      "id": "pianissimo-26",
      "formId": "pianissimo",
      "title": "信赖提升2",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "从容或许源自悸动已久后的习惯。"
    },
    {
      "id": "pianissimo-27",
      "formId": "pianissimo",
      "title": "信赖提升3",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "熟悉不会让我们乏味彼此，我似乎总不如明天的自己了解你。"
    },
    {
      "id": "pianissimo-28",
      "formId": "pianissimo",
      "title": "信赖提升4",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "慢一点也可以，请更多考虑自己。"
    },
    {
      "id": "pianissimo-29",
      "formId": "pianissimo",
      "title": "信赖提升5",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "你是我欢愉的原因，也是我低落的理由。"
    },
    {
      "id": "pianissimo-30",
      "formId": "pianissimo",
      "title": "信赖提升6",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "生活一切照旧，但与你有关的话题似乎已经成为了我的天然语言。"
    },
    {
      "id": "pianissimo-31",
      "formId": "pianissimo",
      "title": "信赖提升7",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "你让那些美好的意象都变得有形，进而占据我的全部，最后将我吞没，待沉溺时又还以自由。"
    },
    {
      "id": "pianissimo-32",
      "formId": "pianissimo",
      "title": "信赖提升8",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "其实我已经记不清那个瞬间的事情了，有过遮掩，也试过克制……毕竟我们还隔着纸张，怎么能那么草率？可等回过神来，我好像已经拉不住自己了。"
    },
    {
      "id": "pianissimo-33",
      "formId": "pianissimo",
      "title": "信赖提升9",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "就像从前那样……感觉真好。"
    },
    {
      "id": "pianissimo-34",
      "formId": "pianissimo",
      "title": "信赖提升10",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "也请给我一点回礼的空间，希望这首曲子不会让你讨厌。"
    },
    {
      "id": "pianissimo-35",
      "formId": "pianissimo",
      "title": "信赖提升11",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "凋零了也没有关系，一朵花没落不了整个春天。"
    },
    {
      "id": "pianissimo-36",
      "formId": "pianissimo",
      "title": "信赖提升12",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我在想，总是馈赠他人的你，自己需要的，是什么呢？"
    },
    {
      "id": "pianissimo-37",
      "formId": "pianissimo",
      "title": "信赖提升13",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "不知不觉，身边都是你送的东西了。"
    },
    {
      "id": "pianissimo-38",
      "formId": "pianissimo",
      "title": "信赖提升14",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "比起它本身，你准备付出的心意，更让我开心。"
    },
    {
      "id": "pianissimo-39",
      "formId": "pianissimo",
      "title": "信赖提升15",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "可以换一个礼物吗？比如……你的一点点时间。"
    },
    {
      "id": "pianissimo-40",
      "formId": "pianissimo",
      "title": "信赖提升16",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "时光啊，任凭你如何风吹雨打，在我的诗歌中 ，我的爱友将永葆芳华。"
    },
    {
      "id": "pianissimo-41",
      "formId": "pianissimo",
      "title": "空闲1",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "（哼歌）"
    },
    {
      "id": "pianissimo-42",
      "formId": "pianissimo",
      "title": "空闲2",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "什么都不想做的话，要一起看点什么吗？"
    },
    {
      "id": "pianissimo-43",
      "formId": "pianissimo",
      "title": "空闲3",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "空荡荡的间奏，让原本愉快的演出，也难熬了起来。"
    },
    {
      "id": "pianissimo-44",
      "formId": "pianissimo",
      "title": "空闲4",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我并不会因为冷落而不快，只是有点小小地紧张，让你出神的，是我吗？"
    },
    {
      "id": "pianissimo-45",
      "formId": "pianissimo",
      "title": "空闲5",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "初见乍惊欢，久处亦怦然……即使无事可做，你的呼吸和心跳也圈着我，不想分神。"
    },
    {
      "id": "pianissimo-46",
      "formId": "pianissimo",
      "title": "长时链接1",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "要站起来活动一下吗？我们一起四处走走吧。"
    },
    {
      "id": "pianissimo-47",
      "formId": "pianissimo",
      "title": "长时链接2",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "即使再悦耳的旋律，循环久了也会让人疲惫，你该休息了。"
    },
    {
      "id": "pianissimo-48",
      "formId": "pianissimo",
      "title": "长时链接3",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我准备了一点花茶，工作是做不完的，让我们离开现实，小憩一下，聊聊其他有趣的话题吧……你知道吗？艺术协会那边新谱了一首曲子……"
    },
    {
      "id": "pianissimo-49",
      "formId": "pianissimo",
      "title": "长时链接4",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "睡着了吗……啊……你的梦呓里，有我的名字……"
    },
    {
      "id": "pianissimo-50",
      "formId": "pianissimo",
      "title": "长时链接5",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我喜欢与你相伴的感觉，每分每秒都不会觉得厌倦。我担心的是你在勉强自己，我能看到你眼底的疲倦……指挥，去休息吧，我不会走的，我就在这里，一直等你。"
    },
    {
      "id": "pianissimo-51",
      "formId": "pianissimo",
      "title": "链接接入1",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "没有发生特别的事情，微笑只是因为，等到了刚才为止还在期待的画面。"
    },
    {
      "id": "pianissimo-52",
      "formId": "pianissimo",
      "title": "链接接入2",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我见过许多清晨的光景，但没有哪个比现在更让我期待一天将会如何度过。"
    },
    {
      "id": "pianissimo-53",
      "formId": "pianissimo",
      "title": "链接接入3",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "早安，指挥，你今天的心情是一首怎样的曲子？"
    },
    {
      "id": "pianissimo-54",
      "formId": "pianissimo",
      "title": "链接接入4",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "先前我准备了许多腹稿，但一相见，便觉得什么都多余了。"
    },
    {
      "id": "pianissimo-55",
      "formId": "pianissimo",
      "title": "链接接入5",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "或许我们可以换一个招呼的方式，用舞步迎接今日的白昼。"
    },
    {
      "id": "pianissimo-56",
      "formId": "pianissimo",
      "title": "链接接入6",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "每次相见，我心间奏响的曲调都不尽相同，但所有旋律的主题都是欢悦。"
    },
    {
      "id": "pianissimo-57",
      "formId": "pianissimo",
      "title": "链接接入7",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我在尝试写一首当下的诗，要有你的眉眼，你的声音，还有你的气息。最重要的是，我们在诗里也会相见。"
    },
    {
      "id": "pianissimo-58",
      "formId": "pianissimo",
      "title": "链接接入8",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "请替我向玫瑰捎句话，告诉她，绽放原来是件不必等待的事，我已见到了我的花期。"
    },
    {
      "id": "pianissimo-59",
      "formId": "pianissimo",
      "title": "长时未接入1",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "指挥……指挥……请不要再，不告而别……"
    },
    {
      "id": "pianissimo-60",
      "formId": "pianissimo",
      "title": "摇晃1",
      "category": "interact",
      "trigger": "dragLift",
      "zh": "嗯……？你在喊我吗？指挥。"
    },
    {
      "id": "pianissimo-61",
      "formId": "pianissimo",
      "title": "摇晃2",
      "category": "interact",
      "trigger": "dragLift",
      "zh": "真少见，你不太正经的样子。"
    },
    {
      "id": "pianissimo-62",
      "formId": "pianissimo",
      "title": "摇晃3",
      "category": "interact",
      "trigger": "dragLift",
      "zh": "（哼歌）"
    },
    {
      "id": "pianissimo-63",
      "formId": "pianissimo",
      "title": "快速点击1",
      "category": "interact",
      "trigger": "patHead",
      "zh": "唔……我也可以这样碰你吗？嘻……"
    },
    {
      "id": "pianissimo-64",
      "formId": "pianissimo",
      "title": "快速点击2",
      "category": "interact",
      "trigger": "patHead",
      "zh": "指挥，你想听见怎样的音符呢？"
    },
    {
      "id": "pianissimo-65",
      "formId": "pianissimo",
      "title": "快速点击3",
      "category": "interact",
      "trigger": "patHead",
      "zh": "啊……抱歉，一直看着你，有些出神。"
    },
    {
      "id": "pianissimo-66",
      "formId": "pianissimo",
      "title": "活跃度已满",
      "category": "companion",
      "trigger": "rest",
      "zh": "已经没有待奏的曲目了，要一起做点别的事情吗？"
    },
    {
      "id": "pianissimo-67",
      "formId": "pianissimo",
      "title": "战斗开始",
      "category": "combat",
      "trigger": "instrument",
      "zh": "请听，为您奉上的前奏曲。"
    },
    {
      "id": "pianissimo-68",
      "formId": "pianissimo",
      "title": "战斗1",
      "category": "combat",
      "trigger": "instrument",
      "zh": "致晨晖与朝露。"
    },
    {
      "id": "pianissimo-69",
      "formId": "pianissimo",
      "title": "战斗2",
      "category": "combat",
      "trigger": "instrument",
      "zh": "向飞鸟和流霞。"
    },
    {
      "id": "pianissimo-70",
      "formId": "pianissimo",
      "title": "战斗3",
      "category": "combat",
      "trigger": "instrument",
      "zh": "予繁星以此曲。"
    },
    {
      "id": "pianissimo-71",
      "formId": "pianissimo",
      "title": "战斗4",
      "category": "combat",
      "trigger": "instrument",
      "zh": "点缀一些转调。"
    },
    {
      "id": "pianissimo-72",
      "formId": "pianissimo",
      "title": "战斗5",
      "category": "combat",
      "trigger": "instrument",
      "zh": "即兴的余音。"
    },
    {
      "id": "pianissimo-73",
      "formId": "pianissimo",
      "title": "战斗6",
      "category": "combat",
      "trigger": "instrument",
      "zh": "律调，盛放。"
    },
    {
      "id": "pianissimo-74",
      "formId": "pianissimo",
      "title": "必杀1",
      "category": "combat",
      "trigger": "instrument",
      "zh": "序曲已了，该进入正篇了。"
    },
    {
      "id": "pianissimo-75",
      "formId": "pianissimo",
      "title": "必杀2",
      "category": "combat",
      "trigger": "instrument",
      "zh": "凛傲的怒放！"
    },
    {
      "id": "pianissimo-76",
      "formId": "pianissimo",
      "title": "必杀3",
      "category": "combat",
      "trigger": "instrument",
      "zh": "谢幕的终章"
    },
    {
      "id": "pianissimo-77",
      "formId": "pianissimo",
      "title": "受伤",
      "category": "combat",
      "trigger": "instrument",
      "zh": "走音了，看来还不熟练……"
    },
    {
      "id": "pianissimo-78",
      "formId": "pianissimo",
      "title": "危险警告",
      "category": "combat",
      "trigger": "instrument",
      "zh": "至少得完成……自己的部分……"
    },
    {
      "id": "pianissimo-79",
      "formId": "pianissimo",
      "title": "力尽",
      "category": "combat",
      "trigger": "instrument",
      "zh": "指挥……走……"
    },
    {
      "id": "pianissimo-80",
      "formId": "pianissimo",
      "title": "助战",
      "category": "combat",
      "trigger": "instrument",
      "zh": "很高兴能参演协奏。"
    },
    {
      "id": "pianissimo-81",
      "formId": "pianissimo",
      "title": "QTE",
      "category": "combat",
      "trigger": "instrument",
      "zh": "由我来添补些许花音"
    },
    {
      "id": "pianissimo-82",
      "formId": "pianissimo",
      "title": "战斗结束",
      "category": "combat",
      "trigger": "instrument",
      "zh": "所有音符，都将交织成美好的乐谱。"
    }
  ],
  "opera": [
    {
      "id": "opera-01",
      "formId": "opera",
      "title": "剧场初遇",
      "category": "entry",
      "trigger": "switchIn",
      "zh": "你好呀，笔友先生——不，现在应该叫指挥官了吧？排练厅的门随时为你敞开哦。"
    },
    {
      "id": "opera-02",
      "formId": "opera",
      "title": "新剧本构思",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "我正在把莎士比亚的《暴风雨》改编成新的歌剧剧本，等写完第一幕，可以第一个寄给你看吗？"
    },
    {
      "id": "opera-03",
      "formId": "opera",
      "title": "白鸢尾的信封",
      "category": "affection",
      "trigger": "affection",
      "zh": "我把温室里刚盛开的白鸢尾压进了信封。如果有一天我们隔着遥远的距离，希望它能替我向你问好。"
    },
    {
      "id": "opera-04",
      "formId": "opera",
      "title": "艺术协会的约定",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "艾拉总说我太理想主义，可我依然相信，美好的歌声与戏剧，能够照亮人们心中最柔软的角落。"
    },
    {
      "id": "opera-05",
      "formId": "opera",
      "title": "后台轻触",
      "category": "interact",
      "trigger": "patHead",
      "zh": "唔哇，头发要弄乱啦——不过如果是你的话，演出前再重新理一遍也没关系。"
    },
    {
      "id": "opera-06",
      "formId": "opera",
      "title": "幕间摇晃",
      "category": "interact",
      "trigger": "dragLift",
      "zh": "呀，手稿纸要散开啦！指挥官，快帮我一起按住这页刚谱好的咏叹调！"
    },
    {
      "id": "opera-07",
      "formId": "opera",
      "title": "舞台咏叹",
      "category": "combat",
      "trigger": "instrument",
      "zh": "聚光灯已就位，大幕缓缓拉开——这一段黄金时代的咏叹调，献给台下唯一的你。"
    },
    {
      "id": "opera-08",
      "formId": "opera",
      "title": "排练小憩",
      "category": "companion",
      "trigger": "rest",
      "zh": "第一幕排练辛苦啦！离开书桌活动一下肩膀，喝杯温热的花茶休息片刻吧。"
    },
    {
      "id": "opera-09",
      "formId": "opera",
      "title": "致远方的回信",
      "category": "system",
      "trigger": "system",
      "zh": "演出圆满谢幕了！今晚的掌声，我也想通过信纸一字一句分享给你。"
    }
  ],
  "siren": [
    {
      "id": "siren-01",
      "formId": "siren",
      "title": "红潮初醒",
      "category": "entry",
      "trigger": "switchIn",
      "zh": "……潮水淹没了歌剧院，但你的声音，依然穿透深海传到了这里。"
    },
    {
      "id": "siren-02",
      "formId": "siren",
      "title": "失真的回响",
      "category": "greeting",
      "trigger": "touchBody",
      "zh": "杂音太多了……只有专注聆听你的脚步声，才能记起自己原本的名字。"
    },
    {
      "id": "siren-03",
      "formId": "siren",
      "title": "触碰潮汐中心",
      "category": "interact",
      "trigger": "patHead",
      "zh": "……居然敢触碰潮汐的中心。你的手，还是一如既往地不顾一切呢。"
    },
    {
      "id": "siren-04",
      "formId": "siren",
      "title": "深海浮起",
      "category": "interact",
      "trigger": "dragLift",
      "zh": "把我从红潮里打捞上来了吗……随你去往何处，都好过独自沉睡。"
    },
    {
      "id": "siren-05",
      "formId": "siren",
      "title": "残破咏叹调",
      "category": "combat",
      "trigger": "instrument",
      "zh": "深渊的弦环正在为你降调……听，风暴已经化作了安静的潮声。"
    },
    {
      "id": "siren-06",
      "formId": "siren",
      "title": "潮退之时",
      "category": "companion",
      "trigger": "rest",
      "zh": "时间之潮退去了。停下来喘口气吧，不要把自己逼进失控的疲惫里。"
    }
  ],
  melusine_lancer_1: bindFgoBank('melusine_lancer_1', 'melusine_lancer_12'),
  melusine_lancer_2: bindFgoBank('melusine_lancer_2', 'melusine_lancer_12'),
  melusine_lancer_3: bindFgoBank('melusine_lancer_3', 'melusine_lancer_3'),
  melusine_lancer_red: bindFgoBank('melusine_lancer_red', 'melusine_lancer_3'),
  melusine_ruler_1: bindFgoBank('melusine_ruler_1', 'melusine_ruler_12'),
  melusine_ruler_2: bindFgoBank('melusine_ruler_2', 'melusine_ruler_12'),
  melusine_ruler_3: bindFgoBank('melusine_ruler_3', 'melusine_ruler_3'),
  draco_beast_1: bindFgoBank('draco_beast_1', 'draco_12'),
  draco_beast_2: bindFgoBank('draco_beast_2', 'draco_12'),
  draco_beast_3: bindFgoBank('draco_beast_3', 'draco_3'),
  draco_alterego: bindFgoBank('draco_alterego', 'draco_12'),
  draco_queen: bindFgoBank('draco_queen', 'draco_3'),
};

export function getOfficialLinesByTrigger(formId: FormId, triggers: OfficialVoiceTrigger[]): OfficialVoiceLine[] {
  const all = OFFICIAL_VOICE_LINES[formId] ?? [];
  const matched = all.filter((line) => triggers.includes(line.trigger));
  return matched.length > 0 ? matched : all;
}

export function pickOfficialVoiceLine(formId: FormId, triggers: OfficialVoiceTrigger[]): OfficialVoiceLine {
  const pool = getOfficialLinesByTrigger(formId, triggers);
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Normalize filename/title/internal cue name to auto-match batch imported MP3/WAV packs to official voice lines */
export function matchFileToOfficialLine(formId: FormId, filename: string): OfficialVoiceLine | null {
  const stem = filename.replace(/\.[^.]+$/, '');
  const clean = stem
    .replace(
      /^(?:(赛琳娜|賽琳娜|selena|sailinna|岚音|tempest|幻奏|capriccio|希声|pianissimo|歌剧|opera|塞壬|siren|泳装|泳裝|水着|夏日|梅柳齐娜|梅柳齊娜|妖兰|妖蘭|妖精骑士兰斯洛特|melusine|mélusine|翁蒂娜|undine|阿尔比恩|albion|赤热偏位|德拉科|所多玛之兽|draco|天动说|街机|lancer|ruler|beast|alterego|ae|sv312|sv390|sv377|一破|二破|三破)[\s_·\-]*)+/i,
      '',
    )
    .replace(/^(cv|vo|voice|c|jp|cn|zh|en|0|1|2|11|中配?|日配?|粤配?|英配?)[\s_·\-]+/i, '')
    .replace(/[\s_\-]+/g, '')
    .toLowerCase();

  const lines = OFFICIAL_VOICE_LINES[formId] ?? [];
  if (lines.length === 0) return null;

  // 1. Exact Chinese title match
  for (const line of lines) {
    const t = line.title.replace(/[\s_\-]+/g, '').toLowerCase();
    if (clean === t) return line;
  }

  // 2. Bilingual / internal game cue alias match (PGR & FGO cues)
  const lowerStem = stem.toLowerCase();
  const trailingNumMatch = lowerStem.match(/(\d{1,2})\s*$/);
  const trailingNum = trailingNumMatch ? String(Number(trailingNumMatch[1])) : '';

  const cueAliasRules: Array<{ pattern: RegExp; zhPrefix: string }> = [
    { pattern: /(summon|gacha|召唤)/, zhPrefix: '召唤' },
    { pattern: /(obtain|join|recruit|acquire)/, zhPrefix: '构造体加入' },
    { pattern: /(ascension|limitbreak|灵基再临)/, zhPrefix: '灵基再临' },
    { pattern: /(levelup|lvlup|upgrade|exp)/, zhPrefix: '升级' },
    { pattern: /(evolve|promote|rankup|ascend)/, zhPrefix: '进化' },
    { pattern: /(skillup|skill_up|skillupgrade)/, zhPrefix: '技能升级' },
    { pattern: /(weapon|equip)/, zhPrefix: '武器配备' },
    { pattern: /(squad|inteam|addteam|party)/, zhPrefix: '加入队伍' },
    { pattern: /(leader|captain)/, zhPrefix: '设为队长' },
    { pattern: /(login|welcome|title)/, zhPrefix: '登录' },
    { pattern: /(greet|greeting|daily|morning|hello)/, zhPrefix: '日常问候' },
    { pattern: /(myroom|dialogue|talk)/, zhPrefix: '对话' },
    { pattern: /(bond|trust|affection|favor|intimacy|羁绊|牵绊)/, zhPrefix: formId.startsWith('melusine') || formId.startsWith('draco') ? '牵绊' : '信赖提升' },
    { pattern: /(idle|afk|wait|inactive)/, zhPrefix: '长时间未操作' },
    { pattern: /(shake|rapid|dizzy)/, zhPrefix: '快速摇动' },
    { pattern: /(pat|head|touch|tap|interact|poke)/, zhPrefix: '互动' },
    { pattern: /(gift|present)/, zhPrefix: '赠礼' },
    { pattern: /(birthday|bday|生日)/, zhPrefix: '生日' },
    { pattern: /(battle_?start|deploy|sortie|fight_?start)/, zhPrefix: formId.startsWith('melusine') || formId.startsWith('draco') ? '开始' : '战斗开始' },
    { pattern: /\bqte\b/, zhPrefix: 'QTE' },
    { pattern: /(switch|swap|entry|enter)/, zhPrefix: '登场' },
    { pattern: /(np|noble|phantasm|宝具)/, zhPrefix: '宝具' },
    { pattern: /(ult|ultimate|signature|core|burst)/, zhPrefix: '必杀' },
    { pattern: /(hurt|hit|damage|injured)/, zhPrefix: '受击' },
    { pattern: /(danger|low_?hp|critical)/, zhPrefix: '濒危' },
    { pattern: /(dead|defeat|ko|down|fall)/, zhPrefix: '战斗不能' },
    { pattern: /(win|victory|mvp|clear|result)/, zhPrefix: '胜利' },
  ];

  for (const rule of cueAliasRules) {
    if (!rule.pattern.test(lowerStem)) continue;
    const candidates = lines.filter((l) => l.title.includes(rule.zhPrefix));
    if (candidates.length === 0) continue;
    if (trailingNum) {
      const exactNum = candidates.find((l) => l.title.endsWith(trailingNum));
      if (exactNum) return exactNum;
    }
    return candidates[0];
  }

  // 3. Substring match (prefer longer titles first so '日常问候12' matches before '日常问候1')
  const sorted = [...lines].sort((a, b) => b.title.length - a.title.length);
  for (const line of sorted) {
    const t = line.title.replace(/[\s_\-]+/g, '').toLowerCase();
    if (t.length >= 2 && (clean.includes(t) || (clean.length >= 2 && t.includes(clean)))) {
      return line;
    }
  }

  // 4. Pure sequential numeric index match (e.g., 01.wav, 002_selena.wav -> 1-based line index)
  const seqMatch = clean.match(/^0*(\d{1,3})$/) ?? stem.match(/^0*(\d{1,3})[_\-\s]/);
  if (seqMatch) {
    const idx = Number(seqMatch[1]) - 1;
    if (idx >= 0 && idx < lines.length) {
      return lines[idx];
    }
  }

  return null;
}