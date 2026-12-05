import type { GermanConversationBooklet, LiteratureWork } from '../types';

export const LIT_COVER_DRAMA = '/src/assets/images/story_magical_library_1794935738366.jpg';
export const LIT_COVER_CLASSIC = '/src/assets/images/story_adventure_island_1794935739624.jpg';

export const STARTER_MULTILINGUAL_BOOKLETS: Omit<
  GermanConversationBooklet,
  'authorUid' | 'createdAt'
>[] = [
  {
    id: 'italian_level1_20_conv',
    language: 'it',
    titleAr: 'المستوى الأول إيطالي: 20 محادثة يومية أساسية + ملف MP3 + كويزات',
    titleEn: 'Italian Level 1: 20 Essential Daily Conversations + MP3 Audio & Quiz',
    levelLabel: 'Level 1 · المستوى الأول (20 محادثة)',
    topicAr: 'المواقف اليومية (إيطالي)',
    topicEn: 'Everyday Italian (A1)',
    descriptionAr:
      'باقة المستوى الأول كاملة (20 محادثة حياتية بالإيطالية مترجمة للعربية مع ملف صوتي MP3 كامل للاستماع والتدريب + كويز تفاعلي لكل محادثة).',
    descriptionEn:
      'Complete Level 1 pack featuring 20 practical Italian conversations translated into Arabic with full MP3 audio recording & interactive quiz.',
    isPaid: true,
    priceEgp: 75,
    fileName: 'Italian_Level1_20_Conversations_AR.html',
    sampleDialogue: `Ciao! Come stai oggi? | تشاو! كومه ستاي أودجي؟ | أهلاً! كيف حالك اليوم؟
Sto molto bene, grazie. E tu? | ستو مولتو بينه، جراتسييه. إيه تو؟ | أنا بخير جداً، شكراً. وأنت؟
Mi chiamo Sara e vengo dall'Egitto. | مي كيامو سارا إيه فينجو دال إيدجيتو | اسمي سارة وأنا من مصر.
Piacere di conoscerti! | بياتشيره دي كونوشيرتي! | تشرفت بمعرفتك!`,
    contentText: `المستوى الأول إيطالي — 20 محادثة يومية (عربي ↔ إيطالي)
===================================================
المحادثة 1: التحية والتعارف (Saluti e Presentazioni)
- Ciao! Come stai? — أهلاً! كيف حالك؟
- Buongiorno, mi chiamo... — صباح الخير، اسمي...
- Piacere di conoscerla. — تشرفت بمعرفة حضرتك.

المحادثة 2: في المقهى والمطعم (Al bar e al ristorante)
- Vorrei un caffè espresso, per favore. — أريد قهوة إسبريسو من فضلك.
- Il conto, per favore. — الحساب من فضلك.

(ملاحظة للأدمن: اضغطي "تعديل" من لوحة التحكم لإضافة رابط أو ملف الـ 20 محادثة كاملة ورابط/ملف الـ MP3 الخاص بالمستوى الأول).`,
    quizJson: JSON.stringify([
      {
        id: 'it1_q1',
        prompt: 'كيف ترد بإيطالية مهذبة على سؤال "Come stai?" (كيف حالك؟)?',
        audioText: 'Sto molto bene, grazie!',
        options: [
          'Sto molto bene, grazie!',
          'Il conto, per favore.',
          'Dove si trova la stazione?',
          'Arrivederci a domani.',
        ],
        correctIndex: 0,
        explanationAr: '"Sto molto bene, grazie!" تعني "أنا بخير جداً، شكراً لك".',
      },
      {
        id: 'it1_q2',
        prompt: 'ماذا تقول عندما تريد أن تُعرّف شخصاً على اسمك بالإيطالية؟',
        audioText: 'Mi chiamo Marco.',
        options: [
          'Quanti anni hai?',
          'Mi chiamo Marco.',
          'Vorrei un biglietto.',
          'Non capisco.',
        ],
        correctIndex: 1,
        explanationAr: 'الفعل "Mi chiamo..." معناه "اسمي..." ويُستخدم دائماً في التعارف.',
      },
      {
        id: 'it1_q3',
        prompt: 'إذا كنت في مطعم بإيطاليا وتريد طلب الحساب، ماذا تقول؟',
        audioText: 'Il conto, per favore.',
        options: [
          'Buonanotte!',
          'Come ti chiami?',
          'Il conto, per favore.',
          'A presto!',
        ],
        correctIndex: 2,
        explanationAr: '"Il conto, per favore" تعني "الحساب / الفاتورة من فضلك".',
      },
    ]),
  },
  {
    id: 'italian_advanced_20_conv',
    language: 'it',
    titleAr: 'المستوى المتقدم إيطالي: 20 محادثة عمل وسفر وحوارات متقدمة + MP3',
    titleEn: 'Italian Advanced Level: 20 Workplace, Travel & Fluency Conversations + MP3',
    levelLabel: 'Advanced · المستوى المتقدم (20 محادثة)',
    topicAr: 'العمل والسفر والمواقف المتقدمة',
    topicEn: 'Advanced Italian (B1–B2)',
    descriptionAr:
      'باقة المستوى المتقدم (20 محادثة احترافية في العمل، الفنادق، الطبيب، النقاشات الاجتماعية، وإبداء الرأي) مع ملف صوتي MP3 كامل وكويزات تدريبية.',
    descriptionEn:
      '20 advanced real-world Italian dialogues for workplace interviews, medical visits, hotels, and fluent expression with MP3 audio & quizzes.',
    isPaid: true,
    priceEgp: 95,
    fileName: 'Italian_Advanced_20_Conversations_AR.html',
    sampleDialogue: `Potrebbe ripetere più lentamente, per favore? | بوتريبه ريبيتيره بيو لينتامنته؟ | هل يمكن لحضرتك الإعادة ببطء أكثر من فضلك؟
Lavoro nel settore educativo da cinque anni. | لافورو نيل سيتوره إيدوكاتيفو دا تشينكوه أني | أعمل في مجال التعليم منذ خمس سنوات.
Avrei bisogno di fissare un appuntamento urgente. | أفراي بيزونيو دي فيساره أون أبونتمينتو أورجينته | أحتاج لتحديد موعد عاجل.`,
    contentText: `المستوى المتقدم إيطالي — 20 محادثة احترافية (B1–B2)
===================================================
المحادثة 1: مقابلة عمل واحترافية (Colloquio di lavoro)
- Quali sono i suoi punti di forza? — ما هي نقاط قوتك؟
- Sono una persona organizzata e affidabile. — أنا شخص منظم وموثوق به.

المحادثة 2: حجز موعد والطبيب (Dal medico)
- Ho un dolore alla gola da due giorni. — لدي ألم في الحلق منذ يومين.

(ملاحظة للأدمن: اضغطي "تعديل" من لوحة التحكم لإرفاق ملف الـ 20 محادثة المتقدمة وملف/رابط الـ MP3 الخاص بها).`,
    quizJson: JSON.stringify([
      {
        id: 'it2_q1',
        prompt: 'أي عبارة تعني باحترام: "هل يمكنك التكرار ببطء أكثر من فضلك"؟',
        audioText: 'Potrebbe ripetere più lentamente, per favore?',
        options: [
          'Quanto costa questo biglietto?',
          'Potrebbe ripetere più lentamente, per favore?',
          'Non mi piace questo piatto.',
          'Dove posso cambiare i soldi?',
        ],
        correctIndex: 1,
        explanationAr: 'استخدام "Potrebbe..." بصيغة الشرط المهذب يجعل الطلب احترافياً ومناسباً للمستوى المتقدم.',
      },
      {
        id: 'it2_q2',
        prompt: 'في مقابلة العمل، ماذا يعني تعبير "Punti di forza"؟',
        options: [
          'ساعات العمل الإضافية',
          'الراتب المتوقع',
          'نقاط القوة الشخصية',
          'الإجازة السنوية',
        ],
        correctIndex: 2,
        explanationAr: '"Punti di forza" تعني نقاط القوة، بينما "Punti deboli" تعني نقاط الضعف.',
      },
    ]),
  },
  {
    id: 'turkish_everyday_travel',
    language: 'tr',
    titleAr: 'مذكرة محادثات التركي الأساسية (التعارف، التسوق، السياحة) + كويز',
    titleEn: 'Turkish Essential Conversations (Greetings, Shopping & Travel) + Quiz',
    levelLabel: 'A1–A2 · تركي عملي',
    topicAr: 'المواقف اليومية والسياحة (تركي)',
    topicEn: 'Turkish Daily & Travel',
    descriptionAr:
      'محادثات تركية عملية للتحية والتسوق والمطاعم والمواصلات مع النطق الصوتي بالمتصفح والترجمة العربية وكويز اختبار فوري.',
    descriptionEn:
      'Practical Turkish conversations for greetings, markets, taxis, and dining with built-in Turkish voice playback and interactive quiz.',
    isPaid: false,
    priceEgp: 0,
    fileName: 'Turkish_Everyday_Conversations_AR.html',
    sampleDialogue: `Merhaba! Nasılsınız? | مرحبا! نصل صنز؟ | أهلاً! كيف حال حضرتك؟
Teşekkür ederim, iyiyim. Siz nasılsınız? | تشيكّور إيديريم، إيييم. سيز نصل صنز؟ | شكراً، أنا بخير. وحضرتك؟
Bu ne kadar? | بو نه كادار؟ | بكم هذا؟`,
    contentText: `مذكرة محادثات اللغة التركية الأساسية
===================================================
1. Merhaba! — أهلاً! (مرحبا)
2. Günaydın! — صباح الخير! (جونايدن)
3. İyi akşamlar! — مساء الخير! (إيي أكشملار)
4. Teşekkür ederim — شكراً لك
5. Rica ederim — عفواً / على الرحب والسعة
6. Bu ne kadar? — بكم سعر هذا؟
7. Hesap lütfen! — الحساب من فضلك!`,
    quizJson: JSON.stringify([
      {
        id: 'tr1_q1',
        prompt: 'كيف تسأل البائع في إسطنبول "بكم هذا؟" باللغة التركية؟',
        audioText: 'Bu ne kadar?',
        options: [
          'Bu ne kadar?',
          'Günaydın!',
          'Afiyet olsun!',
          'Hoşça kal!',
        ],
        correctIndex: 0,
        explanationAr: '"Bu ne kadar?" هو السؤال الأساسي عن السعر بالتركية، ومعناه "بكم هذا؟".',
      },
      {
        id: 'tr1_q2',
        prompt: 'عندما يشكرك شخص ما بقوله "Teşekkür ederim"، ما الرد المناسب؟',
        audioText: 'Rica ederim.',
        options: ['Özür dilerim.', 'Rica ederim.', 'Anlamadım.', 'Lütfen.'],
        correctIndex: 1,
        explanationAr: '"Rica ederim" تعني "عفواً / العفو" وهي الرد الطبيعي على الشكر.',
      },
    ]),
  },
];

export const STARTER_LITERATURE_WORKS: Omit<LiteratureWork, 'authorUid' | 'createdAt'>[] = [
  {
    id: 'lit_shakespeare_macbeth',
    titleEn: 'Macbeth (Simplified Edition + Glossary & Past Exams)',
    titleAr: 'مسرحية ماكبث — شكسبير (تبسيط اللغة + مقدمة عربي + قاموس + امتحانات سابقة)',
    authorName: 'William Shakespeare',
    genre: 'drama',
    levelLabel: 'B1–B2 · لغة مبسطة للطلاب',
    arabicIntro:
      'تدور أحداث تراجيديا «ماكبث» لوليم شكسبير حول القائد الأسكتلندي الشجاع ماكبث الذي تقوده نبؤة الساحرات الثلاث وطموح زوجته الليدي ماكبث إلى ارتكاب جريمة اغتيال الملك دنكان للاستيلاء على العرش. تستعرض المسرحية الصراع النفسي بين الضمير والطموح الأعمى وكيف يتحول البطل إلى طاغية يلاحقه الذعر حتى نهايته المحتومة.',
    glossarySample: `ambition | طموح (جارف أحياناً) | Strong desire to achieve power or success
prophecy | نبوءة | A prediction about what will happen in the future
betrayal | خيانة | Breaking the trust of a king, friend, or country
guilt | الشعور بالذنب | Deep regret for doing something morally wrong
tyrant | طاغية | A cruel ruler who uses power unfairly`,
    previewExcerpt: `Act I, Scene 3 (Simplified):
On a misty Scottish heath, Macbeth and Banquo meet three strange witches. "All hail, Macbeth! Thane of Glamis, Thane of Cawdor, and future King of Scotland!" they chant. Banquo notices Macbeth freeze in shock—not from fear, but because a dangerous seed of ambition has just been planted inside his mind.`,
    contentText: `Macbeth — Simplified Student Edition (Preview Sample)
===================================================
Arabic Introduction:
مسرحية ماكبث من أعظم تراجيديات شكسبير، وتناقش موضوع الطموح المفرط والخيانة وتأنيب الضمير.

Key Themes (الأفكار الرئيسية في الامتحانات):
1. Unchecked Ambition (الطموح غير المنضبط)
2. Appearance vs. Reality (المظهر مقابل الحقيقة — "Fair is foul, and foul is fair")
3. Guilt & Psychological Collapse (الذنب والانهيار النفسي)`,
    coverUrl: LIT_COVER_DRAMA,
    isPaid: false,
    priceEgp: 0,
    fileName: 'Shakespeare_Macbeth_Simplified_Sample.html',
    quizJson: JSON.stringify([
      {
        id: 'mac_q1',
        prompt: 'In Act I, which line captures the central theme of Appearance vs. Reality in Macbeth?',
        options: [
          '"To be or not to be, that is the question."',
          '"Fair is foul, and foul is fair."',
          '"All the world’s a stage."',
          '"O Romeo, Romeo, wherefore art thou?"',
        ],
        correctIndex: 1,
        explanationAr: 'جملة الساحرات "Fair is foul, and foul is fair" تلخص تيمة الخداع والمظهر المخالف للحقيقة في ماكبث.',
      },
      {
        id: 'mac_q2',
        prompt: 'Why is Banquo considered a moral foil (contrast) to Macbeth?',
        options: [
          'Banquo refuses to let ambition corrupt his loyalty even after hearing the prophecy.',
          'Banquo asks the witches to crown him immediately.',
          'Banquo flees to England before King Duncan arrives.',
          'Banquo encourages Lady Macbeth to write the letter.',
        ],
        correctIndex: 0,
        explanationAr: 'بانكو يمثل الضمير المتوازن؛ سمع النبوءة مثل ماكبث لكنه لم يسمح للطموح بدفعه للخيانة.',
      },
      {
        id: 'mac_q3',
        prompt: 'What does Lady Macbeth’s sleepwalking scene in Act V symbolize?',
        options: [
          'Her victory over Macduff’s army.',
          'Her inescapable guilt and psychological breakdown.',
          'Her plan to move the castle to Birnam Wood.',
          'Her loyalty to Malcolm.',
        ],
        correctIndex: 1,
        explanationAr: 'مشهد السير أثناء النوم ومحاولة غسل الدم الوهمي يرمز إلى سيطرة عقدة الذنب على عقلها الباطن.',
      },
    ]),
  },
  {
    id: 'lit_shakespeare_hamlet',
    titleEn: 'Hamlet — Prince of Denmark (Simplified PDF + Glossary + Exams)',
    titleAr: 'مسرحية هاملت — شكسبير (مبسطة PDF + مقدمة عربي + قاموس + امتحانات سابقة)',
    authorName: 'William Shakespeare',
    genre: 'drama',
    levelLabel: 'B1–B2 · لغة مبسطة للطلاب',
    arabicIntro:
      'تُعد مسرحية «هاملت» أشهر مآسي شكسبير الفكرية؛ يظهر شبح الملك الراحل لابنه الأمير هاملت كاشفاً أن عمه كلوديوس هو من قتله وتزوج أمه واستولى على العرش. بدلاً من الانتقام المتهور، يدخل هاملت في رحلة شك وتأمل عميق للوصول إلى الدليل القاطع، في عمل يجمع بين التراجيديا، الفلسفة، ومسرحية داخل المسرحية.',
    glossarySample: `hesitation | تردد | Pausing before taking decisive action
revenge | انتقام | Harming someone in return for an injury or murder
conscience | ضمير | An inner sense of what is right or wrong
soliloquy | مناجاة فردية | A speech where a character speaks thoughts aloud alone on stage
melancholy | حزن عميق / كآبة | A deep, thoughtful sadness`,
    previewExcerpt: `Act III, Scene 1 (Simplified Soliloquy):
Walking quietly through the castle halls, Hamlet asks himself: "Is it nobler to suffer quietly in silence, or to fight back against an ocean of troubles?" His delay is not cowardice—it is the struggle of a thoughtful mind searching for truth in a corrupt court.`,
    contentText: `Hamlet — Simplified Study Guide (Arabic Intro + Chapter Glossary + Past Exams)
===================================================
(ملاحظة للأدمن: اضغطي "تعديل" لإرفاق ملف الـ PDF الكامل لمسرحية هاملت أو رابط Google Drive الخاص بها).`,
    coverUrl: LIT_COVER_CLASSIC,
    isPaid: true,
    priceEgp: 45,
    fileName: 'Shakespeare_Hamlet_Simplified.pdf',
    quizJson: JSON.stringify([
      {
        id: 'ham_q1',
        prompt: 'Why does Hamlet stage the play "The Mousetrap" before King Claudius?',
        options: [
          'To entertain visiting diplomats from Norway.',
          'To observe Claudius’s guilt and verify the Ghost’s accusation.',
          'To help Ophelia practice her lines.',
          'To celebrate his mother’s wedding.',
        ],
        correctIndex: 1,
        explanationAr: 'استخدم هاملت مسرحية "مصيدة الفئران" كاختبار عملي لمراقبة رد فعل كلوديوس والتأكد من صدق الشبح.',
      },
      {
        id: 'ham_q2',
        prompt: 'In literary terms, what is a "soliloquy" like "To be, or not to be"?',
        options: [
          'A dialogue between two servants.',
          'A speech delivered by a character alone on stage revealing inner thoughts.',
          'A comic song at the end of Act V.',
          'A letter read aloud by a messenger.',
        ],
        correctIndex: 1,
        explanationAr: 'الـ Soliloquy هي المناجاة الفردية التي تكشف صراع الشخصية الداخلي أمام الجمهور.',
      },
    ]),
  },
  {
    id: 'lit_shakespeare_merchant',
    titleEn: 'The Merchant of Venice (Simplified PDF + Glossary + Exams)',
    titleAr: 'مسرحية تاجر البندقية — شكسبير (مبسطة PDF + قاموس + امتحانات سابقة)',
    authorName: 'William Shakespeare',
    genre: 'drama',
    levelLabel: 'B1 · لغة مبسطة للطلاب',
    arabicIntro:
      'تمزج مسرحية «تاجر البندقية» بين الدراما القانونية والعدالة والرحمة؛ يقترض التاجر أنطونيو مالاً من المرابي شايلوك لمساعدة صديقه بسانيو بشرط غريب هو "رطل من اللحم" إذا تأخر السداد. وعند تعثر السفن في البحر، تنقذ بورشيا الذكية أنطونيو في مشهد المحكمة الشهير بمرافعة قانونية وإنسانية خالدة.',
    glossarySample: `mercy | رحمة | Kindness and forgiveness shown toward someone in your power
bond | صك / تعهد مالي | A formal written agreement with legal penalty
justice | عدالة | Fair treatment under the law
prejudice | تحيّز / تعصب | Judging someone unfairly without knowing them
forfeit | غرامة / مصادرة | Losing something as a penalty for breaking a contract`,
    previewExcerpt: `Act IV, Scene 1 (Courtroom Scene - Simplified):
"The quality of mercy is not strained," Portia speaks firmly to the court. "It falls like gentle rain from heaven upon the place beneath. Mercy blesses both the person who gives it and the person who receives it."`,
    contentText: `The Merchant of Venice — Simplified Study Pack
===================================================
(ملاحظة للأدمن: اضغطي "تعديل" لرفع ملف الـ PDF الكامل لتاجر البندقية وإضافة المزيد من أسئلة الامتحانات السابقة).`,
    coverUrl: LIT_COVER_DRAMA,
    isPaid: true,
    priceEgp: 45,
    fileName: 'Shakespeare_Merchant_of_Venice_Simplified.pdf',
    quizJson: JSON.stringify([
      {
        id: 'mov_q1',
        prompt: 'How does Portia (disguised as Balthazar) legally defeat Shylock’s bond?',
        options: [
          'She declares the Duke has cancelled all debts.',
          'She permits the pound of flesh only if not a single drop of Christian blood is shed.',
          'She pays triple the money from Antonio’s ships.',
          'She delays the trial until next year.',
        ],
        correctIndex: 1,
        explanationAr: 'بورشيا التزمت بحرفية النص القانوني: الصك ينص على اللحم فقط دون أي قطرة دم، مما أبطل تنفيذ الشرط.',
      },
    ]),
  },
];
