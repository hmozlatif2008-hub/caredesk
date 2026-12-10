const normalize = value => String(value || '')
  .toLocaleLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '')
  .replace(/[’']/g, ' ')
  .replace(/[^\p{L}\p{N}\s]/gu, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const hasAny = (text, phrases) => phrases.some(phrase => text.includes(normalize(phrase)));

function findApprovedAnswer(question, items = []) {
  const words = normalize(question).split(' ').filter(word => word.length > 2 && !['comment', 'quelle', 'quelles', 'what', 'when', 'where', 'please', 'about', 'الرجاء', 'كيف', 'هل', 'متى', 'فين', 'واش'].includes(word));
  if (!words.length) return null;
  let best = null;
  let bestScore = 0;
  for (const item of items) {
    if (item.is_approved === false || item.is_approved === 0) continue;
    const title = normalize(`${item.title || ''} ${item.category || ''}`);
    const content = normalize(item.content || '');
    const score = words.reduce((sum, word) => sum + (title.includes(word) ? 3 : content.includes(word) ? 1 : 0), 0);
    if (score > bestScore) { best = item; bestScore = score; }
  }
  return bestScore >= 3 ? best?.content : null;
}

export function getReceptionReply(question, { language = 'fr', clinicName = '', address = '', phone = '', knowledge = [] } = {}) {
  const text = normalize(question);
  const replyLanguage = /[\u0600-\u06ff]/.test(question) ? 'ar' : language;
  const approvedAnswer = findApprovedAnswer(question, knowledge);

  const replies = {
    emergency: {
      fr: 'Si vous êtes en danger immédiat ou si la situation est urgente, contactez les services d’urgence locaux ou rendez-vous aux urgences. Cet assistant ne peut pas évaluer une urgence médicale.',
      ar: 'إذا كان هناك خطر فوري أو حالة طارئة، اتصل بخدمات الطوارئ المحلية أو توجّه إلى قسم المستعجلات. لا يستطيع هذا المساعد تقييم الحالات الطبية الطارئة.',
    },
    medical: {
      fr: 'Je ne peux pas diagnostiquer un symptôme ni recommander un traitement. Un professionnel de santé pourra vous conseiller. Souhaitez-vous que je vous aide à préparer une demande de rendez-vous ?',
      ar: 'لا أستطيع تشخيص الأعراض أو اقتراح علاج. يمكن لمهني صحي تقديم المشورة المناسبة. هل تريد المساعدة في طلب موعد؟',
    },
    hours: {
      fr: 'Les horaires exacts ne sont pas renseignés dans cette simulation. Consultez le profil du cabinet ou contactez l’accueil pour confirmer les horaires du jour.',
      ar: 'ساعات العمل الدقيقة غير مُدخلة في هذه المحاكاة. راجع ملف العيادة أو تواصل مع الاستقبال للتأكد من ساعات اليوم.',
    },
    booking: {
      fr: 'Je peux vous aider à préparer une demande de rendez-vous. Indiquez le jour souhaité, le motif général et, si vous en avez un, le nom du praticien. Cette simulation ne confirme ni ne crée la réservation.',
      ar: 'يمكنني مساعدتك في تجهيز طلب موعد. اذكر اليوم المناسب والسبب العام واسم الطبيب إن وجد. هذه المحاكاة لا تؤكد الموعد ولا تنشئ حجزاً فعلياً.',
    },
    cancel: {
      fr: 'Pour annuler un rendez-vous, contactez directement l’accueil avec votre nom et la date du rendez-vous. Cette simulation ne modifie pas le planning.',
      ar: 'لإلغاء موعد، تواصل مع الاستقبال واذكر اسمك وتاريخ الموعد. هذه المحاكاة لا تغيّر جدول العيادة.',
    },
    reschedule: {
      fr: 'Pour déplacer votre rendez-vous, indiquez à l’accueil la date actuelle et vos disponibilités. Je peux vous aider à préparer la demande, mais je ne peux pas modifier une réservation ici.',
      ar: 'لتغيير موعدك، أخبر الاستقبال بتاريخ الموعد الحالي والأوقات المناسبة لك. يمكنني تجهيز الطلب، لكن لا أستطيع تعديل الحجز من هنا.',
    },
    address: address
      ? { fr: `L’adresse enregistrée du cabinet est : ${address}.`, ar: `العنوان المسجل للعيادة هو: ${address}.` }
      : { fr: 'L’adresse du cabinet n’est pas renseignée dans cette simulation. Consultez le profil du cabinet ou contactez l’accueil.', ar: 'عنوان العيادة غير مُدخل في هذه المحاكاة. راجع ملف العيادة أو تواصل مع الاستقبال.' },
    phone: phone
      ? { fr: `Le numéro de contact enregistré est ${phone}.`, ar: `رقم التواصل المسجل هو ${phone}.` }
      : { fr: 'Le numéro de contact n’est pas renseigné ici. Consultez le profil du cabinet pour joindre l’accueil.', ar: 'رقم التواصل غير مُدخل هنا. راجع ملف العيادة للتواصل مع الاستقبال.' },
    doctors: {
      fr: 'Les praticiens et spécialités dépendent du cabinet. Consultez la liste des praticiens ou contactez l’accueil pour savoir qui peut vous recevoir.',
      ar: 'الأطباء والتخصصات يختلفون حسب العيادة. راجع قائمة الأطباء أو تواصل مع الاستقبال لمعرفة الطبيب المناسب.',
    },
    insurance: {
      fr: 'Les assurances et modalités de remboursement varient selon le cabinet et votre contrat. Demandez confirmation à l’accueil avant votre visite.',
      ar: 'تختلف شركات التأمين والتعويض حسب العيادة وعقدك. يرجى التأكد من الاستقبال قبل الزيارة.',
    },
    payment: {
      fr: 'Les tarifs et moyens de paiement doivent être confirmés auprès de l’accueil. Aucun paiement n’est effectué dans cette simulation.',
      ar: 'يرجى التأكد من الأسعار وطرق الدفع لدى الاستقبال. لا تتم أي عملية دفع في هذه المحاكاة.',
    },
    prescription: {
      fr: 'Pour une ordonnance, un renouvellement ou une question sur un médicament, contactez votre praticien ou l’accueil. Je ne peux pas prescrire ni modifier un traitement.',
      ar: 'للوصفة الطبية أو تجديدها أو السؤال عن دواء، تواصل مع طبيبك أو الاستقبال. لا أستطيع وصف دواء أو تعديل علاج.',
    },
    results: {
      fr: 'Pour consulter des résultats ou un dossier médical, contactez directement le cabinet afin que votre identité soit vérifiée par l’équipe.',
      ar: 'للاطلاع على النتائج أو الملف الطبي، تواصل مباشرة مع العيادة للتحقق من هويتك من طرف الفريق.',
    },
    preparation: {
      fr: 'Les consignes dépendent du type de visite. Consultez les instructions reçues du cabinet ou appelez l’accueil avant de vous déplacer.',
      ar: 'تعليمات التحضير تختلف حسب نوع الزيارة. راجع تعليمات العيادة أو اتصل بالاستقبال قبل الحضور.',
    },
    newPatient: {
      fr: 'Pour une première visite, contactez l’accueil afin de vérifier les documents nécessaires et de créer votre dossier. Ne partagez pas d’informations médicales sensibles dans cette simulation.',
      ar: 'لأول زيارة، تواصل مع الاستقبال للتأكد من الوثائق المطلوبة وإنشاء ملفك. لا تشارك معلومات طبية حساسة في هذه المحاكاة.',
    },
    late: {
      fr: 'Si vous pensez arriver en retard, appelez le cabinet dès que possible. L’équipe vous confirmera si le rendez-vous peut être maintenu ou doit être déplacé.',
      ar: 'إذا كنت ستتأخر، اتصل بالعيادة في أقرب وقت. سيؤكد لك الفريق إمكانية الإبقاء على الموعد أو تغييره.',
    },
    waitTime: {
      fr: 'Le temps d’attente varie selon les consultations du jour et n’est pas disponible dans cette simulation. Appelez l’accueil pour connaître la situation actuelle.',
      ar: 'تختلف مدة الانتظار حسب مواعيد اليوم ولا تتوفر في هذه المحاكاة. اتصل بالاستقبال لمعرفة الوضع الحالي.',
    },
    privacy: {
      fr: 'Pour protéger votre confidentialité, l’équipe vérifiera votre identité avant de communiquer des informations personnelles ou médicales. Évitez de saisir ces informations dans cette simulation.',
      ar: 'لحماية خصوصيتك، سيتحقق الفريق من هويتك قبل مشاركة أي معلومات شخصية أو طبية. تجنب إدخال هذه المعلومات في هذه المحاكاة.',
    },
    languages: {
      fr: 'Les langues parlées par l’équipe dépendent du cabinet et ne sont pas renseignées ici. Contactez l’accueil pour vérifier si un membre de l’équipe peut vous accompagner.',
      ar: 'تعتمد اللغات التي يتحدث بها الفريق على العيادة ولا تتوفر هنا. تواصل مع الاستقبال للتأكد من توفر من يمكنه مساعدتك بلغتك.',
    },
    parking: {
      fr: 'Les informations de stationnement et d’accessibilité ne sont pas renseignées dans cette simulation. Contactez l’accueil pour les vérifier.',
      ar: 'معلومات مواقف السيارات وإمكانية الوصول غير متوفرة في هذه المحاكاة. تواصل مع الاستقبال للتأكد منها.',
    },
    telehealth: {
      fr: 'La disponibilité des téléconsultations dépend du cabinet et du praticien. Contactez l’accueil pour vérifier les options proposées.',
      ar: 'توفر الاستشارات عن بُعد يعتمد على العيادة والطبيب. تواصل مع الاستقبال لمعرفة الخيارات المتاحة.',
    },
    human: {
      fr: 'Bien sûr. Pour parler à une personne de l’équipe, appelez le numéro de contact du cabinet ou consultez son profil. Cette simulation ne transfère pas d’appel.',
      ar: 'بالطبع. للتحدث مع أحد أفراد الفريق، اتصل برقم العيادة أو راجع ملفها. هذه المحاكاة لا تحوّل المكالمات.',
    },
    greeting: {
      fr: `Bonjour${clinicName ? `, bienvenue chez ${clinicName}` : ''} ! Je peux vous renseigner sur les rendez-vous, les horaires, l’adresse, les praticiens et les démarches administratives.`,
      ar: `مرحباً${clinicName ? ` بك في ${clinicName}` : ''}! يمكنني مساعدتك بشأن المواعيد وساعات العمل والعنوان والأطباء والإجراءات الإدارية.`,
    },
    thanks: {
      fr: 'Avec plaisir. Avez-vous une autre question sur le cabinet ou un rendez-vous ?',
      ar: 'على الرحب والسعة. هل لديك سؤال آخر عن العيادة أو المواعيد؟',
    },
    goodbye: {
      fr: 'Merci d’avoir contacté le cabinet. Bonne journée !',
      ar: 'شكراً لتواصلك مع العيادة. نتمنى لك يوماً طيباً!',
    },
    default: {
      fr: 'Je peux vous aider pour les rendez-vous, les horaires, l’adresse, les praticiens, les assurances ou les démarches administratives. Pouvez-vous préciser votre question ?',
      ar: 'يمكنني مساعدتك بشأن المواعيد وساعات العمل والعنوان والأطباء والتأمين والإجراءات الإدارية. هل يمكنك توضيح سؤالك؟',
    },
  };

  const englishReplies = {
    emergency: 'If you may be in immediate danger or this is an emergency, contact local emergency services or go to an emergency department. This assistant cannot assess medical emergencies.',
    medical: 'I can’t diagnose symptoms or recommend treatment. A healthcare professional can advise you. Would you like help preparing an appointment request?',
    hours: 'The clinic’s exact hours are not set in this preview. Check the clinic profile or contact reception to confirm today’s hours.',
    booking: 'I can help prepare an appointment request. Tell us your preferred day, the general reason for the visit, and a practitioner’s name if you have one. This preview does not confirm or create a booking.',
    cancel: 'To cancel an appointment, contact reception with your name and appointment date. This preview does not change the schedule.',
    reschedule: 'To reschedule, tell reception your current appointment date and the times that work for you. I can help prepare the request, but I can’t change a booking here.',
    address: address ? `The clinic’s registered address is ${address}.` : 'The clinic address is not set in this preview. Check the clinic profile or contact reception.',
    phone: phone ? `The clinic’s registered contact number is ${phone}.` : 'The clinic contact number is not set here. Check the clinic profile to contact reception.',
    doctors: 'Practitioners and specialties depend on the clinic. Check the practitioner list or contact reception to ask who is available.',
    insurance: 'Insurance and reimbursement depend on the clinic and your policy. Please confirm coverage with reception before your visit.',
    payment: 'Please confirm fees and payment methods with reception. No payment is processed in this preview.',
    prescription: 'For a prescription, renewal, or medication question, contact your practitioner or reception. I can’t prescribe or change treatment.',
    results: 'To access test results or a medical record, contact the clinic so the team can verify your identity.',
    newPatient: 'For a first visit, contact reception to confirm which documents are needed and how to create your patient record. Do not share sensitive medical information in this preview.',
    preparation: 'Preparation instructions depend on the type of visit. Check the clinic’s instructions or call reception before you travel.',
    late: 'If you expect to arrive late, call the clinic as soon as possible. The team can confirm whether the appointment can go ahead or needs to be moved.',
    waitTime: 'Wait times vary with the day’s appointments and are not available in this preview. Contact reception for the current estimate.',
    privacy: 'To protect your privacy, the team will verify your identity before sharing personal or medical information. Avoid entering that information in this preview.',
    languages: 'Languages spoken by the team depend on the clinic and are not listed here. Contact reception to check whether someone can assist you in your language.',
    parking: 'Parking and accessibility information is not set in this preview. Contact reception to confirm what is available.',
    telehealth: 'Telehealth availability depends on the clinic and practitioner. Contact reception to check which options are offered.',
    human: 'Of course. To speak with a team member, call the clinic’s contact number or check its profile. This preview cannot transfer a call.',
    greeting: `Hello${clinicName ? `, welcome to ${clinicName}` : ''}! I can help with appointments, hours, the clinic address, practitioners, and administrative questions.`,
    thanks: 'You’re welcome. Do you have another question about the clinic or an appointment?',
    goodbye: 'Thank you for contacting the clinic. Have a good day!',
    default: 'I can help with appointments, hours, the clinic address, practitioners, insurance, and administrative questions. Could you add a little more detail?',
  };

  let intent = 'default';
  if (hasAny(text, ['urgence', 'urgent', 'emergency', 'emergency room', 'طوارئ', 'مستعجلات', 'خطر', 'نزيف', 'لا أستطيع التنفس', 'مستعجل', 'ما قادرش نتنفس', 'اختناق', 'ma9derch ntnafas', 'ma kan9drch ntnafas', 'kan7ess b khatar'])) intent = 'emergency';
  else if (hasAny(text, ['diagnostic', 'symptôme', 'symptomes', 'douleur', 'treatment', 'medical advice', 'diagnose', 'علاج', 'أعراض', 'اعراض', 'ألم', 'تشخيص', 'wach 3ndi', 'شنو عندي', 'kan7ess', 'kan7es', '3ndi wja3', 'kaywja3ni', 'kifach ndawi', 'kifach n3alej', 'chno ndir', 'عندي وجع'])) intent = 'medical';
  else if (hasAny(text, ['annuler', 'annulation', 'cancel', 'cancellation', 'إلغاء', 'الغاء', 'ألغي', 'bghit nlghi', 'bghit nannuler', 'bghit n cancel'])) intent = 'cancel';
  else if (hasAny(text, ['reporter', 'déplacer', 'deplacer', 'modifier mon rendez-vous', 'reschedule', 'change my appointment', 'تأجيل', 'تغيير الموعد', 'نغير الموعد', 'nbdel rdv', 'bghit nbdl rdv', 'nبدل الموعد'])) intent = 'reschedule';
  else if (hasAny(text, ['rendez-vous', 'rendez vous', 'rdv', 'appointment', 'book', 'booking', 'réserver', 'reserver', 'prendre un rendez', 'موعد', 'مواعيد', 'حجز', 'احجز', 'nakhod rdv', 'bghit rendez vous', 'bghit appointment', 'n9der nakhod', 'بغيت موعد', 'بغيت نحجز'])) intent = 'booking';
  else if (hasAny(text, ['horaire', 'horaires', 'heures', 'ouvert', 'ouvre', 'ferme', 'opening hours', 'business hours', 'open today', 'وقت العمل', 'ساعات العمل', 'أوقات العمل', 'اوقات العمل', 'متى تفتح', 'دوام', 'مفتوحة', 'ch7al sa3a', 'sa3a kat7ello', 'sa3at lkhdma', 'fach kat7ello', 'fach katseddo', 'wach maftou7in'])) intent = 'hours';
  else if (hasAny(text, ['adresse', 'location', 'address', 'where are you', 'où se trouve', 'map', 'عنوان', 'الموقع', 'فين كاينة', 'أين توجد', 'fin kayn', 'fin kayna', 'fin kaynin', 'l3onwan'])) intent = 'address';
  else if (hasAny(text, ['téléphone', 'telephone', 'phone number', 'contact', 'appeler', 'call you', 'رقم الهاتف', 'رقمكم', 'نتاصل', 'أتصل', 'اتصال', 'numero dyalkom', 'n3ayet likom', 'n3ayet'])) intent = 'phone';
  else if (hasAny(text, ['médecin', 'medecin', 'docteur', 'doctor', 'praticien', 'spécialité', 'specialite', 'services', 'طبيب', 'دكتور', 'الأطباء', 'التخصص', 'اختصاص', 'chkon kayn', 'chno les specialites'])) intent = 'doctors';
  else if (hasAny(text, ['assurance', 'mutuelle', 'insurance', 'coverage', 'remboursement', 'تأمين', 'التأمين', 'تعويض', 'wach kat9blo assurance', 'kat9blo mutuelle'])) intent = 'insurance';
  else if (hasAny(text, ['prix', 'tarif', 'coût', 'cout', 'payer', 'paiement', 'payment', 'price', 'fee', 'الثمن', 'ثمن', 'السعر', 'تكلفة', 'الدفع', 'الأداء', 'ch7al taman', 'ch7al prix', 'ch7al consultation'])) intent = 'payment';
  else if (hasAny(text, ['ordonnance', 'prescription', 'renouvellement', 'médicament', 'medicament', 'refill', 'وصفة', 'دواء', 'تجديد الدواء', 'dawa', 'renouveler traitement'])) intent = 'prescription';
  else if (hasAny(text, ['résultat', 'resultat', 'analyse', 'dossier médical', 'medical record', 'test result', 'نتائج', 'التحاليل', 'الملف الطبي'])) intent = 'results';
  else if (hasAny(text, ['premiere visite', 'first visit', 'nouveau patient', 'new patient', 'premier rendez-vous', 'awel mara', 'awal mara', 'dossier jdida'])) intent = 'newPatient';
  else if (hasAny(text, ['retard', 'late', 'running late', 'en retard', 'غادي نتأخر', 'متأخر', 'تأخر', 'ghadi nt2kher', 'ghadi nt2akher'])) intent = 'late';
  else if (hasAny(text, ['attente', 'wait time', 'waiting time', 'combien de temps', 'estimation', 'وقت الانتظار', 'مدة الانتظار', 'ch7al kanstna'])) intent = 'waitTime';
  else if (hasAny(text, ['confidentialité', 'confidentialite', 'privacy', 'données personnelles', 'personal information', 'خصوصية', 'سرية', 'معلوماتي الشخصية'])) intent = 'privacy';
  else if (hasAny(text, ['langue', 'languages', 'language', 'parlez anglais', 'parlez arabe', 'wach kathdro', 'kathdro anglais', 'اللغة'])) intent = 'languages';
  else if (hasAny(text, ['préparer', 'preparer', 'préparation', 'preparation', 'before my visit', 'what should i bring', 'documents', 'apporter', 'que dois je apporter', 'تحضير', 'قبل الموعد', 'وثائق', 'chno njib', 'ach njib'])) intent = 'preparation';
  else if (hasAny(text, ['parking', 'stationnement', 'accessible', 'accessibilité', 'accessibilite', 'موقف', 'مواقف', 'ولوج', 'parking fin', 'parkeer'])) intent = 'parking';
  else if (hasAny(text, ['visio', 'téléconsultation', 'teleconsultation', 'video consultation', 'online visit', 'عن بعد', 'استشارة عن بعد'])) intent = 'telehealth';
  else if (hasAny(text, ['personne', 'humain', 'agent', 'staff', 'human', 'representative', 'موظف', 'شخص حقيقي', 'بغيت نهضر'])) intent = 'human';
  else if (hasAny(text, ['bonjour', 'salut', 'hello', 'hi', 'good morning', 'مرحبا', 'السلام عليكم', 'سلام'])) intent = 'greeting';
  else if (hasAny(text, ['merci', 'thanks', 'thank you', 'شكرا', 'شكراً'])) intent = 'thanks';
  else if (hasAny(text, ['au revoir', 'bonne journée', 'goodbye', 'bye', 'مع السلامة', 'بسلامة'])) intent = 'goodbye';

  const reply = replyLanguage === 'en' ? englishReplies[intent] : replies[intent][replyLanguage] || replies[intent].fr;
  if (['emergency', 'medical', 'prescription', 'results'].includes(intent)) return { text: reply, language: replyLanguage, source: 'guided-faq' };
  if (approvedAnswer) return { text: approvedAnswer, language: replyLanguage, source: 'knowledge-base' };
  return { text: reply, language: replyLanguage, source: 'guided-faq' };
}

export const simulatorExamples = {
  en: [
    ['What are your opening hours?', 'hours'], ['I’d like to book an appointment', 'booking'], ['Where is the clinic?', 'address'],
    ['What is your phone number?', 'phone'], ['Do you accept my insurance?', 'insurance'], ['What are your fees?', 'payment'],
    ['How can I renew a prescription?', 'prescription'], ['How do I cancel my appointment?', 'cancel'], ['Can I reschedule my appointment?', 'reschedule'],
    ['What should I bring?', 'preparation'], ['This is my first visit', 'newPatient'], ['I may arrive late', 'late'],
    ['How long is the wait?', 'waitTime'], ['How can I get my test results?', 'results'], ['Is parking available?', 'parking'],
    ['Do you offer telehealth?', 'telehealth'], ['I’d like to speak to a person', 'human'],
  ],
  fr: [
    ['Quels sont vos horaires ?', 'hours'], ['Je voudrais prendre un rendez-vous', 'booking'], ['Où se trouve le cabinet ?', 'address'],
    ['Quel est votre numéro de téléphone ?', 'phone'], ['Acceptez-vous mon assurance ?', 'insurance'], ['Quels sont les tarifs ?', 'payment'],
    ['Comment renouveler une ordonnance ?', 'prescription'], ['Comment annuler mon rendez-vous ?', 'cancel'], ['Puis-je déplacer mon rendez-vous ?', 'reschedule'],
    ['Que dois-je apporter ?', 'preparation'], ['C’est ma première visite', 'newPatient'], ['Je vais arriver en retard', 'late'],
    ['Quel est le temps d’attente ?', 'waitTime'], ['Comment récupérer mes résultats ?', 'results'], ['Avez-vous un parking ?', 'parking'],
    ['Proposez-vous la téléconsultation ?', 'telehealth'], ['Je veux parler à quelqu’un', 'human'],
  ],
  ar: [
    ['ما هي ساعات العمل؟', 'hours'], ['أريد حجز موعد', 'booking'], ['أين يوجد عنوان العيادة؟', 'address'],
    ['ما رقم الهاتف؟', 'phone'], ['هل تقبلون التأمين؟', 'insurance'], ['كم ثمن الاستشارة؟', 'payment'],
    ['كيف أجدد وصفة طبية؟', 'prescription'], ['كيف ألغي موعدي؟', 'cancel'], ['هل يمكن تغيير موعدي؟', 'reschedule'],
    ['ما الوثائق التي يجب إحضارها؟', 'preparation'], ['هذه أول زيارة لي', 'newPatient'], ['سأتأخر عن الموعد', 'late'],
    ['كم مدة الانتظار؟', 'waitTime'], ['كيف أحصل على نتائج التحاليل؟', 'results'], ['هل يوجد موقف سيارات؟', 'parking'],
    ['هل تقدمون استشارة عن بعد؟', 'telehealth'], ['أريد التحدث إلى موظف', 'human'],
  ],
};
