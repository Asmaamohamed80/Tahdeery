import type { IeltsDrillModule } from '../types';

export const IELTS_HERO_IMAGE = '/src/assets/images/ielts_portal_hero_1796364210756.jpg';

export const IELTS_DRILL_MODULES: IeltsDrillModule[] = [
  {
    id: 'drill_tfng',
    skill: 'reading',
    titleEn: 'True / False / Not Given Mastery',
    titleAr: 'إتقان أسئلة صح / خطأ / غير مذكور (T/F/NG)',
    subtitleEn: 'Distinguish genuine factual contradictions (FALSE) from missing facts (NOT GIVEN).',
    subtitleAr: 'درّب عينك على الفرق الدقيق بين المعلومة المتعارضة مع النص (FALSE) والمعلومة غير الموجودة أصلاً (NOT GIVEN).',
    focusTagEn: 'Academic Reading Trap #1',
    focusTagAr: 'أشهر فخ في القراءة الأكاديمية',
    items: [
      {
        id: 'tf1',
        miniPassageOrScript:
          'Until the late nineteenth century, urban street lighting across northern Europe relied predominantly on coal-gas lamps tended manually at dusk. Although electric arc lamps were tested in public squares during the 1880s, municipalities hesitated to abandon gas networks because existing underground piping already served domestic kitchens.',
        question: {
          id: 'tf1_q',
          questionType: 'tfng',
          prompt: 'Electric arc lamps replaced all coal-gas street lighting across northern Europe before 1890.',
          options: ['TRUE', 'FALSE', 'NOT GIVEN'],
          acceptedAnswers: ['FALSE'],
          evidenceQuote:
            'Although electric arc lamps were tested in public squares during the 1880s, municipalities hesitated to abandon gas networks...',
          explanationAr:
            'الإجابة FALSE وليست NOT GIVEN؛ لأن النص يذكر صراحةً أن البلديات «ترددت في التخلي عن شبكات الغاز» وأن مصابيح الكهرباء تم «اختبارها فقط» في الميادين، مما ينفي فكرة الاستبدال الكامل.',
          explanationEn:
            'The passage explicitly states arc lamps were only tested and municipalities hesitated to abandon gas, contradicting "replaced all".',
          strategyTipAr: 'انتبه للكلمات المطلقة مثل all / never / completely — غالباً ما تحوّل الجملة إلى FALSE إذا ذكر النص استثناءً.',
        },
      },
      {
        id: 'tf2',
        miniPassageOrScript:
          'During its maiden expedition in 2019, the autonomous bathymetric vessel scanned over 1,400 square kilometres of continental shelf. Engineers noted that battery endurance exceeded projections by nearly twenty percent when ocean swell remained below two metres.',
        question: {
          id: 'tf2_q',
          questionType: 'tfng',
          prompt: 'The vessel encountered storms during the final week of its 2019 expedition.',
          options: ['TRUE', 'FALSE', 'NOT GIVEN'],
          acceptedAnswers: ['NOT GIVEN'],
          evidenceQuote:
            'Engineers noted that battery endurance exceeded projections by nearly twenty percent when ocean swell remained below two metres.',
          explanationAr:
            'الإجابة NOT GIVEN: النص يذكر أداء البطارية عندما يكون ارتفاع الموج أقل من مترين، لكنه لم يذكر إطلاقاً هل واجهت السفينة عواصف في الأسبوع الأخير أم لا.',
          explanationEn:
            'Mentioning calm swell conditions says nothing about whether storms occurred in the final week.',
          strategyTipAr: 'لا تفترض من السياق؛ إذا لم يُذكر الحدث ولا عكسه صراحةً فالإجابة NOT GIVEN.',
        },
      },
      {
        id: 'tf3',
        miniPassageOrScript:
          'Recent sediment cores extracted from Lake Tanganyika confirm that drought episodes lasting more than a decade occurred repeatedly between 1350 and 1600 CE. Surprisingly, agricultural settlements on the eastern escarpment remained continuously inhabited throughout this interval by cultivating drought-tolerant sorghum.',
        question: {
          id: 'tf3_q',
          questionType: 'tfng',
          prompt: 'Farming communities east of Lake Tanganyika abandoned their villages during severe droughts between 1350 and 1600 CE.',
          options: ['TRUE', 'FALSE', 'NOT GIVEN'],
          acceptedAnswers: ['FALSE'],
          evidenceQuote:
            'agricultural settlements on the eastern escarpment remained continuously inhabited throughout this interval...',
          explanationAr:
            'الإجابة FALSE: النص يقول «ظلت مأهولة بالسكان باستمرار» (remained continuously inhabited)، وهذا عكس كلمة «هجرت قراها» (abandoned) تماماً.',
          explanationEn:
            '"Remained continuously inhabited" directly contradicts "abandoned their villages".',
          strategyTipAr: 'ابحث عن المرادفات المتضادة (remained inhabited مقابل abandoned).',
        },
      },
      {
        id: 'tf4',
        miniPassageOrScript:
          'Dr. Elena Vance argued that artisanal salt harvesting along the Mediterranean coast declined less because of changing climate and more because state monopolies fixed wholesale grain prices in inland markets.',
        question: {
          id: 'tf4_q',
          questionType: 'tfng',
          prompt: 'Mediterranean salt harvesters earned higher wages than grain merchants.',
          options: ['TRUE', 'FALSE', 'NOT GIVEN'],
          acceptedAnswers: ['NOT GIVEN'],
          evidenceQuote:
            'declined less because of changing climate and more because state monopolies fixed wholesale grain prices...',
          explanationAr:
            'الإجابة NOT GIVEN: النص لم يقارن رواتب جامعي الملح بتجار الحبوب مطلقاً — فقط ذكر سياسة تسعير الحبوب.',
          explanationEn:
            'No wage comparison between salt harvesters and grain merchants appears in the text.',
          strategyTipAr: 'أسئلة المقارنة (higher than / more than) تكون NOT GIVEN إذا غابت المقارنة الفعلية.',
        },
      },
      {
        id: 'tf5',
        miniPassageOrScript:
          'To preserve fragile medieval manuscripts, librarians at Basel keep storage vaults at a steady 17°C with relative humidity capped at 45 percent. Readers may consult high-resolution digital facsimiles free of charge, whereas physical inspection is granted only to researchers presenting institutional accreditation.',
        question: {
          id: 'tf5_q',
          questionType: 'tfng',
          prompt: 'Any member of the public can inspect the physical medieval manuscripts upon request.',
          options: ['TRUE', 'FALSE', 'NOT GIVEN'],
          acceptedAnswers: ['FALSE'],
          evidenceQuote:
            'whereas physical inspection is granted only to researchers presenting institutional accreditation.',
          explanationAr:
            'الإجابة FALSE: الفحص اليدوي مقصور فقط على الباحثين المعتمدين وليس متاحاً لأي شخص من العامة.',
          explanationEn:
            'Physical inspection is restricted strictly to accredited researchers, not any member of the public.',
          strategyTipAr: 'ركّز على أدوات القصر مثل only / exclusively.',
        },
      },
      {
        id: 'tf6',
        miniPassageOrScript:
          'Wild pollinators contribute measurably to both yield stability and vitamin concentration in orchard crops. In three-year field trials across Kent, apple trees bordering wildflower strips produced 18% fewer blemished fruit than adjacent plots sprayed exclusively with synthetic fungicides.',
        question: {
          id: 'tf6_q',
          questionType: 'tfng',
          prompt: 'Apple trees planted near wildflowers showed lower rates of surface blemishes than trees in nearby fungicide-only plots.',
          options: ['TRUE', 'FALSE', 'NOT GIVEN'],
          acceptedAnswers: ['TRUE'],
          evidenceQuote:
            'apple trees bordering wildflower strips produced 18% fewer blemished fruit than adjacent plots...',
          explanationAr:
            'الإجابة TRUE: عبارة "18% fewer blemished fruit" تساوي تماماً "lower rates of surface blemishes" مع إعادة الصياغة.',
          explanationEn:
            '"18% fewer blemished fruit than adjacent plots" paraphrases "lower rates of surface blemishes".',
          strategyTipAr: 'في IELTS الإجابة الصحيحة تعتمد دائماً على إعادة الصياغة (Paraphrasing) وليس النسخ الحرفي.',
        },
      },
    ],
  },
  {
    id: 'drill_headings',
    skill: 'reading',
    titleEn: 'Matching Headings & Main Idea',
    titleAr: 'مهارة اختيار العناوين (Matching Headings)',
    subtitleEn: 'Identify paragraph purpose quickly instead of getting distracted by single keywords.',
    subtitleAr: 'تعلّم كيف تلتقط الفكرة المحورية للفقرة بسرعة بدون أن تخدعك الكلمات المتكررة المضللة.',
    focusTagEn: 'Paragraph Structure',
    focusTagAr: 'فهم الفكرة الرئيسية للفقرة',
    items: [
      {
        id: 'mh1',
        miniPassageOrScript:
          'Paragraph B: Traditional concrete pavements trap solar radiation throughout the afternoon, releasing stored heat long after sunset and raising nighttime apartment temperatures by up to 4°C. Pervious ceramic tiles, by contrast, retain rainwater within microscopic pores; as daylight warms the surface, controlled evaporation cools pedestrian walkways naturally without mechanical air-conditioning.',
        question: {
          id: 'mh1_q',
          questionType: 'matching',
          prompt: 'Choose the best heading for Paragraph B:',
          options: [
            'i. Rising electricity tariffs in Mediterranean apartments',
            'ii. How porous surfacing reduces heat compared to conventional concrete',
            'iii. Government fines for unlicensed pavement contractors',
            'iv. Why rainwater drains fail during winter storms',
          ],
          acceptedAnswers: ['ii. How porous surfacing reduces heat compared to conventional concrete', 'ii'],
          evidenceQuote:
            'Traditional concrete pavements trap solar radiation... Pervious ceramic tiles, by contrast... cools pedestrian walkways naturally.',
          explanationAr:
            'العنوان الصحيح (ii) لأنه يلخص التباين الأساسي في الفقرة بين الأسمنت الحابس للحرارة والبلاط المسامي المبرّد.',
          explanationEn:
            'Paragraph B contrasts heat-trapping concrete with cooling porous ceramic tiles.',
          strategyTipAr: 'اقرأ أول جملتين وآخر جملة مع الانتباه لكلمات التباين مثل "by contrast".',
        },
      },
      {
        id: 'mh2',
        miniPassageOrScript:
          'Paragraph C: Critics initially dismissed micro-mobility dockless bicycles as a passing urban fad, citing vandalism and cluttered pavements in early pilot cities. Yet longitudinal commuter surveys in Helsinki and Ljubljana show that once dedicated geofenced parking bays were painted near metro exits, complaints fell by 72% and short car trips under three kilometres dropped noticeably.',
        question: {
          id: 'mh2_q',
          questionType: 'matching',
          prompt: 'Choose the best heading for Paragraph C:',
          options: [
            'i. Manufacturing defects in early European bicycle frames',
            'ii. Overcoming initial scepticism through designated parking design',
            'iii. A ban on private cars in Ljubljana city centre',
            'iv. Tourist preferences for metro travel over walking',
          ],
          acceptedAnswers: ['ii. Overcoming initial scepticism through designated parking design', 'ii'],
          evidenceQuote:
            'Critics initially dismissed... Yet once dedicated geofenced parking bays were painted... complaints fell by 72%.',
          explanationAr:
            'العنوان (ii) يعكس الانتقال من الانتقاد الأولي (Critics initially dismissed) إلى النجاح بعد تنظيم أماكن الوقوف.',
          explanationEn:
            'The paragraph moves from initial criticism to practical success after dedicated parking bays were added.',
          strategyTipAr: 'كلمات مثل "Critics initially..." متبوعة بـ "Yet..." تدل على تحوّل من مشكلة إلى حل.',
        },
      },
      {
        id: 'mh3',
        miniPassageOrScript:
          'Paragraph D: Installing desalinated irrigation pipes costs coastal date cooperatives nearly three times more upfront than drilling deep brackish wells. However, salinity sensors installed in Al-Ula orchards reveal that brackish groundwater gradually hardens topsoil, shrinking palm yields by 14% every five years—an invisible loss that eventually dwarfs the capital cost of desalination.',
        question: {
          id: 'mh3_q',
          questionType: 'matching',
          prompt: 'Choose the best heading for Paragraph D:',
          options: [
            'i. Why higher initial spending proves more economical long term',
            'ii. Ancient techniques for digging brackish desert wells',
            'iii. Fluctuations in international date export prices',
            'iv. Sensor malfunctions caused by desert sandstorms',
          ],
          acceptedAnswers: ['i. Why higher initial spending proves more economical long term', 'i'],
          evidenceQuote:
            'costs... nearly three times more upfront... However... invisible loss that eventually dwarfs the capital cost of desalination.',
          explanationAr:
            'العنوان (i) يلخص المقارنة المالية: التكلفة الأعلى في البداية أرخص على المدى الطويل لأن المياه المالحة تتلف المحصول.',
          explanationEn:
            'Despite higher upfront expenditure, desalination avoids long-term yield decline.',
        },
      },
      {
        id: 'mh4',
        miniPassageOrScript:
          'Paragraph E: Translating folk proverbs literally often strips away the cultural humour that makes them memorable. When rendering West African oral tales into English, literary translator Amina Diallo deliberately substitutes rhythmic English idioms that preserve emotional cadence rather than adhering strictly to word-for-word dictionary equivalents.',
        question: {
          id: 'mh4_q',
          questionType: 'matching',
          prompt: 'Choose the best heading for Paragraph E:',
          options: [
            'i. Decline of oral storytelling in modern classrooms',
            'ii. Prioritising tone and rhythm over literal accuracy',
            'iii. Compiling bilingual pocket dictionaries for tourists',
            'iv. Copyright disputes in literary publishing',
          ],
          acceptedAnswers: ['ii. Prioritising tone and rhythm over literal accuracy', 'ii'],
          evidenceQuote:
            'deliberately substitutes rhythmic English idioms that preserve emotional cadence rather than adhering strictly to word-for-word dictionary equivalents.',
          explanationAr:
            'العنوان (ii) لأن الكاتبة تفضل الحفاظ على الإيقاع والروح الأدبية بدلاً من الترجمة الحرفية الجامدة.',
          explanationEn:
            'Diallo prioritises emotional cadence and idiomatic rhythm over strict literalism.',
        },
      },
    ],
  },
  {
    id: 'drill_listening_traps',
    skill: 'listening',
    titleEn: 'Listening Distractors, Numbers & Self-Corrections',
    titleAr: 'تدريب الاستماع: فخاخ التصحيح والأرقام والتهجئة',
    subtitleEn: 'Hear how IELTS speakers change dates, room numbers, and prices mid-sentence.',
    subtitleAr: 'استمع بالصوت وتعلّم التقاط الرقم أو الاسم الصحيح عندما يصحّح المتحدث نفسه أثناء الكلام.',
    focusTagEn: 'Listening Part 1 & 2 Traps',
    focusTagAr: 'فخاخ القسم الأول والثاني',
    items: [
      {
        id: 'lt1',
        isListeningAudio: true,
        miniPassageOrScript:
          'Receptionist: Let me book your swimming induction. We have a slot on Wednesday the 14th at 6:30 PM. Caller: Oh, wait—I have a late lab on Wednesdays. Could we do Thursday instead? Receptionist: Sure, Thursday the 15th is open, though the pool session starts slightly earlier at 5:45 PM.',
        question: {
          id: 'lt1_q',
          questionType: 'gap_fill',
          prompt: 'Confirmed induction start time (e.g. 6:30 PM):',
          wordLimitHint: 'WRITE A TIME',
          acceptedAnswers: ['5:45 PM', '5:45', '5.45 PM', '5.45'],
          evidenceQuote: 'Thursday the 15th is open, though the pool session starts slightly earlier at 5:45 PM.',
          explanationAr:
            'الوقت المؤكد هو 5:45 PM؛ لأن المتصل رفض الأربعاء (6:30 PM) بسبب المختبر وانتقل إلى الخميس بوقت أبكر.',
          explanationEn:
            '6:30 PM was on Wednesday which the caller declined; the confirmed Thursday slot begins at 5:45 PM.',
          strategyTipAr: 'لا تكتب أول رقم تسمعه! انتظر موافقة الطرف الثاني.',
        },
      },
      {
        id: 'lt2',
        isListeningAudio: true,
        miniPassageOrScript:
          'Coordinator: Standard membership normally costs 48 pounds per month, or 42 pounds if you register with a student card. However, since you are signing up during the autumn open week, we are applying the early-bird fee of 36 pounds per month for your first term.',
        question: {
          id: 'lt2_q',
          questionType: 'gap_fill',
          prompt: 'Monthly fee the caller will actually pay (number only):',
          wordLimitHint: 'ONE NUMBER ONLY',
          acceptedAnswers: ['36', '£36', '36 pounds'],
          evidenceQuote: 'since you are signing up during the autumn open week, we are applying the early-bird fee of 36 pounds...',
          explanationAr:
            'السعر الفعلي هو 36 جنيهاً استرلينياً (early-bird)؛ أما 48 و 42 فهما فخاخ للأسعار القياسية.',
          explanationEn:
            '48 and 42 are standard/student rates, overridden by the autumn open-week rate of 36.',
        },
      },
      {
        id: 'lt3',
        isListeningAudio: true,
        miniPassageOrScript:
          'Agent: Could I take your street name for the library card? Caller: Yes, it is 29 Callaghan Avenue—no, forgive me, the entrance is actually 29 Callaghan Close, spelt C-A-L-L-A-G-H-A-N.',
        question: {
          id: 'lt3_q',
          questionType: 'gap_fill',
          prompt: 'Correct street name on the form: 29 _________ Close',
          wordLimitHint: 'ONE WORD ONLY',
          acceptedAnswers: ['Callaghan', 'callaghan'],
          evidenceQuote: 'spelt C-A-L-L-A-G-H-A-N.',
          explanationAr:
            'انتبه لنطق الحروف الإنجليزية (A-G-H-A-N) وتصحيح كلمة Close بدلاً من Avenue.',
          explanationEn:
            'Listen carefully to letter-by-letter spelling in IELTS Listening Part 1: C-A-L-L-A-G-H-A-N.',
        },
      },
      {
        id: 'lt4',
        isListeningAudio: true,
        miniPassageOrScript:
          'Museum Guide: Our Roman glassware gallery was originally scheduled to reopen on Floor 2, next to the café, but due to ceiling repairs we have moved the temporary display down to the Ground Floor, inside Room 4B opposite the ticket desk.',
        question: {
          id: 'lt4_q',
          questionType: 'mcq',
          prompt: 'Where should visitors go today to see the Roman glassware display?',
          options: [
            'A. Floor 2 next to the café',
            'B. Room 4B on the Ground Floor',
            'C. The basement workshop',
          ],
          acceptedAnswers: ['B. Room 4B on the Ground Floor', 'B'],
          evidenceQuote: 'we have moved the temporary display down to the Ground Floor, inside Room 4B...',
          explanationAr:
            'الخيار B هو الصحيح لأن الدور الثاني قيد الإصلاح الآن وتم نقل المعرض مؤقتاً إلى Room 4B في الدور الأرضي.',
          explanationEn:
            'Floor 2 is undergoing ceiling repairs; the display moved to Room 4B on the Ground Floor.',
        },
      },
    ],
  },
  {
    id: 'drill_ynng',
    skill: 'reading',
    titleEn: "Yes / No / Not Given & Writer's Claims",
    titleAr: 'التمييز بين رأي الكاتب و(غير مذكور) في Y/N/NG',
    subtitleEn: 'Evaluate the author’s claims and attitude accurately in argumentative passages.',
    subtitleAr: 'مخصص لنصوص الحجج والآراء في قسم القراءة الثالث: هل يوافق النص رأي الكاتب أم يناقضه أم لا يذكره؟',
    focusTagEn: 'Reading Passage 3 Skill',
    focusTagAr: 'مهارة القطعة الثالثة (الآراء)',
    items: [
      {
        id: 'yn1',
        miniPassageOrScript:
          'Some commentators fear that automated translation software will render foreign-language departments obsolete. Yet this view overlooks the crucial distinction between decoding vocabulary and negotiating cultural subtext; fluency in diplomatic or literary nuance remains profoundly human.',
        question: {
          id: 'yn1_q',
          questionType: 'ynng',
          prompt: 'The writer believes automated translation will soon replace university language departments.',
          options: ['YES', 'NO', 'NOT GIVEN'],
          acceptedAnswers: ['NO'],
          evidenceQuote:
            'Yet this view overlooks the crucial distinction between decoding vocabulary and negotiating cultural subtext...',
          explanationAr:
            'الإجابة NO: الفكرة المذكورة في الجملة الأولى هي رأي «بعض المعلقين» وليس الكاتب؛ الكاتب يرفض هذا الرأي بكلمة Yet.',
          explanationEn:
            'The writer introduces that claim as held by "some commentators" and then refutes it with "Yet this view overlooks...".',
          strategyTipAr: 'فرّق بين رأي «الباحثين/البعض» ورأي الكاتب نفسه بعد كلمات مثل Yet / However.',
        },
      },
      {
        id: 'yn2',
        miniPassageOrScript:
          'Subsidising electric passenger ferries in coastal fjords undoubtedly trims carbon emissions per journey, though unless shoreline charging stations draw power from renewable hydro grids, the environmental gain is largely cosmetic.',
        question: {
          id: 'yn2_q',
          questionType: 'ynng',
          prompt: 'Electric ferries only achieve meaningful environmental benefits when charged from clean electricity sources.',
          options: ['YES', 'NO', 'NOT GIVEN'],
          acceptedAnswers: ['YES'],
          evidenceQuote:
            'unless shoreline charging stations draw power from renewable hydro grids, the environmental gain is largely cosmetic.',
          explanationAr:
            'الإجابة YES: كلمة cosmetic (شكلي) تعني أن الفائدة الحقيقية مشروطة بالاعتماد على طاقة متجددة.',
          explanationEn:
            '"Unless... renewable hydro grids, the environmental gain is largely cosmetic" aligns with "only achieve meaningful benefits when charged from clean sources".',
        },
      },
      {
        id: 'yn3',
        miniPassageOrScript:
          'Architects often celebrate timber skyscrapers for sequestering atmospheric carbon, yet fire-insurance premiums for tall wooden structures remain notoriously unpredictable across European cities.',
        question: {
          id: 'yn3_q',
          questionType: 'ynng',
          prompt: 'Timber skyscrapers will become cheaper to insure than steel towers within ten years.',
          options: ['YES', 'NO', 'NOT GIVEN'],
          acceptedAnswers: ['NOT GIVEN'],
          evidenceQuote:
            'fire-insurance premiums for tall wooden structures remain notoriously unpredictable across European cities.',
          explanationAr:
            'الإجابة NOT GIVEN: النص يصف أسعار التأمين الحالية بأنها «غير متوقعة»، ولم يتنبأ إطلاقاً بأسعارها خلال عشر سنوات مقارنة بالصلب.',
          explanationEn:
            'No prediction about future insurance costs relative to steel within ten years is given.',
        },
      },
    ],
  },
  {
    id: 'drill_writing_band8',
    skill: 'writing',
    titleEn: 'Band 7.5+ Writing Cohesion & Trend Verbs',
    titleAr: 'تدريب الكتابة: الأفعال الأكاديمية والربط لدرجة +7.5',
    subtitleEn: 'Upgrade repetitive vocabulary into precise IELTS Task 1 data verbs and Task 2 linkers.',
    subtitleAr: 'استبدل الجمل البسيطة والمكررة بتراكيب إحصائية وموصلات أكاديمية ترفع درجة Lexical Resource.',
    focusTagEn: 'Writing Task 1 & 2',
    focusTagAr: 'رفع درجة الكتابة الأكاديمية',
    items: [
      {
        id: 'wr1',
        miniPassageOrScript:
          'Task 1 Data Sentence Upgrade: In 2015, solar electricity stood at 12%. By 2022, it climbed sharply to 38%, before levelling off.',
        question: {
          id: 'wr1_q',
          questionType: 'mcq',
          prompt: 'Which academic option best replaces "climbed sharply and then stayed the same" in Task 1?',
          options: [
            'A. went up very much and didn’t move',
            'B. surged markedly before plateauing',
            'C. plummeted steadily prior to peaking',
            'D. dropped slightly before accelerating',
          ],
          acceptedAnswers: ['B. surged markedly before plateauing', 'B'],
          evidenceQuote: 'climbed sharply to 38%, before levelling off.',
          explanationAr:
            'الخيار B هو الأدق: surged markedly تعبر عن الارتفاع الحاد، وplateauing تعبر عن الثبات بعد الارتفاع.',
          explanationEn:
            '"Surged markedly" conveys a sharp rise, and "plateauing" is the exact Task 1 verb for levelling off.',
        },
      },
      {
        id: 'wr2',
        miniPassageOrScript:
          'Task 2 Concession Clause: You want to acknowledge that remote work saves commuting time, while arguing that in-person mentorship still matters.',
        question: {
          id: 'wr2_q',
          questionType: 'mcq',
          prompt: 'Choose the most cohesive grammatical structure (Band 8 level):',
          options: [
            'A. Although working remotely eliminates daily commuting, face-to-face mentorship remains indispensable for junior staff.',
            'B. Although working remotely eliminates daily commuting, but face-to-face mentorship remains indispensable.',
            'C. Despite it eliminates daily commuting, face-to-face mentorship remains indispensable.',
            'D. Because working remotely eliminates commuting, face-to-face mentorship remains indispensable.',
          ],
          acceptedAnswers: [
            'A. Although working remotely eliminates daily commuting, face-to-face mentorship remains indispensable for junior staff.',
            'A',
          ],
          evidenceQuote: 'Although [clause], [contrasting main clause].',
          explanationAr:
            'الخيار A صحيح نحوياً؛ لاحظ أن وضع although ثم but معاً في الخيار B خطأ نحوي شائع يخصم درجات من Grammar، وdespite يأتي بعدها اسم وليس it + verb.',
          explanationEn:
            'Option A uses "Although" correctly without redundant "but", whereas B has a double conjunction error and C misuses "Despite + clause".',
        },
      },
      {
        id: 'wr3',
        miniPassageOrScript:
          'Task 1 Proportion Accuracy: Country A spent 40% of its budget on healthcare, while Country B spent 20%.',
        question: {
          id: 'wr3_q',
          questionType: 'gap_fill',
          prompt: 'Complete the comparison: Healthcare spending in Country A was _________ as high as in Country B (one word).',
          wordLimitHint: 'ONE WORD ONLY',
          acceptedAnswers: ['twice'],
          evidenceQuote: '40% vs 20% = 2x (twice as high as).',
          explanationAr:
            'كلمة twice هي الصيغة الأكاديمية الطبيعية للمضاعفة (twice as high as) بدلاً من two times more high.',
          explanationEn:
            'Use "twice as [adj] as" rather than "two times more [adj]".',
        },
      },
    ],
  },
];
