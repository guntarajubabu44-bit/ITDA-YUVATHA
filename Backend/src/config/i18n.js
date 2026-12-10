export const SUPPORTED_LANGUAGES = Object.freeze(['en', 'te']);

const TELUGU_MESSAGES = Object.freeze({
  Success: 'విజయవంతమైంది',
  'Service health check passed': 'సేవ ఆరోగ్య తనిఖీ విజయవంతమైంది',
  'Validation failed': 'ధృవీకరణ విఫలమైంది',
  'Authentication required': 'ప్రమాణీకరణ అవసరం',
  'Authentication token missing': 'ప్రమాణీకరణ టోకెన్ లేదు',
  'Invalid access token': 'చెల్లని యాక్సెస్ టోకెన్',
  'Access token has expired': 'యాక్సెస్ టోకెన్ గడువు ముగిసింది',
  'You do not have permission to perform this action': 'ఈ చర్య చేయడానికి మీకు అనుమతి లేదు',
  'Too many requests, please try again later.':
    'అత్యధిక అభ్యర్థనలు వచ్చాయి. దయచేసి కొంత సమయం తర్వాత ప్రయత్నించండి.',
  'Internal server error': 'అంతర్గత సర్వర్ లోపం',
  'Districts fetched successfully': 'జిల్లాలు విజయవంతంగా పొందబడ్డాయి',
  'ITDAs fetched successfully': 'ఐటీడీఏ వివరాలు విజయవంతంగా పొందబడ్డాయి',
  'Mandals fetched successfully': 'మండలాలు విజయవంతంగా పొందబడ్డాయి',
  'Villages fetched successfully': 'గ్రామాలు విజయవంతంగా పొందబడ్డాయి',
  'Opportunities fetched successfully': 'అవకాశాలు విజయవంతంగా పొందబడ్డాయి',
  'Opportunity fetched successfully': 'అవకాశం వివరాలు విజయవంతంగా పొందబడ్డాయి',
  'Opportunity created successfully': 'అవకాశం విజయవంతంగా సృష్టించబడింది',
  'Opportunity updated successfully': 'అవకాశం విజయవంతంగా నవీకరించబడింది',
  'Opportunity deleted successfully': 'అవకాశం విజయవంతంగా తొలగించబడింది',
  'Recommended opportunities fetched successfully': 'మీకు సిఫార్సు చేయబడిన అవకాశాలు విజయవంతంగా పొందబడ్డాయి',
  'Notifications fetched successfully': 'నోటిఫికేషన్లు విజయవంతంగా పొందబడ్డాయి',
  'Unread notification count fetched': 'చదవని నోటిఫికేషన్ల సంఖ్య పొందబడింది',
  'Notification marked as read': 'నోటిఫికేషన్ చదివినట్లు గుర్తించబడింది',
  'All notifications marked as read': 'అన్ని నోటిఫికేషన్లు చదివినట్లు గుర్తించబడ్డాయి',
  'Application submitted successfully': 'దరఖాస్తు విజయవంతంగా సమర్పించబడింది',
  'Applications fetched successfully': 'దరఖాస్తులు విజయవంతంగా పొందబడ్డాయి',
  'Application fetched successfully': 'దరఖాస్తు వివరాలు విజయవంతంగా పొందబడ్డాయి',
  'Application withdrawn successfully': 'దరఖాస్తు విజయవంతంగా ఉపసంహరించబడింది',
  'Application status updated successfully': 'దరఖాస్తు స్థితి విజయవంతంగా నవీకరించబడింది',
  'You have already applied for this opportunity': 'మీరు ఇప్పటికే ఈ అవకాశానికి దరఖాస్తు చేశారు',
  'You are not eligible for this opportunity': 'మీరు ఈ అవకాశానికి అర్హులు కారు',
  'Support ticket created successfully': 'సహాయ టికెట్ విజయవంతంగా సృష్టించబడింది',
  'Support tickets fetched successfully': 'సహాయ టికెట్లు విజయవంతంగా పొందబడ్డాయి',
  'Support ticket fetched successfully': 'సహాయ టికెట్ వివరాలు విజయవంతంగా పొందబడ్డాయి',
  'Support ticket response added successfully': 'సహాయ టికెట్‌కు స్పందన విజయవంతంగా జోడించబడింది',
  'Support ticket status updated successfully': 'సహాయ టికెట్ స్థితి విజయవంతంగా నవీకరించబడింది',
  'Support ticket not found': 'సహాయ టికెట్ కనుగొనబడలేదు',
  'Dashboard analytics fetched successfully': 'డ్యాష్‌బోర్డ్ గణాంకాలు విజయవంతంగా పొందబడ్డాయి',
  'Admin staff account created successfully': 'అడ్మిన్ సిబ్బంది ఖాతా విజయవంతంగా సృష్టించబడింది',
  'Admin staff fetched successfully': 'అడ్మిన్ సిబ్బంది వివరాలు విజయవంతంగా పొందబడ్డాయి',
  'Admin staff updated successfully': 'అడ్మిన్ సిబ్బంది వివరాలు విజయవంతంగా నవీకరించబడ్డాయి',
  'Admin staff status updated successfully': 'అడ్మిన్ సిబ్బంది స్థితి విజయవంతంగా నవీకరించబడింది',
  'Registered youth fetched successfully': 'నమోదు చేసుకున్న యువత వివరాలు పొందబడ్డాయి',
  'Registered youth counts per ITDA fetched successfully': 'ఐటీడీఏ వారీగా నమోదైన యువత సంఖ్య పొందబడింది',
  'Youth profile fetched successfully': 'యువత ప్రొఫైల్ విజయవంతంగా పొందబడింది',
  'Audit logs fetched successfully': 'ఆడిట్ లాగ్‌లు విజయవంతంగా పొందబడ్డాయి',
});

/**
 * Resolves language preference ('te' | 'en') from query, custom header, or Accept-Language.
 */
export function resolveRequestLanguage(req) {
  const candidates = [
    req.query?.lang,
    req.headers?.['x-language'],
    req.headers?.['accept-language'],
  ];

  for (const candidate of candidates) {
    if (!candidate) continue;
    const normalized = String(candidate).toLowerCase().trim();
    if (normalized.startsWith('te')) return 'te';
    if (normalized.startsWith('en')) return 'en';
  }

  return 'en';
}

/**
 * Translates an API response message into the target language when available.
 */
export function translateMessage(message, lang = 'en') {
  if (!message || lang !== 'te') return message;

  if (TELUGU_MESSAGES[message]) {
    return TELUGU_MESSAGES[message];
  }

  if (message.startsWith('Route not found:')) {
    return `మార్గం కనుగొనబడలేదు: ${message.slice('Route not found:'.length).trim()}`;
  }

  return message;
}
