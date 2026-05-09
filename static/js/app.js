const video = document.getElementById("video");
const overlay = document.getElementById("overlay");
const captureCanvas = document.getElementById("capture");
const overlayCtx = overlay.getContext("2d");
const captureCtx = captureCanvas.getContext("2d");
const startCameraButton = document.getElementById("start-camera");
const toggleScanButton = document.getElementById("toggle-scan");
const cameraMessage = document.getElementById("camera-message");
const detectionState = document.getElementById("detection-state");
const languageSelect = document.getElementById("language-select");
const themeToggle = document.getElementById("theme-toggle");
const routeFromInput = document.getElementById("route-from");
const routeToInput = document.getElementById("route-to");
const findSafeRouteButton = document.getElementById("find-safe-route");
const safeRouteMessage = document.getElementById("safe-route-message");
const loginPanel = document.getElementById("login-panel");
const userPanel = document.getElementById("user-panel");
const loginNameInput = document.getElementById("login-name");
const loginContactInput = document.getElementById("login-contact");
const loginButton = document.getElementById("login-button");
const logoutButton = document.getElementById("logout-button");
const userName = document.getElementById("user-name");
const userContact = document.getElementById("user-contact");
const officerDepartment = document.getElementById("officer-department");
const officerContact = document.getElementById("officer-contact");
const reportType = document.getElementById("report-type");
const reportSeverity = document.getElementById("report-severity");
const reportNotes = document.getElementById("report-notes");
const reportImage = document.getElementById("report-image");
const reportImageStatus = document.getElementById("report-image-status");
const submitReportButton = document.getElementById("submit-report");
const reportMessage = document.getElementById("report-message");
const reportList = document.getElementById("report-list");
const complaintTotal = document.getElementById("complaint-total");
const complaintChart = document.getElementById("complaint-chart");
const severityChart = document.getElementById("severity-chart");
const geoDamageList = document.getElementById("geo-damage-list");
const hazardDataCount = document.getElementById("hazard-data-count");
const portalTotal = document.getElementById("portal-total");
const portalReview = document.getElementById("portal-review");
const portalSent = document.getElementById("portal-sent");
const portalLoginMessage = document.getElementById("portal-login-message");
const complaintStatusList = document.getElementById("complaint-status-list");
const shortcutLinks = document.querySelectorAll(".shortcut-link");

let stream = null;
let scanTimer = null;
let lastSpeechAt = 0;
let latestLocation = null;
let lastAlertMessage = "No active road warning.";
let lastAlertLevel = "idle";
let lastDetectionAt = 0;
const markers = new Map();
let routeLayers = [];
let latestHazards = [];
let currentUser = null;
let selectedLanguage = localStorage.getItem("road-hazard-language") || "en";
let selectedTheme = localStorage.getItem("road-hazard-theme") || "dark";
let speechVoices = [];

const ALERT_MESSAGES = {
  en: {
    idle: "No active road warning.",
    pothole: "Warning. Pothole ahead. Please slow down.",
    "road-crack": "Warning. Road crack ahead. Please drive carefully.",
    "speed-breaker": "Caution. Speed breaker ahead. Please slow down.",
    "road-hazard": "Warning. Road hazard ahead. Please slow down.",
  },
  hi: {
    idle: "कोई सक्रिय सड़क चेतावनी नहीं है।",
    pothole: "चेतावनी। आगे गड्ढा है। कृपया गाड़ी धीमी करें।",
    "road-crack": "चेतावनी। आगे सड़क पर दरार है। कृपया सावधानी से चलाएं।",
    "speed-breaker": "सावधान। आगे स्पीड ब्रेकर है। कृपया गाड़ी धीमी करें।",
    "road-hazard": "चेतावनी। आगे सड़क पर खतरा है। कृपया गाड़ी धीमी करें।",
  },
  te: {
    idle: "ప్రస్తుతం రోడ్ హెచ్చరిక లేదు.",
    pothole: "హెచ్చరిక. ముందుకు గుంత ఉంది. దయచేసి నెమ్మదిగా వెళ్లండి.",
    "road-crack": "హెచ్చరిక. ముందుకు రోడ్డులో చీలిక ఉంది. జాగ్రత్తగా వెళ్లండి.",
    "speed-breaker": "జాగ్రత్త. ముందుకు స్పీడ్ బ్రేకర్ ఉంది. దయచేసి నెమ్మదిగా వెళ్లండి.",
    "road-hazard": "హెచ్చరిక. ముందుకు రోడ్ ప్రమాదం ఉంది. దయచేసి నెమ్మదిగా వెళ్లండి.",
  },
  ta: {
    idle: "செயலில் சாலை எச்சரிக்கை இல்லை.",
    pothole: "எச்சரிக்கை. முன்பாக குழி உள்ளது. தயவு செய்து மெதுவாக செல்லவும்.",
    "road-crack": "எச்சரிக்கை. முன்பாக சாலை பிளவு உள்ளது. கவனமாக ஓட்டுங்கள்.",
    "speed-breaker": "கவனம். முன்பாக வேகத்தடை உள்ளது. தயவு செய்து மெதுவாக செல்லவும்.",
    "road-hazard": "எச்சரிக்கை. முன்பாக சாலை ஆபத்து உள்ளது. தயவு செய்து மெதுவாக செல்லவும்.",
  },
  kn: {
    idle: "ಸಕ್ರಿಯ ರಸ್ತೆ ಎಚ್ಚರಿಕೆ ಇಲ್ಲ.",
    pothole: "ಎಚ್ಚರಿಕೆ. ಮುಂದೆ ಗುಂಡಿ ಇದೆ. ದಯವಿಟ್ಟು ನಿಧಾನವಾಗಿ ಚಲಿಸಿ.",
    "road-crack": "ಎಚ್ಚರಿಕೆ. ಮುಂದೆ ರಸ್ತೆಯಲ್ಲಿ ಬಿರುಕು ಇದೆ. ಜಾಗ್ರತೆಯಿಂದ ಚಲಿಸಿ.",
    "speed-breaker": "ಜಾಗ್ರತೆ. ಮುಂದೆ ಸ್ಪೀಡ್ ಬ್ರೇಕರ್ ಇದೆ. ದಯವಿಟ್ಟು ನಿಧಾನವಾಗಿ ಚಲಿಸಿ.",
    "road-hazard": "ಎಚ್ಚರಿಕೆ. ಮುಂದೆ ರಸ್ತೆ ಅಪಾಯ ಇದೆ. ದಯವಿಟ್ಟು ನಿಧಾನವಾಗಿ ಚಲಿಸಿ.",
  },
  ml: {
    idle: "സജീവ റോഡ് മുന്നറിയിപ്പ് ഇല്ല.",
    pothole: "മുന്നറിയിപ്പ്. മുന്നിൽ കുഴിയുണ്ട്. ദയവായി വേഗം കുറയ്ക്കുക.",
    "road-crack": "മുന്നറിയിപ്പ്. മുന്നിൽ റോഡിൽ വിള്ളൽ ഉണ്ട്. ദയവായി ശ്രദ്ധിച്ച് ഓടിക്കുക.",
    "speed-breaker": "ജാഗ്രത. മുന്നിൽ സ്പീഡ് ബ്രേക്കർ ഉണ്ട്. ദയവായി വേഗം കുറയ്ക്കുക.",
    "road-hazard": "മുന്നറിയിപ്പ്. മുന്നിൽ റോഡ് അപകടം ഉണ്ട്. ദയവായി വേഗം കുറയ്ക്കുക.",
  },
};

const LANGUAGE_CODES = {
  en: "en-IN",
  hi: "hi-IN",
  te: "te-IN",
  ta: "ta-IN",
  kn: "kn-IN",
  ml: "ml-IN",
};

const SEVERITY_SCORE = { high: 3, medium: 2, low: 1 };
const LANGUAGE_NAMES = {
  en: "English",
  hi: "हिन्दी",
  te: "తెలుగు",
  ta: "தமிழ்",
  kn: "ಕನ್ನಡ",
  ml: "മലയാളം",
};

const UI_TRANSLATIONS = {
  en: {
    eyebrow: "AI Smart Road Monitoring",
    heroTitle: "Real-Time Road Hazard Detection and Driver Alert System",
    heroLead: "Live camera analysis, instant speech warnings, GPS-tagged hazard reports, and an interactive monitoring dashboard in one Flask application.",
    whiteTheme: "White Theme",
    blackTheme: "Black Theme",
    systemStatus: "System status",
    detectorMode: "Detector mode",
    storageMode: "Storage mode",
    modelNotLoaded: "Trained model not loaded.",
    userLogin: "User Login",
    loginHelp: "Login with mobile or email before reporting road damage.",
    nameOptional: "Name optional",
    nameRequired: "Full name required",
    emailOrMobile: "Email or mobile number",
    login: "Login",
    logout: "Logout",
    loggedInUser: "Logged in user",
    liveCamera: "Live Camera Feed",
    startCamera: "Start Camera",
    startDetection: "Start Detection",
    stopDetection: "Stop Detection",
    detectionOn: "Detection ON",
    detectionOff: "Detection OFF",
    language: "Language",
    cameraHelp: "Allow camera and location access to begin live pothole monitoring.",
    cameraActive: "Camera active. Start detection to scan frames for potholes.",
    cameraFailed: "Camera access failed. Check browser permissions and HTTPS or localhost usage.",
    hazardAnalytics: "Hazard Analytics",
    totalHazards: "Total Hazards",
    highRisk: "High Risk",
    mediumRisk: "Medium Risk",
    lowRisk: "Low Risk",
    recommendedRoutes: "Recommended Routes",
    checkingRoads: "Checking roads...",
    mappedHazards: "mapped hazards",
    hazardMap: "Hazard Map",
    from: "From",
    to: "To",
    fromPlaceholder: "Current location or city",
    toPlaceholder: "Destination city or place",
    findSafeRoute: "Find Safe Route",
    safeRouteIdle: "Enter source and destination to get a safer road recommendation.",
    routeMissing: "Please enter both source and destination.",
    routeLoading: "Finding safer routes and checking nearby hazards...",
    routeSuccess: "Safest route recommended",
    about: "about",
    minutes: "min",
    hazardScore: "hazard score",
    routeFailed: "Could not find a safe route right now.",
    reportOfficer: "Report To Road Officer",
    roadDepartment: "Road Maintenance Department",
    officerStored: "Reports are stored in the database for officer review.",
    officerConfigured: "Officer contact is configured for submitted reports.",
    damageType: "Damage type",
    pothole: "Pothole",
    roadCrack: "Road crack",
    speedBreaker: "Unsafe speed breaker",
    roadDamage: "Other road damage",
    severity: "Severity",
    high: "High",
    medium: "Medium",
    low: "Low",
    notes: "Notes",
    notesPlaceholder: "Example: Large pothole near bus stop",
    roadImage: "Geotagged road image",
    roadImageHelp: "Upload a road situation photo. Current GPS will be attached when available.",
    roadImageSelected: "Image ready for upload",
    roadImageTooLarge: "Image is too large. Please upload an image under 5 MB.",
    photoAttached: "Photo attached",
    submitReport: "Submit Report",
    reportIdle: "Login and allow location to send a road-damage report.",
    reportReady: "Ready to submit road-damage reports.",
    loginFirst: "Please login with mobile or email first.",
    reportSubmitting: "Submitting report for officer review...",
    reportFailed: "Report could not be submitted.",
    reportSaved: "Report saved. Status",
    recentDetections: "Recent Detections",
    type: "Type",
    confidence: "Confidence",
    gps: "GPS",
    time: "Time",
    unavailable: "Unavailable",
    gpsUnavailable: "GPS unavailable",
    noNotes: "No notes added.",
    priority: "priority",
    highPriority: "High priority",
    mediumPriority: "Medium priority",
    lowPriority: "Low priority",
    avoidHighRisk: "Avoid high-risk stretch",
    cautionRoute: "Use caution route",
    clearRoute: "Primary route looks clear",
    avoidHighRiskMessage: "Choose a nearby alternate road if possible. Multiple severe hazards are reported on this stretch.",
    cautionRouteMessage: "This route is usable, but slow down and keep extra braking distance around marked hazards.",
    clearRouteMessage: "No high-risk GPS hazards are active in the latest records. Continue scanning while driving.",
    noRiskyGps: "No risky GPS point found",
    topWatchPoints: "Top road watch points",
    risk: "risk",
    complaintGraphs: "Complaint & Damage Graphs",
    complaintsToOfficer: "Complaints to officer",
    damageBySeverity: "Damage by severity",
    submitted: "Submitted",
    sentToOfficer: "Sent",
    savedForReview: "Review",
    geotaggedDamage: "Geotagged road damage",
    damage: "damage",
    navDashboard: "Dashboard",
    navComplaint: "Report Complaint",
    navGovPortal: "Gov Portal",
    govPortalTitle: "Official Government Complaint Portal",
    verifiedPortal: "Verified citizen service",
    roadAuthority: "Road Maintenance Authority",
    portalHelp: "Registered users can track every submitted road-damage complaint with complaint ID, review status, and officer notification state.",
    registeredComplaints: "Registered complaints",
    underReview: "Under review",
    officerUpdated: "Officer updated",
    portalLoginHelp: "Login with your registered email or mobile number to view complaint status.",
    noComplaints: "No registered complaints for this user yet.",
    complaintId: "Complaint ID",
    registeredOn: "Registered on",
    complaintStatus: "Complaint status",
    officerStatus: "Officer status",
    savedForOfficerReview: "Saved for officer review",
    sentToOfficerStatus: "Sent to officer",
  },
  hi: {
    eyebrow: "एआई स्मार्ट सड़क निगरानी",
    heroTitle: "रीयल-टाइम सड़क खतरा पहचान और चालक चेतावनी प्रणाली",
    heroLead: "लाइव कैमरा विश्लेषण, तुरंत आवाज चेतावनी, GPS-टैग की गई खतरा रिपोर्ट और इंटरैक्टिव डैशबोर्ड एक ही Flask ऐप में.",
    whiteTheme: "सफेद थीम",
    blackTheme: "काली थीम",
    systemStatus: "सिस्टम स्थिति",
    detectorMode: "डिटेक्टर मोड",
    storageMode: "स्टोरेज मोड",
    modelNotLoaded: "प्रशिक्षित मॉडल लोड नहीं हुआ.",
    userLogin: "यूज़र लॉगिन",
    loginHelp: "सड़क क्षति रिपोर्ट करने से पहले मोबाइल या ईमेल से लॉगिन करें.",
    nameOptional: "नाम वैकल्पिक",
    nameRequired: "पूरा नाम आवश्यक",
    emailOrMobile: "ईमेल या मोबाइल नंबर",
    login: "लॉगिन",
    logout: "लॉगआउट",
    loggedInUser: "लॉगिन किया हुआ यूज़र",
    liveCamera: "लाइव कैमरा फ़ीड",
    startCamera: "कैमरा शुरू करें",
    startDetection: "डिटेक्शन शुरू करें",
    stopDetection: "डिटेक्शन रोकें",
    detectionOn: "डिटेक्शन चालू",
    detectionOff: "डिटेक्शन बंद",
    language: "भाषा",
    cameraHelp: "लाइव गड्ढा निगरानी शुरू करने के लिए कैमरा और लोकेशन अनुमति दें.",
    cameraActive: "कैमरा सक्रिय है. गड्ढे स्कैन करने के लिए डिटेक्शन शुरू करें.",
    cameraFailed: "कैमरा एक्सेस विफल. ब्राउज़र अनुमति और localhost/HTTPS जांचें.",
    hazardAnalytics: "खतरा विश्लेषण",
    totalHazards: "कुल खतरे",
    highRisk: "उच्च जोखिम",
    mediumRisk: "मध्यम जोखिम",
    lowRisk: "कम जोखिम",
    recommendedRoutes: "अनुशंसित मार्ग",
    checkingRoads: "सड़कों की जांच हो रही है...",
    mappedHazards: "मैप किए गए खतरे",
    hazardMap: "खतरा मानचित्र",
    from: "से",
    to: "तक",
    fromPlaceholder: "वर्तमान स्थान या शहर",
    toPlaceholder: "गंतव्य शहर या स्थान",
    findSafeRoute: "सुरक्षित मार्ग खोजें",
    safeRouteIdle: "सुरक्षित सड़क सुझाव के लिए स्रोत और गंतव्य दर्ज करें.",
    routeMissing: "कृपया स्रोत और गंतव्य दोनों दर्ज करें.",
    routeLoading: "सुरक्षित मार्ग और आसपास के खतरे जांचे जा रहे हैं...",
    routeSuccess: "अनुशंसित सुरक्षित मार्ग",
    about: "लगभग",
    minutes: "मिनट",
    hazardScore: "खतरा स्कोर",
    routeFailed: "अभी सुरक्षित मार्ग नहीं मिल सका.",
    reportOfficer: "सड़क अधिकारी को रिपोर्ट करें",
    roadDepartment: "सड़क रखरखाव विभाग",
    officerStored: "रिपोर्ट अधिकारी समीक्षा के लिए डेटाबेस में सहेजी जाती हैं.",
    officerConfigured: "सबमिट की गई रिपोर्ट के लिए अधिकारी संपर्क कॉन्फ़िगर है.",
    damageType: "क्षति का प्रकार",
    pothole: "गड्ढा",
    roadCrack: "सड़क दरार",
    speedBreaker: "असुरक्षित स्पीड ब्रेकर",
    roadDamage: "अन्य सड़क क्षति",
    severity: "गंभीरता",
    high: "उच्च",
    medium: "मध्यम",
    low: "कम",
    notes: "नोट्स",
    notesPlaceholder: "उदाहरण: बस स्टॉप के पास बड़ा गड्ढा",
    submitReport: "रिपोर्ट सबमिट करें",
    reportIdle: "सड़क क्षति रिपोर्ट भेजने के लिए लॉगिन करें और लोकेशन अनुमति दें.",
    reportReady: "सड़क क्षति रिपोर्ट सबमिट करने के लिए तैयार.",
    loginFirst: "पहले मोबाइल या ईमेल से लॉगिन करें.",
    reportSubmitting: "अधिकारी समीक्षा के लिए रिपोर्ट सबमिट हो रही है...",
    reportFailed: "रिपोर्ट सबमिट नहीं हो सकी.",
    reportSaved: "रिपोर्ट सहेजी गई. स्थिति",
    recentDetections: "हाल की पहचान",
    type: "प्रकार",
    confidence: "विश्वास",
    gps: "GPS",
    time: "समय",
    unavailable: "उपलब्ध नहीं",
    gpsUnavailable: "GPS उपलब्ध नहीं",
    noNotes: "कोई नोट नहीं जोड़ा गया.",
    priority: "प्राथमिकता",
    highPriority: "उच्च प्राथमिकता",
    mediumPriority: "मध्यम प्राथमिकता",
    lowPriority: "कम प्राथमिकता",
    avoidHighRisk: "उच्च जोखिम वाले हिस्से से बचें",
    cautionRoute: "सावधानी वाला मार्ग लें",
    clearRoute: "मुख्य मार्ग साफ दिखता है",
    avoidHighRiskMessage: "संभव हो तो पास की वैकल्पिक सड़क चुनें. इस हिस्से में कई गंभीर खतरे रिपोर्ट हुए हैं.",
    cautionRouteMessage: "यह मार्ग उपयोग योग्य है, लेकिन चिन्हित खतरों के पास गति कम रखें और ब्रेक दूरी बढ़ाएं.",
    clearRouteMessage: "नवीनतम रिकॉर्ड में उच्च जोखिम वाले GPS खतरे सक्रिय नहीं हैं. ड्राइव करते समय स्कैन जारी रखें.",
    noRiskyGps: "जोखिम वाला GPS बिंदु नहीं मिला",
    topWatchPoints: "मुख्य सड़क निगरानी बिंदु",
    risk: "जोखिम",
    complaintGraphs: "शिकायत और क्षति ग्राफ",
    complaintsToOfficer: "अधिकारी को शिकायतें",
    damageBySeverity: "गंभीरता के अनुसार क्षति",
    submitted: "सबमिट",
    sentToOfficer: "भेजी गई",
    savedForReview: "समीक्षा",
    geotaggedDamage: "जियो-टैग सड़क क्षति",
    damage: "क्षति",
  },
  te: {
    eyebrow: "ఏఐ స్మార్ట్ రోడ్ మానిటరింగ్",
    heroTitle: "రియల్-టైమ్ రోడ్ ప్రమాద గుర్తింపు మరియు డ్రైవర్ హెచ్చరిక వ్యవస్థ",
    heroLead: "లైవ్ కెమెరా విశ్లేషణ, వెంటనే వాయిస్ హెచ్చరికలు, GPS ట్యాగ్ చేసిన ప్రమాద నివేదికలు మరియు ఇంటరాక్టివ్ డాష్‌బోర్డ్ ఒకే Flask యాప్‌లో.",
    whiteTheme: "తెలుపు థీమ్",
    blackTheme: "నలుపు థీమ్",
    systemStatus: "సిస్టమ్ స్థితి",
    detectorMode: "డిటెక్టర్ మోడ్",
    storageMode: "స్టోరేజ్ మోడ్",
    modelNotLoaded: "శిక్షణ పొందిన మోడల్ లోడ్ కాలేదు.",
    userLogin: "యూజర్ లాగిన్",
    loginHelp: "రోడ్ డ్యామేజ్ రిపోర్ట్ చేయడానికి ముందు మొబైల్ లేదా ఇమెయిల్‌తో లాగిన్ చేయండి.",
    nameOptional: "పేరు ఐచ్ఛికం",
    nameRequired: "పూర్తి పేరు అవసరం",
    emailOrMobile: "ఇమెయిల్ లేదా మొబైల్ నంబర్",
    login: "లాగిన్",
    logout: "లాగౌట్",
    loggedInUser: "లాగిన్ అయిన యూజర్",
    liveCamera: "లైవ్ కెమెరా ఫీడ్",
    startCamera: "కెమెరా ప్రారంభించండి",
    startDetection: "గుర్తింపు ప్రారంభించండి",
    stopDetection: "గుర్తింపు ఆపండి",
    detectionOn: "గుర్తింపు ఆన్",
    detectionOff: "గుర్తింపు ఆఫ్",
    language: "భాష",
    cameraHelp: "లైవ్ గుంతల మానిటరింగ్ ప్రారంభించడానికి కెమెరా మరియు లొకేషన్ అనుమతి ఇవ్వండి.",
    cameraActive: "కెమెరా సక్రియంగా ఉంది. గుంతలను స్కాన్ చేయడానికి గుర్తింపు ప్రారంభించండి.",
    cameraFailed: "కెమెరా యాక్సెస్ విఫలమైంది. బ్రౌజర్ అనుమతులు మరియు localhost/HTTPS చెక్ చేయండి.",
    hazardAnalytics: "ప్రమాద విశ్లేషణ",
    totalHazards: "మొత్తం ప్రమాదాలు",
    highRisk: "అధిక ప్రమాదం",
    mediumRisk: "మధ్యస్థ ప్రమాదం",
    lowRisk: "తక్కువ ప్రమాదం",
    recommendedRoutes: "సిఫారసు చేసిన మార్గాలు",
    checkingRoads: "రోడ్లు చెక్ చేస్తున్నాం...",
    mappedHazards: "మ్యాప్ చేసిన ప్రమాదాలు",
    hazardMap: "ప్రమాద మ్యాప్",
    from: "నుండి",
    to: "వరకు",
    fromPlaceholder: "ప్రస్తుత లొకేషన్ లేదా నగరం",
    toPlaceholder: "గమ్యస్థాన నగరం లేదా ప్రదేశం",
    findSafeRoute: "సురక్షిత మార్గం కనుగొనండి",
    safeRouteIdle: "సురక్షిత మార్గ సిఫారసు కోసం మూలం మరియు గమ్యం నమోదు చేయండి.",
    routeMissing: "దయచేసి మూలం మరియు గమ్యం రెండూ నమోదు చేయండి.",
    routeLoading: "సురక్షిత మార్గాలు మరియు సమీప ప్రమాదాలు చెక్ చేస్తున్నాం...",
    routeSuccess: "సిఫారసు చేసిన సురక్షిత మార్గం",
    about: "సుమారు",
    minutes: "నిమి",
    hazardScore: "ప్రమాద స్కోర్",
    routeFailed: "ఇప్పుడు సురక్షిత మార్గం కనుగొనలేకపోయాం.",
    reportOfficer: "రోడ్ అధికారికి రిపోర్ట్ చేయండి",
    roadDepartment: "రోడ్ మెయింటెనెన్స్ విభాగం",
    officerStored: "రిపోర్టులు అధికారుల పరిశీలన కోసం డేటాబేస్‌లో సేవ్ అవుతాయి.",
    officerConfigured: "సమర్పించిన రిపోర్టులకు అధికారి కాంటాక్ట్ కాన్ఫిగర్ చేయబడింది.",
    damageType: "నష్టం రకం",
    pothole: "గుంత",
    roadCrack: "రోడ్ చీలిక",
    speedBreaker: "సురక్షితం కాని స్పీడ్ బ్రేకర్",
    roadDamage: "ఇతర రోడ్ నష్టం",
    severity: "తీవ్రత",
    high: "అధిక",
    medium: "మధ్యస్థ",
    low: "తక్కువ",
    notes: "గమనికలు",
    notesPlaceholder: "ఉదా: బస్ స్టాప్ దగ్గర పెద్ద గుంత",
    submitReport: "రిపోర్ట్ సమర్పించండి",
    reportIdle: "రోడ్ డ్యామేజ్ రిపోర్ట్ పంపడానికి లాగిన్ చేసి లొకేషన్ అనుమతి ఇవ్వండి.",
    reportReady: "రోడ్ డ్యామేజ్ రిపోర్ట్ సమర్పించడానికి సిద్ధం.",
    loginFirst: "ముందుగా మొబైల్ లేదా ఇమెయిల్‌తో లాగిన్ చేయండి.",
    reportSubmitting: "అధికారుల పరిశీలన కోసం రిపోర్ట్ సమర్పిస్తున్నాం...",
    reportFailed: "రిపోర్ట్ సమర్పించలేకపోయాం.",
    reportSaved: "రిపోర్ట్ సేవ్ అయింది. స్థితి",
    recentDetections: "ఇటీవలి గుర్తింపులు",
    type: "రకం",
    confidence: "నమ్మకం",
    gps: "GPS",
    time: "సమయం",
    unavailable: "లభ్యం కాదు",
    gpsUnavailable: "GPS లభ్యం కాదు",
    noNotes: "గమనికలు లేవు.",
    priority: "ప్రాధాన్యత",
    highPriority: "అధిక ప్రాధాన్యత",
    mediumPriority: "మధ్యస్థ ప్రాధాన్యత",
    lowPriority: "తక్కువ ప్రాధాన్యత",
    avoidHighRisk: "అధిక ప్రమాద ప్రాంతాన్ని తప్పించండి",
    cautionRoute: "జాగ్రత్త మార్గం వాడండి",
    clearRoute: "ప్రధాన మార్గం సురక్షితంగా ఉంది",
    avoidHighRiskMessage: "సాధ్యమైతే సమీప ప్రత్యామ్నాయ రోడ్ ఎంచుకోండి. ఈ భాగంలో చాలా తీవ్రమైన ప్రమాదాలు రిపోర్ట్ అయ్యాయి.",
    cautionRouteMessage: "ఈ మార్గం వాడవచ్చు, కానీ గుర్తించిన ప్రమాదాల దగ్గర వేగం తగ్గించి బ్రేకింగ్ దూరం ఉంచండి.",
    clearRouteMessage: "తాజా రికార్డుల్లో అధిక ప్రమాద GPS పాయింట్లు లేవు. డ్రైవ్ చేస్తూ స్కాన్ కొనసాగించండి.",
    noRiskyGps: "ప్రమాదకర GPS పాయింట్ లేదు",
    topWatchPoints: "ముఖ్య రోడ్ గమనిక పాయింట్లు",
    risk: "ప్రమాదం",
    complaintGraphs: "ఫిర్యాదు & నష్టం గ్రాఫ్‌లు",
    complaintsToOfficer: "అధికారికి ఫిర్యాదులు",
    damageBySeverity: "తీవ్రత ఆధారంగా నష్టం",
    submitted: "సమర్పించబడింది",
    sentToOfficer: "పంపబడింది",
    savedForReview: "రివ్యూ",
    geotaggedDamage: "జియోట్యాగ్ రోడ్ నష్టం",
    damage: "నష్టం",
  },
  ta: {
    eyebrow: "ஏஐ ஸ்மார்ட் சாலை கண்காணிப்பு",
    heroTitle: "நேரடி சாலை அபாய கண்டறிதல் மற்றும் ஓட்டுநர் எச்சரிக்கை அமைப்பு",
    heroLead: "லைவ் கேமரா பகுப்பாய்வு, உடனடி குரல் எச்சரிக்கைகள், GPS குறியிடப்பட்ட அபாய அறிக்கைகள் மற்றும் இன்டர்ஆக்டிவ் டாஷ்போர்டு ஒரே Flask செயலியில்.",
    whiteTheme: "வெள்ளை தீம்",
    blackTheme: "கருப்பு தீம்",
    systemStatus: "சிஸ்டம் நிலை",
    detectorMode: "கண்டறிதல் முறை",
    storageMode: "சேமிப்பு முறை",
    modelNotLoaded: "பயிற்சி பெற்ற மாடல் ஏற்றப்படவில்லை.",
    userLogin: "பயனர் உள்நுழைவு",
    loginHelp: "சாலை சேதத்தை புகாரளிக்கும் முன் மொபைல் அல்லது மின்னஞ்சல் மூலம் உள்நுழையுங்கள்.",
    nameOptional: "பெயர் விருப்பம்",
    nameRequired: "முழு பெயர் அவசியம்",
    emailOrMobile: "மின்னஞ்சல் அல்லது மொபைல் எண்",
    login: "உள்நுழை",
    logout: "வெளியேறு",
    loggedInUser: "உள்நுழைந்த பயனர்",
    liveCamera: "லைவ் கேமரா காட்சி",
    startCamera: "கேமரா தொடங்கு",
    startDetection: "கண்டறிதலை தொடங்கு",
    stopDetection: "கண்டறிதலை நிறுத்து",
    detectionOn: "கண்டறிதல் ஆன்",
    detectionOff: "கண்டறிதல் ஆஃப்",
    language: "மொழி",
    cameraHelp: "லைவ் குழி கண்காணிப்பை தொடங்க கேமரா மற்றும் இட அனுமதி அளிக்கவும்.",
    cameraActive: "கேமரா செயல்படுகிறது. குழிகளை ஸ்கேன் செய்ய கண்டறிதலை தொடங்கவும்.",
    cameraFailed: "கேமரா அணுகல் தோல்வி. உலாவி அனுமதி மற்றும் localhost/HTTPS சரிபார்க்கவும்.",
    hazardAnalytics: "அபாய பகுப்பாய்வு",
    totalHazards: "மொத்த அபாயங்கள்",
    highRisk: "அதிக அபாயம்",
    mediumRisk: "நடுத்தர அபாயம்",
    lowRisk: "குறைந்த அபாயம்",
    recommendedRoutes: "பரிந்துரைக்கப்பட்ட பாதைகள்",
    checkingRoads: "சாலைகள் சரிபார்க்கப்படுகிறது...",
    mappedHazards: "வரைபட அபாயங்கள்",
    hazardMap: "அபாய வரைபடம்",
    from: "இருந்து",
    to: "வரை",
    fromPlaceholder: "தற்போதைய இடம் அல்லது நகரம்",
    toPlaceholder: "இலக்கு நகரம் அல்லது இடம்",
    findSafeRoute: "பாதுகாப்பான பாதை தேடு",
    safeRouteIdle: "பாதுகாப்பான சாலை பரிந்துரைக்கு தொடக்கம் மற்றும் இலக்கு இடத்தை உள்ளிடவும்.",
    routeMissing: "தொடக்கம் மற்றும் இலக்கு இரண்டையும் உள்ளிடவும்.",
    routeLoading: "பாதுகாப்பான பாதைகள் மற்றும் அருகிலுள்ள அபாயங்கள் சரிபார்க்கப்படுகிறது...",
    routeSuccess: "பரிந்துரைக்கப்பட்ட பாதுகாப்பான பாதை",
    about: "சுமார்",
    minutes: "நிமி",
    hazardScore: "அபாய மதிப்பெண்",
    routeFailed: "இப்போது பாதுகாப்பான பாதை கண்டுபிடிக்க முடியவில்லை.",
    reportOfficer: "சாலை அதிகாரிக்கு புகாரளிக்கவும்",
    roadDepartment: "சாலை பராமரிப்பு துறை",
    officerStored: "அதிகாரி ஆய்வுக்காக புகார்கள் தரவுத்தளத்தில் சேமிக்கப்படும்.",
    officerConfigured: "சமர்ப்பிக்கப்பட்ட புகார்களுக்கு அதிகாரி தொடர்பு அமைக்கப்பட்டுள்ளது.",
    damageType: "சேத வகை",
    pothole: "குழி",
    roadCrack: "சாலை பிளவு",
    speedBreaker: "பாதுகாப்பற்ற வேகத்தடை",
    roadDamage: "மற்ற சாலை சேதம்",
    severity: "தீவிரம்",
    high: "அதிக",
    medium: "நடுத்தர",
    low: "குறைந்த",
    notes: "குறிப்புகள்",
    notesPlaceholder: "உதா: பேருந்து நிறுத்தம் அருகே பெரிய குழி",
    submitReport: "புகார் சமர்ப்பி",
    reportIdle: "சாலை சேத புகார் அனுப்ப உள்நுழைந்து இட அனுமதி அளிக்கவும்.",
    reportReady: "சாலை சேத புகார் சமர்ப்பிக்க தயார்.",
    loginFirst: "முதலில் மொபைல் அல்லது மின்னஞ்சல் மூலம் உள்நுழையுங்கள்.",
    reportSubmitting: "அதிகாரி ஆய்வுக்காக புகார் சமர்ப்பிக்கப்படுகிறது...",
    reportFailed: "புகார் சமர்ப்பிக்க முடியவில்லை.",
    reportSaved: "புகார் சேமிக்கப்பட்டது. நிலை",
    recentDetections: "சமீபத்திய கண்டறிதல்கள்",
    type: "வகை",
    confidence: "நம்பிக்கை",
    gps: "GPS",
    time: "நேரம்",
    unavailable: "கிடைக்கவில்லை",
    gpsUnavailable: "GPS கிடைக்கவில்லை",
    noNotes: "குறிப்புகள் இல்லை.",
    priority: "முன்னுரிமை",
    highPriority: "அதிக முன்னுரிமை",
    mediumPriority: "நடுத்தர முன்னுரிமை",
    lowPriority: "குறைந்த முன்னுரிமை",
    avoidHighRisk: "அதிக அபாய பகுதியை தவிர்க்கவும்",
    cautionRoute: "எச்சரிக்கை பாதையை பயன்படுத்தவும்",
    clearRoute: "முக்கிய பாதை பாதுகாப்பாக தெரிகிறது",
    avoidHighRiskMessage: "முடிந்தால் அருகிலுள்ள மாற்று சாலையை தேர்வு செய்யவும். இந்த பகுதியில் பல கடுமையான அபாயங்கள் பதிவாகியுள்ளன.",
    cautionRouteMessage: "இந்த பாதை பயன்படுத்தலாம், ஆனால் குறிக்கப்பட்ட அபாயங்களுக்கு அருகில் வேகத்தை குறைத்து கூடுதல் பிரேக் தூரம் வைத்துக்கொள்ளவும்.",
    clearRouteMessage: "சமீபத்திய பதிவுகளில் அதிக அபாய GPS புள்ளிகள் இல்லை. ஓட்டும் போது ஸ்கேன் தொடரவும்.",
    noRiskyGps: "அபாய GPS புள்ளி இல்லை",
    topWatchPoints: "முக்கிய சாலை கவனிப்பு புள்ளிகள்",
    risk: "அபாயம்",
    complaintGraphs: "புகார் & சேத வரைபடங்கள்",
    complaintsToOfficer: "அதிகாரிக்கு புகார்கள்",
    damageBySeverity: "தீவிரம் அடிப்படையிலான சேதம்",
    submitted: "சமர்ப்பிக்கப்பட்டது",
    sentToOfficer: "அனுப்பப்பட்டது",
    savedForReview: "ஆய்வு",
    geotaggedDamage: "ஜியோடேக் சாலை சேதம்",
    damage: "சேதம்",
  },
  kn: {
    eyebrow: "ಎಐ ಸ್ಮಾರ್ಟ್ ರಸ್ತೆ ಮೇಲ್ವಿಚಾರಣೆ",
    heroTitle: "ನೈಜ-ಸಮಯದ ರಸ್ತೆ ಅಪಾಯ ಪತ್ತೆ ಮತ್ತು ಚಾಲಕ ಎಚ್ಚರಿಕೆ ವ್ಯವಸ್ಥೆ",
    heroLead: "ಲೈವ್ ಕ್ಯಾಮೆರಾ ವಿಶ್ಲೇಷಣೆ, ತಕ್ಷಣದ ಧ್ವನಿ ಎಚ್ಚರಿಕೆಗಳು, ಜಿಪಿಎಸ್ ಹೊಂದಿದ ಅಪಾಯ ವರದಿಗಳು ಮತ್ತು ಸಂವಾದಾತ್ಮಕ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಒಂದೇ Flask ಅಪ್ಲಿಕೇಶನ್‌ನಲ್ಲಿ.",
    whiteTheme: "ಬಿಳಿ ಥೀಮ್",
    blackTheme: "ಕಪ್ಪು ಥೀಮ್",
    systemStatus: "ವ್ಯವಸ್ಥೆಯ ಸ್ಥಿತಿ",
    detectorMode: "ಪತ್ತೆ ವಿಧಾನ",
    storageMode: "ಸಂಗ್ರಹ ವಿಧಾನ",
    modelNotLoaded: "ತರಬೇತಿ ಪಡೆದ ಮಾದರಿ ಲೋಡ್ ಆಗಿಲ್ಲ.",
    userLogin: "ಬಳಕೆದಾರ ಲಾಗಿನ್",
    loginHelp: "ರಸ್ತೆ ಹಾನಿ ವರದಿ ಮಾಡುವ ಮೊದಲು ಮೊಬೈಲ್ ಅಥವಾ ಇಮೇಲ್ ಮೂಲಕ ಲಾಗಿನ್ ಮಾಡಿ.",
    nameOptional: "ಹೆಸರು ಐಚ್ಛಿಕ",
    nameRequired: "ಪೂರ್ಣ ಹೆಸರು ಅಗತ್ಯ",
    emailOrMobile: "ಇಮೇಲ್ ಅಥವಾ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ",
    login: "ಲಾಗಿನ್",
    logout: "ಲಾಗೌಟ್",
    loggedInUser: "ಲಾಗಿನ್ ಆದ ಬಳಕೆದಾರ",
    liveCamera: "ಲೈವ್ ಕ್ಯಾಮೆರಾ ದೃಶ್ಯ",
    startCamera: "ಕ್ಯಾಮೆರಾ ಪ್ರಾರಂಭಿಸಿ",
    startDetection: "ಪತ್ತೆ ಪ್ರಾರಂಭಿಸಿ",
    stopDetection: "ಪತ್ತೆ ನಿಲ್ಲಿಸಿ",
    detectionOn: "ಪತ್ತೆ ಆನ್",
    detectionOff: "ಪತ್ತೆ ಆಫ್",
    language: "ಭಾಷೆ",
    cameraHelp: "ಲೈವ್ ಗುಂಡಿ ಮೇಲ್ವಿಚಾರಣೆ ಪ್ರಾರಂಭಿಸಲು ಕ್ಯಾಮೆರಾ ಮತ್ತು ಸ್ಥಳ ಅನುಮತಿ ನೀಡಿ.",
    cameraActive: "ಕ್ಯಾಮೆರಾ ಸಕ್ರಿಯವಾಗಿದೆ. ಗುಂಡಿಗಳನ್ನು ಸ್ಕ್ಯಾನ್ ಮಾಡಲು ಪತ್ತೆ ಪ್ರಾರಂಭಿಸಿ.",
    cameraFailed: "ಕ್ಯಾಮೆರಾ ಪ್ರವೇಶ ವಿಫಲವಾಗಿದೆ. ಬ್ರೌಸರ್ ಅನುಮತಿ ಮತ್ತು localhost/HTTPS ಪರಿಶೀಲಿಸಿ.",
    hazardAnalytics: "ಅಪಾಯ ವಿಶ್ಲೇಷಣೆ",
    totalHazards: "ಒಟ್ಟು ಅಪಾಯಗಳು",
    highRisk: "ಹೆಚ್ಚು ಅಪಾಯ",
    mediumRisk: "ಮಧ್ಯಮ ಅಪಾಯ",
    lowRisk: "ಕಡಿಮೆ ಅಪಾಯ",
    recommendedRoutes: "ಶಿಫಾರಸು ಮಾಡಿದ ಮಾರ್ಗಗಳು",
    checkingRoads: "ರಸ್ತೆಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ...",
    mappedHazards: "ನಕ್ಷೆಯಲ್ಲಿರುವ ಅಪಾಯಗಳು",
    hazardMap: "ಅಪಾಯ ನಕ್ಷೆ",
    from: "ಇಂದ",
    to: "ಗೆ",
    fromPlaceholder: "ಪ್ರಸ್ತುತ ಸ್ಥಳ ಅಥವಾ ನಗರ",
    toPlaceholder: "ಗಮ್ಯಸ್ಥಾನ ನಗರ ಅಥವಾ ಸ್ಥಳ",
    findSafeRoute: "ಸುರಕ್ಷಿತ ಮಾರ್ಗ ಹುಡುಕಿ",
    safeRouteIdle: "ಸುರಕ್ಷಿತ ರಸ್ತೆ ಶಿಫಾರಸಿಗಾಗಿ ಮೂಲ ಮತ್ತು ಗಮ್ಯಸ್ಥಾನ ನಮೂದಿಸಿ.",
    routeMissing: "ದಯವಿಟ್ಟು ಮೂಲ ಮತ್ತು ಗಮ್ಯಸ್ಥಾನ ಎರಡನ್ನೂ ನಮೂದಿಸಿ.",
    routeLoading: "ಸುರಕ್ಷಿತ ಮಾರ್ಗಗಳು ಮತ್ತು ಸಮೀಪದ ಅಪಾಯಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ...",
    routeSuccess: "ಶಿಫಾರಸು ಮಾಡಿದ ಸುರಕ್ಷಿತ ಮಾರ್ಗ",
    about: "ಸುಮಾರು",
    minutes: "ನಿಮಿಷ",
    hazardScore: "ಅಪಾಯ ಅಂಕ",
    routeFailed: "ಈಗ ಸುರಕ್ಷಿತ ಮಾರ್ಗ ಕಂಡುಹಿಡಿಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.",
    reportOfficer: "ರಸ್ತೆ ಅಧಿಕಾರಿಗೆ ವರದಿ ಮಾಡಿ",
    roadDepartment: "ರಸ್ತೆ ನಿರ್ವಹಣಾ ಇಲಾಖೆ",
    officerStored: "ವರದಿಗಳನ್ನು ಅಧಿಕಾರಿಯ ಪರಿಶೀಲನೆಗಾಗಿ ಡೇಟಾಬೇಸ್‌ನಲ್ಲಿ ಸಂಗ್ರಹಿಸಲಾಗುತ್ತದೆ.",
    officerConfigured: "ಸಲ್ಲಿಸಿದ ವರದಿಗಳಿಗೆ ಅಧಿಕಾರಿ ಸಂಪರ್ಕವನ್ನು ಹೊಂದಿಸಲಾಗಿದೆ.",
    damageType: "ಹಾನಿಯ ಪ್ರಕಾರ",
    pothole: "ಗುಂಡಿ",
    roadCrack: "ರಸ್ತೆ ಬಿರುಕು",
    speedBreaker: "ಅಸುರಕ್ಷಿತ ವೇಗತಡೆ",
    roadDamage: "ಇತರೆ ರಸ್ತೆ ಹಾನಿ",
    severity: "ತೀವ್ರತೆ",
    high: "ಹೆಚ್ಚು",
    medium: "ಮಧ್ಯಮ",
    low: "ಕಡಿಮೆ",
    notes: "ಟಿಪ್ಪಣಿಗಳು",
    notesPlaceholder: "ಉದಾಹರಣೆ: ಬಸ್ ನಿಲ್ದಾಣದ ಬಳಿ ದೊಡ್ಡ ಗುಂಡಿ",
    submitReport: "ವರದಿ ಸಲ್ಲಿಸಿ",
    reportIdle: "ರಸ್ತೆ ಹಾನಿ ವರದಿ ಕಳುಹಿಸಲು ಲಾಗಿನ್ ಮಾಡಿ ಮತ್ತು ಸ್ಥಳ ಅನುಮತಿ ನೀಡಿ.",
    reportReady: "ರಸ್ತೆ ಹಾನಿ ವರದಿ ಸಲ್ಲಿಸಲು ಸಿದ್ಧವಾಗಿದೆ.",
    loginFirst: "ಮೊದಲು ಮೊಬೈಲ್ ಅಥವಾ ಇಮೇಲ್ ಮೂಲಕ ಲಾಗಿನ್ ಮಾಡಿ.",
    reportSubmitting: "ಅಧಿಕಾರಿ ಪರಿಶೀಲನೆಗಾಗಿ ವರದಿ ಸಲ್ಲಿಸಲಾಗುತ್ತಿದೆ...",
    reportFailed: "ವರದಿ ಸಲ್ಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.",
    reportSaved: "ವರದಿ ಉಳಿಸಲಾಗಿದೆ. ಸ್ಥಿತಿ",
    recentDetections: "ಇತ್ತೀಚಿನ ಪತ್ತೆಗಳು",
    type: "ಪ್ರಕಾರ",
    confidence: "ನಂಬಿಕೆ",
    gps: "ಜಿಪಿಎಸ್",
    time: "ಸಮಯ",
    unavailable: "ಲಭ್ಯವಿಲ್ಲ",
    gpsUnavailable: "ಜಿಪಿಎಸ್ ಲಭ್ಯವಿಲ್ಲ",
    noNotes: "ಟಿಪ್ಪಣಿಗಳನ್ನು ಸೇರಿಸಲಾಗಿಲ್ಲ.",
    priority: "ಆದ್ಯತೆ",
    highPriority: "ಹೆಚ್ಚು ಆದ್ಯತೆ",
    mediumPriority: "ಮಧ್ಯಮ ಆದ್ಯತೆ",
    lowPriority: "ಕಡಿಮೆ ಆದ್ಯತೆ",
    avoidHighRisk: "ಹೆಚ್ಚು ಅಪಾಯದ ರಸ್ತೆಯನ್ನು ತಪ್ಪಿಸಿ",
    cautionRoute: "ಎಚ್ಚರಿಕೆಯ ಮಾರ್ಗ ಬಳಸಿ",
    clearRoute: "ಮುಖ್ಯ ಮಾರ್ಗ ಸುರಕ್ಷಿತವಾಗಿ ಕಾಣುತ್ತದೆ",
    avoidHighRiskMessage: "ಸಾಧ್ಯವಾದರೆ ಸಮೀಪದ ಪರ್ಯಾಯ ರಸ್ತೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ. ಈ ಭಾಗದಲ್ಲಿ ಹಲವು ಗಂಭೀರ ಅಪಾಯಗಳು ವರದಿಯಾಗಿವೆ.",
    cautionRouteMessage: "ಈ ಮಾರ್ಗ ಬಳಸಬಹುದು, ಆದರೆ ಗುರುತಿಸಿದ ಅಪಾಯಗಳ ಬಳಿ ವೇಗ ಕಡಿಮೆ ಮಾಡಿ ಮತ್ತು ಹೆಚ್ಚುವರಿ ಬ್ರೇಕಿಂಗ್ ಅಂತರ ಇರಿಸಿ.",
    clearRouteMessage: "ಇತ್ತೀಚಿನ ದಾಖಲೆಗಳಲ್ಲಿ ಹೆಚ್ಚಿನ ಅಪಾಯದ ಜಿಪಿಎಸ್ ಅಪಾಯಗಳು ಇಲ್ಲ. ಚಾಲನೆ ಮಾಡುವಾಗ ಸ್ಕ್ಯಾನ್ ಮುಂದುವರಿಸಿ.",
    noRiskyGps: "ಅಪಾಯಕಾರಿ ಜಿಪಿಎಸ್ ಸ್ಥಳ ಕಂಡುಬಂದಿಲ್ಲ",
    topWatchPoints: "ಮುಖ್ಯ ರಸ್ತೆ ಗಮನ ಬಿಂದುಗಳು",
    risk: "ಅಪಾಯ",
    complaintGraphs: "ದೂರು ಮತ್ತು ಹಾನಿ ಗ್ರಾಫ್‌ಗಳು",
    complaintsToOfficer: "ಅಧಿಕಾರಿಗೆ ದೂರುಗಳು",
    damageBySeverity: "ತೀವ್ರತೆಯ ಪ್ರಕಾರ ಹಾನಿ",
    submitted: "ಸಲ್ಲಿಸಲಾಗಿದೆ",
    sentToOfficer: "ಕಳುಹಿಸಲಾಗಿದೆ",
    savedForReview: "ಪರಿಶೀಲನೆ",
    geotaggedDamage: "ಜಿಯೋ ಟ್ಯಾಗ್ ರಸ್ತೆ ಹಾನಿ",
    damage: "ಹಾನಿ",
  },
  ml: {
    eyebrow: "എഐ സ്മാർട്ട് റോഡ് നിരീക്ഷണം",
    heroTitle: "തത്സമയ റോഡ് അപകട കണ്ടെത്തലും ഡ്രൈവർ മുന്നറിയിപ്പ് സംവിധാനവും",
    heroLead: "ലൈവ് ക്യാമറ വിശകലനം, തൽക്ഷണ ശബ്ദ മുന്നറിയിപ്പ്, GPS ടാഗ് ചെയ്ത അപകട റിപ്പോർട്ടുകൾ, ഇന്ററാക്ടീവ് ഡാഷ്ബോർഡ് എന്നിവ ഒറ്റ Flask ആപ്പിൽ.",
    whiteTheme: "വെളുപ്പ് തീം",
    blackTheme: "കറുപ്പ് തീം",
    systemStatus: "സിസ്റ്റം നില",
    detectorMode: "ഡിറ്റക്ടർ മോഡ്",
    storageMode: "സ്റ്റോറേജ് മോഡ്",
    modelNotLoaded: "പരിശീലനം ലഭിച്ച മോഡൽ ലോഡ് ചെയ്തിട്ടില്ല.",
    userLogin: "ഉപയോക്തൃ ലോഗിൻ",
    loginHelp: "റോഡ് നാശം റിപ്പോർട്ട് ചെയ്യുന്നതിന് മുമ്പ് മൊബൈൽ അല്ലെങ്കിൽ ഇമെയിൽ ഉപയോഗിച്ച് ലോഗിൻ ചെയ്യുക.",
    nameOptional: "പേര് ഐച്ഛികം",
    nameRequired: "പൂർണ്ണ പേര് ആവശ്യമാണ്",
    emailOrMobile: "ഇമെയിൽ അല്ലെങ്കിൽ മൊബൈൽ നമ്പർ",
    login: "ലോഗിൻ",
    logout: "ലോഗൗട്ട്",
    loggedInUser: "ലോഗിൻ ചെയ്ത ഉപയോക്താവ്",
    liveCamera: "ലൈവ് ക്യാമറ ഫീഡ്",
    startCamera: "ക്യാമറ ആരംഭിക്കുക",
    startDetection: "കണ്ടെത്തൽ ആരംഭിക്കുക",
    stopDetection: "കണ്ടെത്തൽ നിർത്തുക",
    detectionOn: "കണ്ടെത്തൽ ഓൺ",
    detectionOff: "കണ്ടെത്തൽ ഓഫ്",
    language: "ഭാഷ",
    cameraHelp: "ലൈവ് കുഴി നിരീക്ഷണം ആരംഭിക്കാൻ ക്യാമറയും ലൊക്കേഷനും അനുവദിക്കുക.",
    cameraActive: "ക്യാമറ സജീവമാണ്. കുഴികൾ സ്കാൻ ചെയ്യാൻ കണ്ടെത്തൽ ആരംഭിക്കുക.",
    cameraFailed: "ക്യാമറ ആക്സസ് പരാജയപ്പെട്ടു. ബ്രൗസർ അനുമതിയും localhost/HTTPS ഉം പരിശോധിക്കുക.",
    hazardAnalytics: "അപകട വിശകലനം",
    totalHazards: "മൊത്തം അപകടങ്ങൾ",
    highRisk: "ഉയർന്ന അപകടം",
    mediumRisk: "ഇടത്തരം അപകടം",
    lowRisk: "കുറഞ്ഞ അപകടം",
    recommendedRoutes: "ശുപാർശ ചെയ്യുന്ന വഴികൾ",
    checkingRoads: "റോഡുകൾ പരിശോധിക്കുന്നു...",
    mappedHazards: "മാപ്പ് ചെയ്ത അപകടങ്ങൾ",
    hazardMap: "അപകട മാപ്പ്",
    from: "നിന്ന്",
    to: "വരെ",
    fromPlaceholder: "നിലവിലെ സ്ഥലം അല്ലെങ്കിൽ നഗരം",
    toPlaceholder: "ലക്ഷ്യ നഗരം അല്ലെങ്കിൽ സ്ഥലം",
    findSafeRoute: "സുരക്ഷിത വഴി കണ്ടെത്തുക",
    safeRouteIdle: "സുരക്ഷിത റോഡ് ശുപാർശയ്ക്കായി തുടക്കവും ലക്ഷ്യവും നൽകുക.",
    routeMissing: "ദയവായി തുടക്കവും ലക്ഷ്യവും രണ്ടും നൽകുക.",
    routeLoading: "സുരക്ഷിത വഴികളും സമീപ അപകടങ്ങളും പരിശോധിക്കുന്നു...",
    routeSuccess: "ശുപാർശ ചെയ്യുന്ന സുരക്ഷിത വഴി",
    about: "ഏകദേശം",
    minutes: "മിനിറ്റ്",
    hazardScore: "അപകട സ്കോർ",
    routeFailed: "ഇപ്പോൾ സുരക്ഷിത വഴി കണ്ടെത്താൻ കഴിഞ്ഞില്ല.",
    reportOfficer: "റോഡ് ഓഫീസർക്ക് റിപ്പോർട്ട് ചെയ്യുക",
    roadDepartment: "റോഡ് പരിപാലന വകുപ്പ്",
    officerStored: "റിപ്പോർട്ടുകൾ ഓഫീസർ പരിശോധനയ്ക്കായി ഡാറ്റാബേസിൽ സൂക്ഷിക്കും.",
    officerConfigured: "സമർപ്പിച്ച റിപ്പോർട്ടുകൾക്കായി ഓഫീസർ കോൺടാക്ട് ക്രമീകരിച്ചിട്ടുണ്ട്.",
    damageType: "നാശത്തിന്റെ തരം",
    pothole: "കുഴി",
    roadCrack: "റോഡ് വിള്ളൽ",
    speedBreaker: "സുരക്ഷിതമല്ലാത്ത സ്പീഡ് ബ്രേക്കർ",
    roadDamage: "മറ്റ് റോഡ് നാശം",
    severity: "ഗുരുതരം",
    high: "ഉയർന്ന",
    medium: "ഇടത്തരം",
    low: "കുറഞ്ഞ",
    notes: "കുറിപ്പുകൾ",
    notesPlaceholder: "ഉദാ: ബസ് സ്റ്റോപ്പിന് സമീപം വലിയ കുഴി",
    submitReport: "റിപ്പോർട്ട് സമർപ്പിക്കുക",
    reportIdle: "റോഡ് നാശ റിപ്പോർട്ട് അയയ്ക്കാൻ ലോഗിൻ ചെയ്ത് ലൊക്കേഷൻ അനുവദിക്കുക.",
    reportReady: "റോഡ് നാശ റിപ്പോർട്ട് സമർപ്പിക്കാൻ തയ്യാറാണ്.",
    loginFirst: "ആദ്യം മൊബൈൽ അല്ലെങ്കിൽ ഇമെയിൽ ഉപയോഗിച്ച് ലോഗിൻ ചെയ്യുക.",
    reportSubmitting: "ഓഫീസർ പരിശോധനയ്ക്കായി റിപ്പോർട്ട് സമർപ്പിക്കുന്നു...",
    reportFailed: "റിപ്പോർട്ട് സമർപ്പിക്കാൻ കഴിഞ്ഞില്ല.",
    reportSaved: "റിപ്പോർട്ട് സംരക്ഷിച്ചു. നില",
    recentDetections: "സമീപകാല കണ്ടെത്തലുകൾ",
    type: "തരം",
    confidence: "വിശ്വാസം",
    gps: "GPS",
    time: "സമയം",
    unavailable: "ലഭ്യമല്ല",
    gpsUnavailable: "GPS ലഭ്യമല്ല",
    noNotes: "കുറിപ്പുകൾ ചേർത്തിട്ടില്ല.",
    priority: "മുൻഗണന",
    highPriority: "ഉയർന്ന മുൻഗണന",
    mediumPriority: "ഇടത്തരം മുൻഗണന",
    lowPriority: "കുറഞ്ഞ മുൻഗണന",
    avoidHighRisk: "ഉയർന്ന അപകടമുള്ള ഭാഗം ഒഴിവാക്കുക",
    cautionRoute: "ജാഗ്രതാ വഴി ഉപയോഗിക്കുക",
    clearRoute: "പ്രധാന വഴി സുരക്ഷിതമായി തോന്നുന്നു",
    avoidHighRiskMessage: "സാധ്യമെങ്കിൽ സമീപത്തുള്ള മറ്റൊരു റോഡ് തിരഞ്ഞെടുക്കുക. ഈ ഭാഗത്ത് പല ഗുരുതര അപകടങ്ങളും റിപ്പോർട്ട് ചെയ്തിട്ടുണ്ട്.",
    cautionRouteMessage: "ഈ വഴി ഉപയോഗിക്കാം, പക്ഷേ അടയാളപ്പെടുത്തിയ അപകടങ്ങൾക്ക് സമീപം വേഗം കുറച്ച് അധിക ബ്രേക്കിംഗ് ദൂരം പാലിക്കുക.",
    clearRouteMessage: "പുതിയ രേഖകളിൽ ഉയർന്ന അപകടമുള്ള GPS പോയിന്റുകൾ ഇല്ല. ഡ്രൈവ് ചെയ്യുമ്പോൾ സ്കാൻ തുടരുക.",
    noRiskyGps: "അപകടകരമായ GPS പോയിന്റ് കണ്ടെത്തിയില്ല",
    topWatchPoints: "പ്രധാന റോഡ് ശ്രദ്ധാ പോയിന്റുകൾ",
    risk: "അപകടം",
    complaintGraphs: "പരാതി & നാശ ഗ്രാഫുകൾ",
    complaintsToOfficer: "ഓഫീസർക്കുള്ള പരാതികൾ",
    damageBySeverity: "ഗുരുതരത്വം അനുസരിച്ച നാശം",
    submitted: "സമർപ്പിച്ചു",
    sentToOfficer: "അയച്ചു",
    savedForReview: "പരിശോധന",
    geotaggedDamage: "ജിയോ ടാഗ് റോഡ് നാശം",
    damage: "നാശം",
  },
};

const map = window.L ? L.map("map").setView([20.5937, 78.9629], 5) : null;
if (map) {
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors",
  }).addTo(map);
}

function t(key) {
  return UI_TRANSLATIONS[selectedLanguage]?.[key] || UI_TRANSLATIONS.en[key] || key;
}

function translateSeverity(severity) {
  return t(severity) || severity;
}

function translateHazardLabel(label) {
  const labelKeys = {
    pothole: "pothole",
    "road-crack": "roadCrack",
    "speed-breaker": "speedBreaker",
    "road-damage": "roadDamage",
    "road-hazard": "roadDamage",
  };
  return t(labelKeys[label] || label) || label;
}

function applyLanguage(language) {
  selectedLanguage = UI_TRANSLATIONS[language] ? language : "en";
  localStorage.setItem("road-hazard-language", selectedLanguage);
  languageSelect.value = selectedLanguage;
  document.documentElement.lang = selectedLanguage;
  [...languageSelect.options].forEach((option) => {
    option.textContent = LANGUAGE_NAMES[option.value] || option.textContent;
  });

  document.querySelectorAll("[data-i18n]").forEach((element) => {
    element.textContent = t(element.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((element) => {
    element.placeholder = t(element.dataset.i18nPlaceholder);
  });

  applyTheme(selectedTheme);
  setDetectionState(Boolean(scanTimer));
  if (lastAlertLevel === "idle") {
    setAlertState(getAlertMessage("idle"), "idle");
  } else {
    setAlertState(lastAlertMessage, lastAlertLevel);
  }

  safeRouteMessage.textContent = safeRouteMessage.dataset.messageKey
    ? t(safeRouteMessage.dataset.messageKey)
    : safeRouteMessage.textContent;
  reportMessage.textContent = reportMessage.dataset.messageKey
    ? t(reportMessage.dataset.messageKey)
    : reportMessage.textContent;
  fetchHazards().catch(() => {});
  fetchRecommendations().catch(() => {});
  fetchReports().catch(() => {});
}

function modelWarningText(modelPath) {
  const messages = {
    en: `Using demo heuristic detection. Add a trained YOLO pothole model at ${modelPath} or set YOLO_MODEL_PATH to a valid .pt file for real pothole detection.`,
    hi: `डेमो heuristic detection उपयोग हो रहा है. वास्तविक गड्ढा पहचान के लिए ${modelPath} पर प्रशिक्षित YOLO मॉडल जोड़ें या YOLO_MODEL_PATH सेट करें.`,
    te: `డెమో heuristic detection వాడుతోంది. నిజమైన గుంత గుర్తింపుకు ${modelPath} వద్ద శిక్షణ పొందిన YOLO మోడల్ జోడించండి లేదా YOLO_MODEL_PATH సెట్ చేయండి.`,
    ta: `டெமோ heuristic detection பயன்படுத்தப்படுகிறது. உண்மையான குழி கண்டறிதலுக்கு ${modelPath} இல் பயிற்சி பெற்ற YOLO மாடலை சேர்க்கவும் அல்லது YOLO_MODEL_PATH அமைக்கவும்.`,
    kn: `ಡೆಮೋ ಪತ್ತೆ ವಿಧಾನ ಬಳಸಲಾಗುತ್ತಿದೆ. ನಿಜವಾದ ಗುಂಡಿ ಪತ್ತೆಗಾಗಿ ${modelPath} ನಲ್ಲಿ ತರಬೇತಿ ಪಡೆದ YOLO ಮಾದರಿ ಸೇರಿಸಿ ಅಥವಾ YOLO_MODEL_PATH ಹೊಂದಿಸಿ.`,
    ml: `ഡെമോ heuristic detection ഉപയോഗിക്കുന്നു. യഥാർത്ഥ കുഴി കണ്ടെത്തലിന് ${modelPath}ൽ പരിശീലനം ലഭിച്ച YOLO മോഡൽ ചേർക്കുക അല്ലെങ്കിൽ YOLO_MODEL_PATH സജ്ജമാക്കുക.`,
  };
  return messages[selectedLanguage] || messages.en;
}

function applyTheme(theme) {
  selectedTheme = theme === "light" ? "light" : "dark";
  document.body.classList.toggle("theme-light", selectedTheme === "light");
  themeToggle.textContent = selectedTheme === "light" ? t("blackTheme") : t("whiteTheme");
  themeToggle.setAttribute(
    "aria-label",
    selectedTheme === "light" ? t("blackTheme") : t("whiteTheme")
  );
  localStorage.setItem("road-hazard-theme", selectedTheme);
}

function getInkColor() {
  return selectedTheme === "light" ? "#000000" : "#ffffff";
}

function setDetectionState(isRunning) {
  detectionState.textContent = isRunning ? t("detectionOn") : t("detectionOff");
  detectionState.className = `live-pill ${isRunning ? "live-on" : "live-off"}`;
}

function createButtonRipple(event) {
  const button = event.target.closest("button");
  if (!button || button.disabled || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  const rect = button.getBoundingClientRect();
  const ripple = document.createElement("span");
  ripple.className = "button-ripple";
  ripple.style.left = `${event.clientX - rect.left}px`;
  ripple.style.top = `${event.clientY - rect.top}px`;
  button.appendChild(ripple);
  ripple.addEventListener("animationend", () => ripple.remove(), { once: true });
}

function getAlertMessage(label, language = selectedLanguage) {
  const messages = ALERT_MESSAGES[language] || ALERT_MESSAGES.en;
  return messages[label] || messages["road-hazard"] || ALERT_MESSAGES.en["road-hazard"];
}

function refreshSpeechVoices() {
  if (!("speechSynthesis" in window)) {
    speechVoices = [];
    return;
  }
  speechVoices = window.speechSynthesis.getVoices();
}

function getSpeechVoice(language) {
  const languageCode = LANGUAGE_CODES[language] || "en-IN";
  const languageRoot = languageCode.split("-")[0];
  return speechVoices.find((voice) => voice.lang === languageCode)
    || speechVoices.find((voice) => voice.lang?.toLowerCase() === languageCode.toLowerCase())
    || speechVoices.find((voice) => voice.lang?.toLowerCase().startsWith(`${languageRoot}-`))
    || null;
}

async function fetchHealth() {
  const response = await fetch("/api/health");
  const data = await response.json();
  document.getElementById("system-status").textContent = data.status;
  document.getElementById("detector-mode").textContent = data.detector_mode;
  document.getElementById("storage-mode").textContent = data.storage_mode;

  const warning = document.getElementById("model-warning");
  const warningText = document.getElementById("model-warning-text");
  if (!data.model_loaded) {
    warning.classList.remove("hidden");
    warningText.textContent = modelWarningText(data.model_path);
  } else {
    warning.classList.add("hidden");
    warningText.textContent = "";
  }

  officerDepartment.textContent = data.officer_department || t("roadDepartment");
  if (data.officer_email_configured || data.officer_phone_configured) {
    officerContact.textContent = t("officerConfigured");
  } else {
    officerContact.textContent = t("officerStored");
  }
}

async function fetchHazards() {
  const response = await fetch("/api/hazards");
  const data = await response.json();
  latestHazards = data.hazards || [];
  renderSummary(data.summary);
  renderHazards(data.hazards);
  fetchRecommendations().catch(() => {});
}

function renderSummary(summary) {
  document.getElementById("total-count").textContent = summary.total ?? 0;
  document.getElementById("high-count").textContent = summary.high_risk ?? 0;
  document.getElementById("medium-count").textContent = summary.medium_risk ?? 0;
  document.getElementById("low-count").textContent = summary.low_risk ?? 0;
}

function renderHazards(hazards) {
  const rows = document.getElementById("hazard-rows");
  rows.innerHTML = "";
  if (hazardDataCount) {
    hazardDataCount.textContent = `${hazards.length} saved detections`;
  }
  if (map) {
    markers.forEach((marker) => map.removeLayer(marker));
    markers.clear();
  }

  hazards.forEach((hazard) => {
    const row = document.createElement("tr");
    const gps = hazard.latitude && hazard.longitude
      ? `${Number(hazard.latitude).toFixed(5)}, ${Number(hazard.longitude).toFixed(5)}`
      : t("unavailable");

    row.innerHTML = `
      <td>${translateHazardLabel(hazard.label)}</td>
      <td class="severity-${hazard.severity}">${translateSeverity(hazard.severity)}</td>
      <td>${Math.round((hazard.confidence || 0) * 100)}%</td>
      <td>${gps}</td>
      <td>${new Date(hazard.timestamp).toLocaleString()}</td>
    `;
    rows.appendChild(row);

    if (map && hazard.latitude && hazard.longitude && !markers.has(hazard.id)) {
      const markerColor = getInkColor();
      const marker = L.circleMarker([hazard.latitude, hazard.longitude], {
        radius: hazard.severity === "high" ? 9 : hazard.severity === "medium" ? 7 : 5,
        color: markerColor,
        fillColor: markerColor,
        weight: hazard.severity === "high" ? 3 : 2,
        fillOpacity: hazard.severity === "high" ? 0.86 : 0.56,
      })
        .bindPopup(`${hazard.label} (${Math.round(hazard.confidence * 100)}%)`)
        .addTo(map);
      markers.set(hazard.id, marker);
    }
  });

  const firstLocated = hazards.find((hazard) => hazard.latitude && hazard.longitude);
  if (map && firstLocated) {
    map.setView([firstLocated.latitude, firstLocated.longitude], 14);
  }
}

async function fetchRecommendations() {
  const response = await fetch("/api/recommendations");
  const data = await response.json();
  renderRecommendations(data);
}

function renderRecommendations(data) {
  const routeCount = document.getElementById("route-count");
  const routeList = document.getElementById("route-list");
  const recommendations = data.recommendations || [];
  const watchPoints = data.watch_points || [];
  routeList.innerHTML = "";

  routeCount.textContent = `${data.located_hazard_count || 0} ${t("mappedHazards")}`;

  recommendations.forEach((recommendation) => {
    const item = document.createElement("article");
    item.className = `route-card route-${recommendation.priority}`;
    const location = recommendation.latitude && recommendation.longitude
      ? `${Number(recommendation.latitude).toFixed(5)}, ${Number(recommendation.longitude).toFixed(5)}`
      : t("noRiskyGps");
    const priorityKey = `${recommendation.priority}Priority`;
    const routeContent = {
      high: ["avoidHighRisk", "avoidHighRiskMessage"],
      medium: ["cautionRoute", "cautionRouteMessage"],
      low: ["clearRoute", "clearRouteMessage"],
    }[recommendation.priority] || ["clearRoute", "clearRouteMessage"];

    item.innerHTML = `
      <div>
        <span>${t(priorityKey)}</span>
        <strong>${t(routeContent[0])}</strong>
      </div>
      <p>${t(routeContent[1])}</p>
      <small>${location}</small>
    `;
    routeList.appendChild(item);
  });

  if (watchPoints.length) {
    const watchList = document.createElement("div");
    watchList.className = "watch-list";
    watchList.innerHTML = `<strong>${t("topWatchPoints")}</strong>`;

    watchPoints.forEach((hazard) => {
      const row = document.createElement("button");
      row.className = "watch-point";
      row.type = "button";
      row.innerHTML = `
        <span>${translateHazardLabel(hazard.label)}</span>
        <small>${translateSeverity(hazard.severity)} ${t("risk")}</small>
      `;
      row.addEventListener("click", () => {
        if (map && hazard.latitude && hazard.longitude) {
          map.setView([hazard.latitude, hazard.longitude], 16);
        }
      });
      watchList.appendChild(row);
    });

    routeList.appendChild(watchList);
  }
}

function setSafeRouteMessage(message, level = "idle") {
  safeRouteMessage.dataset.messageKey = "";
  safeRouteMessage.textContent = message;
  safeRouteMessage.className = `safe-route-message safe-route-${level}`;
}

function setReportMessage(message, level = "idle") {
  reportMessage.dataset.messageKey = "";
  reportMessage.textContent = message;
  reportMessage.className = `safe-route-message safe-route-${level}`;
}

function setSafeRouteMessageKey(key, level = "idle") {
  safeRouteMessage.dataset.messageKey = key;
  setSafeRouteMessage(t(key), level);
  safeRouteMessage.dataset.messageKey = key;
}

function setReportMessageKey(key, level = "idle") {
  reportMessage.dataset.messageKey = key;
  setReportMessage(t(key), level);
  reportMessage.dataset.messageKey = key;
}

function renderAuth(user) {
  currentUser = user;
  loginPanel.classList.toggle("hidden", Boolean(user));
  userPanel.classList.toggle("hidden", !user);

  if (user) {
    userName.textContent = user.name || t("loggedInUser");
    userContact.textContent = user.contact;
    setReportMessageKey("reportReady", "success");
  } else {
    setReportMessageKey("reportIdle", "idle");
  }

  fetchMyReports().catch(() => {});
}

async function fetchAuthStatus() {
  const response = await fetch("/api/auth/status");
  const data = await response.json();
  renderAuth(data.user || null);
}

async function loginUser() {
  if (!loginNameInput.value.trim()) {
    setReportMessage(selectedLanguage === "en" ? "Name is required for login." : t("nameRequired"), "warning");
    loginNameInput.focus();
    return;
  }

  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: loginNameInput.value,
      contact: loginContactInput.value,
    }),
  });
  const data = await response.json();

  if (!response.ok) {
    setReportMessage(data.error || (selectedLanguage === "kn" ? "ಲಾಗಿನ್ ವಿಫಲವಾಗಿದೆ." : "Login failed."), "warning");
    return;
  }

  renderAuth(data.user);
  loginContactInput.value = "";
  loginNameInput.value = "";
}

async function logoutUser() {
  await fetch("/api/auth/logout", { method: "POST" });
  renderAuth(null);
}

function readReportImage() {
  const file = reportImage?.files?.[0];
  if (!file) {
    return Promise.resolve(null);
  }

  if (file.size > 5 * 1024 * 1024) {
    return Promise.reject(new Error(t("roadImageTooLarge")));
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({
      name: file.name,
      type: file.type,
      size: file.size,
      data_url: reader.result,
    });
    reader.onerror = () => reject(new Error(t("reportFailed")));
    reader.readAsDataURL(file);
  });
}

async function submitGovernmentReport() {
  if (!currentUser) {
    setReportMessageKey("loginFirst", "warning");
    return;
  }

  submitReportButton.disabled = true;
  setReportMessageKey("reportSubmitting", "loading");

  let imagePayload = null;
  try {
    imagePayload = await readReportImage();
  } catch (error) {
    submitReportButton.disabled = false;
    setReportMessage(error.message || t("reportFailed"), "warning");
    return;
  }

  const response = await fetch("/api/reports", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      hazard_type: reportType.value,
      severity: reportSeverity.value,
      notes: reportNotes.value,
      latitude: latestLocation?.latitude ?? null,
      longitude: latestLocation?.longitude ?? null,
      image: imagePayload,
    }),
  });
  const data = await response.json();

  submitReportButton.disabled = false;
  if (!response.ok) {
    setReportMessage(data.error || t("reportFailed"), "warning");
    return;
  }

  reportNotes.value = "";
  if (reportImage) {
    reportImage.value = "";
  }
  if (reportImageStatus) {
    reportImageStatus.textContent = t("roadImageHelp");
  }
  setReportMessage(`${t("reportSaved")}: ${data.report.officer_notification_status}.`, "success");
  fetchReports().catch(() => {});
  fetchMyReports().catch(() => {});
}

async function fetchReports() {
  const response = await fetch("/api/reports");
  const data = await response.json();
  renderReports(data.reports || []);
  renderReportAnalytics(data.analytics || {});
}

async function fetchMyReports() {
  if (!complaintStatusList) {
    return;
  }

  if (!currentUser) {
    renderComplaintStatus([], false);
    return;
  }

  const response = await fetch("/api/reports/my");
  const data = await response.json();
  renderComplaintStatus(data.reports || [], Boolean(data.authenticated));
}

function formatComplaintStatus(report) {
  const status = report.status || "submitted";
  return status.replace(/-/g, " ").replace(/_/g, " ");
}

function formatOfficerStatus(report) {
  const status = report.officer_notification_status || "saved_for_officer_review";
  if (status === "sent_to_officer") {
    return t("sentToOfficerStatus");
  }
  return t("savedForOfficerReview");
}

function renderComplaintStatus(reports, authenticated) {
  complaintStatusList.innerHTML = "";
  portalTotal.textContent = reports.length;
  portalSent.textContent = reports.filter((report) => report.officer_notification_status === "sent_to_officer").length;
  portalReview.textContent = reports.filter((report) => report.officer_notification_status !== "sent_to_officer").length;

  portalLoginMessage.classList.toggle("hidden", authenticated);
  if (!authenticated) {
    complaintStatusList.innerHTML = "";
    return;
  }

  if (!reports.length) {
    complaintStatusList.innerHTML = `<div class="empty-status">${t("noComplaints")}</div>`;
    return;
  }

  reports.forEach((report) => {
    const item = document.createElement("article");
    item.className = `complaint-status-card severity-${report.severity || "medium"}`;
    const complaintId = (report.id || "").slice(0, 8).toUpperCase();
    const gps = report.latitude && report.longitude
      ? `${Number(report.latitude).toFixed(5)}, ${Number(report.longitude).toFixed(5)}`
      : t("gpsUnavailable");

    item.innerHTML = `
      <div class="complaint-status-head">
        <div>
          <span>${t("complaintId")}</span>
          <strong>RD-${complaintId}</strong>
        </div>
        <em>${translateSeverity(report.severity || "medium")} ${t("risk")}</em>
      </div>
      <div class="complaint-status-grid">
        <div>
          <span>${t("complaintStatus")}</span>
          <strong>${formatComplaintStatus(report)}</strong>
        </div>
        <div>
          <span>${t("officerStatus")}</span>
          <strong>${formatOfficerStatus(report)}</strong>
        </div>
        <div>
          <span>${t("registeredOn")}</span>
          <strong>${new Date(report.created_at).toLocaleDateString()}</strong>
        </div>
        <div>
          <span>${t("gps")}</span>
          <strong>${gps}</strong>
        </div>
      </div>
      <p>${report.notes || t("noNotes")}</p>
      ${report.image?.data_url ? `<small>${t("photoAttached")}</small>` : ""}
    `;
    complaintStatusList.appendChild(item);
  });
}

function renderReports(reports) {
  reportList.innerHTML = "";

  reports.forEach((report) => {
    const item = document.createElement("article");
    item.className = "report-item";
    const gps = report.latitude && report.longitude
      ? `${Number(report.latitude).toFixed(5)}, ${Number(report.longitude).toFixed(5)}`
      : t("gpsUnavailable");

    item.innerHTML = `
      <div>
        <strong>${translateHazardLabel(report.hazard_type)}</strong>
        <span>${translateSeverity(report.severity)} ${t("risk")}</span>
      </div>
      <p>${report.notes || t("noNotes")}</p>
      <small>${gps}</small>
      ${report.image?.data_url ? `<small>${t("photoAttached")}</small>` : ""}
    `;
    reportList.appendChild(item);
  });
}

function groupedDamageLocations(locations) {
  const groups = new Map();

  locations.forEach((location) => {
    const lat = Number(location.latitude);
    const lng = Number(location.longitude);
    const areaLat = Number.isFinite(lat) ? lat.toFixed(3) : "na";
    const areaLng = Number.isFinite(lng) ? lng.toFixed(3) : "na";
    const key = `${location.type || "road-damage"}:${areaLat}:${areaLng}`;
    const existing = groups.get(key);

    if (!existing || (location.damage_percent || 0) > (existing.damage_percent || 0)) {
      groups.set(key, location);
    }
  });

  return [...groups.values()].slice(0, 6);
}

function renderBarChart(container, items) {
  container.innerHTML = "";
  const maxValue = Math.max(...items.map((item) => item.value), 1);

  items.forEach((item) => {
    const row = document.createElement("div");
    row.className = "bar-row";
    row.innerHTML = `
      <div class="bar-label">
        <span>${item.label}</span>
        <strong>${item.value}</strong>
      </div>
      <div class="bar-track">
        <span style="width: ${Math.round((item.value / maxValue) * 100)}%"></span>
      </div>
    `;
    container.appendChild(row);
  });
}

function renderReportAnalytics(analytics) {
  const complaints = analytics.complaints || {};
  const severity = analytics.severity || {};
  const locations = analytics.damage_locations || [];

  complaintTotal.textContent = `${complaints.submitted || 0} ${t("submitted")}`;
  renderBarChart(complaintChart, [
    { label: t("submitted"), value: complaints.submitted || 0 },
    { label: t("sentToOfficer"), value: complaints.sent_to_officer || 0 },
    { label: t("savedForReview"), value: complaints.saved_for_review || 0 },
  ]);
  renderBarChart(severityChart, [
    { label: translateSeverity("high"), value: severity.high || 0 },
    { label: translateSeverity("medium"), value: severity.medium || 0 },
    { label: translateSeverity("low"), value: severity.low || 0 },
  ]);

  geoDamageList.innerHTML = `<strong>${t("geotaggedDamage")}</strong>`;
  groupedDamageLocations(locations).forEach((location) => {
    const item = document.createElement("article");
    item.className = `geo-damage-item severity-${location.severity}`;
    item.innerHTML = `
      <div>
        <span>${translateHazardLabel(location.type)}</span>
        <strong>${location.damage_percent}% ${t("damage")}</strong>
      </div>
      <small>${Number(location.latitude).toFixed(5)}, ${Number(location.longitude).toFixed(5)} · ${translateSeverity(location.severity)}</small>
      <div class="damage-meter"><span style="width: ${location.damage_percent}%"></span></div>
    `;
    geoDamageList.appendChild(item);
  });
}

function parseCoordinateInput(value) {
  const parts = value.split(",").map((part) => Number(part.trim()));
  if (parts.length === 2 && parts.every((part) => Number.isFinite(part))) {
    return { lat: parts[0], lon: parts[1], label: value };
  }
  return null;
}

async function geocodePlace(value) {
  const coordinate = parseCoordinateInput(value);
  if (coordinate) {
    return coordinate;
  }

  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(value)}`;
  const response = await fetch(url);
  const results = await response.json();

  if (!results.length) {
    throw new Error(selectedLanguage === "kn" ? `ಸ್ಥಳ ಕಂಡುಬಂದಿಲ್ಲ: ${value}` : `Location not found: ${value}`);
  }

  return {
    lat: Number(results[0].lat),
    lon: Number(results[0].lon),
    label: results[0].display_name,
  };
}

async function fetchDrivingRoutes(start, end) {
  const url = `https://router.project-osrm.org/route/v1/driving/${start.lon},${start.lat};${end.lon},${end.lat}?overview=full&geometries=geojson&alternatives=true&steps=false`;
  const response = await fetch(url);
  const data = await response.json();

  if (data.code !== "Ok" || !data.routes?.length) {
    throw new Error(selectedLanguage === "kn" ? "ಈ ಸ್ಥಳಗಳಿಗೆ ಚಾಲನಾ ಮಾರ್ಗ ಕಂಡುಬಂದಿಲ್ಲ." : "No driving route found for these locations.");
  }

  return data.routes;
}

function distanceInMeters(a, b) {
  const earthRadius = 6371000;
  const lat1 = a.lat * Math.PI / 180;
  const lat2 = b.lat * Math.PI / 180;
  const deltaLat = (b.lat - a.lat) * Math.PI / 180;
  const deltaLon = (b.lon - a.lon) * Math.PI / 180;
  const h = Math.sin(deltaLat / 2) ** 2
    + Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) ** 2;

  return 2 * earthRadius * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function routeHazardScore(route) {
  const routePoints = route.geometry.coordinates
    .filter((_, index) => index % 8 === 0)
    .map(([lon, lat]) => ({ lat, lon }));
  const hazards = latestHazards.filter((hazard) => hazard.latitude && hazard.longitude);

  return hazards.reduce((score, hazard) => {
    const hazardPoint = { lat: Number(hazard.latitude), lon: Number(hazard.longitude) };
    const nearestDistance = Math.min(
      ...routePoints.map((routePoint) => distanceInMeters(routePoint, hazardPoint))
    );
    const severityWeight = SEVERITY_SCORE[hazard.severity] || 1;

    if (nearestDistance <= 150) {
      return score + severityWeight * 8;
    }
    if (nearestDistance <= 350) {
      return score + severityWeight * 4;
    }
    if (nearestDistance <= 700) {
      return score + severityWeight * 2;
    }
    return score;
  }, 0);
}

function clearRouteLayers() {
  if (!map) {
    routeLayers = [];
    return;
  }
  routeLayers.forEach((layer) => map.removeLayer(layer));
  routeLayers = [];
}

function drawSafeRoutes(routes, safestIndex) {
  if (!map) {
    return;
  }

  clearRouteLayers();

  routes.forEach((route, index) => {
    const points = route.geometry.coordinates.map(([lon, lat]) => [lat, lon]);
    const isSafest = index === safestIndex;
    const layer = L.polyline(points, {
      color: isSafest ? "#22c55e" : "#f59e0b",
      weight: isSafest ? 7 : 4,
      opacity: isSafest ? 0.92 : 0.48,
      dashArray: isSafest ? null : "8 10",
    }).addTo(map);

    routeLayers.push(layer);
  });

  const group = L.featureGroup(routeLayers);
  map.fitBounds(group.getBounds(), { padding: [28, 28] });
}

async function findSafeRoute() {
  const from = routeFromInput.value.trim();
  const to = routeToInput.value.trim();

  if (!from || !to) {
    setSafeRouteMessageKey("routeMissing", "warning");
    return;
  }

  findSafeRouteButton.disabled = true;
  setSafeRouteMessageKey("routeLoading", "loading");

  try {
    const [start, end] = await Promise.all([geocodePlace(from), geocodePlace(to)]);
    const routes = await fetchDrivingRoutes(start, end);
    const scoredRoutes = routes.map((route, index) => ({
      index,
      score: routeHazardScore(route),
      distanceKm: route.distance / 1000,
      durationMin: route.duration / 60,
    }));
    const safest = scoredRoutes.sort((a, b) => a.score - b.score || a.durationMin - b.durationMin)[0];

    drawSafeRoutes(routes, safest.index);
    setSafeRouteMessage(
      `${t("routeSuccess")}: ${safest.distanceKm.toFixed(1)} km, ${t("about")} ${Math.round(safest.durationMin)} ${t("minutes")}, ${t("hazardScore")} ${safest.score}.`,
      "success"
    );
  } catch (error) {
    setSafeRouteMessage(error.message || t("routeFailed"), "warning");
  } finally {
    findSafeRouteButton.disabled = false;
  }
}

function setAlertState(message, level = "idle") {
  lastAlertMessage = message;
  lastAlertLevel = level;
  const alertBox = document.getElementById("latest-alert");
  if (alertBox) {
    alertBox.textContent = message;
    alertBox.className = `alert-box alert-${level}`;
  }
  if (scanTimer && cameraMessage) {
    cameraMessage.textContent = level === "idle" ? t("cameraActive") : message;
  }
}

async function startCamera() {
  stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: "environment" },
    audio: false,
  });

  video.srcObject = stream;
  cameraMessage.textContent = t("cameraActive");
}

function startGeolocationWatch() {
  if (!navigator.geolocation) {
    return;
  }

  navigator.geolocation.watchPosition(
    (position) => {
      latestLocation = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
    },
    () => {
      latestLocation = null;
    },
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
  );
}

async function scanFrame() {
  if (!video.videoWidth || !video.videoHeight) {
    return;
  }

  captureCanvas.width = video.videoWidth;
  captureCanvas.height = video.videoHeight;
  overlay.width = video.videoWidth;
  overlay.height = video.videoHeight;

  captureCtx.drawImage(video, 0, 0, captureCanvas.width, captureCanvas.height);
  const image = captureCanvas.toDataURL("image/jpeg", 0.82);

  const response = await fetch("/api/detect", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      image,
      latitude: latestLocation?.latitude ?? null,
      longitude: latestLocation?.longitude ?? null,
    }),
  });

  if (!response.ok) {
    return;
  }

  const data = await response.json();
  drawDetections(data.detections || []);
  handleAlerts(data.detections || []);
  await fetchHazards();
}

function drawDetections(detections) {
  overlayCtx.clearRect(0, 0, overlay.width, overlay.height);
  overlayCtx.lineWidth = 4;
  overlayCtx.font = "700 16px Segoe UI";

  detections.forEach((detection) => {
    const color = "#ffffff";
    const label = `${detection.label} ${Math.round(detection.confidence * 100)}%`;
    const labelWidth = overlayCtx.measureText(label).width + 16;
    const labelX = detection.bbox.x;
    const labelY = Math.max(24, detection.bbox.y - 10);

    overlayCtx.strokeStyle = "#000000";
    overlayCtx.strokeRect(
      detection.bbox.x + 3,
      detection.bbox.y + 3,
      detection.bbox.width,
      detection.bbox.height
    );
    overlayCtx.fillStyle = "#000000";
    overlayCtx.fillRect(labelX + 3, labelY - 20 + 3, labelWidth, 24);
    overlayCtx.strokeStyle = color;
    overlayCtx.fillStyle = color;
    overlayCtx.strokeRect(
      detection.bbox.x,
      detection.bbox.y,
      detection.bbox.width,
      detection.bbox.height
    );
    overlayCtx.fillRect(labelX, labelY - 20, labelWidth, 24);
    overlayCtx.fillStyle = "#000000";
    overlayCtx.fillText(label, labelX + 8, labelY - 4);
  });
}

function handleAlerts(detections) {
  if (!detections.length) {
    const secondsSinceLastDetection = (Date.now() - lastDetectionAt) / 1000;
    if (lastDetectionAt && secondsSinceLastDetection < 12) {
      setAlertState(lastAlertMessage, lastAlertLevel);
      return;
    }
    setAlertState(getAlertMessage("idle"), "idle");
    return;
  }

  const priority = [...detections].sort((a, b) => b.confidence - a.confidence)[0];
  const message = getAlertMessage(priority.label);
  lastDetectionAt = Date.now();
  setAlertState(message, priority.severity);

  const now = Date.now();
  if ("speechSynthesis" in window && now - lastSpeechAt > 4000) {
    refreshSpeechVoices();
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = LANGUAGE_CODES[selectedLanguage] || "en-IN";
    const voice = getSpeechVoice(selectedLanguage);
    if (voice) {
      utterance.voice = voice;
    }
    window.speechSynthesis.speak(utterance);
    lastSpeechAt = now;
  }
}

function toggleScanning() {
  if (scanTimer) {
    clearInterval(scanTimer);
    scanTimer = null;
    toggleScanButton.textContent = t("startDetection");
    setDetectionState(false);
    return;
  }

  scanTimer = setInterval(() => {
    scanFrame().catch(() => {});
  }, 2500);
  toggleScanButton.textContent = t("stopDetection");
  setDetectionState(true);
}

startCameraButton.addEventListener("click", () => {
  startCamera().catch(() => {
    cameraMessage.textContent = t("cameraFailed");
  });
});

document.addEventListener("pointerdown", createButtonRipple);
shortcutLinks.forEach((link) => {
  link.addEventListener("click", () => {
    shortcutLinks.forEach((item) => item.classList.remove("shortcut-active"));
    link.classList.add("shortcut-active");
  });
});
toggleScanButton.addEventListener("click", toggleScanning);
findSafeRouteButton.addEventListener("click", findSafeRoute);
loginButton.addEventListener("click", loginUser);
logoutButton.addEventListener("click", logoutUser);
submitReportButton.addEventListener("click", submitGovernmentReport);
reportImage?.addEventListener("change", () => {
  const file = reportImage.files?.[0];
  reportImageStatus.textContent = file ? `${t("roadImageSelected")}: ${file.name}` : t("roadImageHelp");
});
themeToggle.addEventListener("click", () => {
  applyTheme(selectedTheme === "light" ? "dark" : "light");
  fetchHazards().catch(() => {});
});
languageSelect.addEventListener("change", () => {
  applyLanguage(languageSelect.value);
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  fetchHealth().catch(() => {});
});

if ("speechSynthesis" in window) {
  refreshSpeechVoices();
  window.speechSynthesis.onvoiceschanged = refreshSpeechVoices;
}

applyLanguage(selectedLanguage);
setSafeRouteMessageKey("safeRouteIdle", "idle");
fetchHealth().catch(() => {});
fetchHazards().catch(() => {});
fetchRecommendations().catch(() => {});
fetchAuthStatus().catch(() => {});
fetchReports().catch(() => {});
fetchMyReports().catch(() => {});
startGeolocationWatch();
setAlertState(getAlertMessage("idle"), "idle");
setDetectionState(false);
