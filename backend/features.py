import hashlib
import json
import re
import uuid
from datetime import date, datetime, timezone

from backend import auth, db, forms, rag

LANGUAGES = {"English", "Telugu", "Hindi"}
FACT_KEYS = (
    "full_name",
    "date_of_birth",
    "address",
    "mobile",
    "aadhaar_number",
    "pan",
    "father_name",
    "business_name",
)

COPY = {
    "English": {
        "today": "Today",
        "next": "Next",
        "after": "After approval",
        "refusal": "I could not verify this detail in the official source extracts. I will not guess.",
        "advisory": "Advisory check only. This is not an official determination.",
        "draft": "Independent assistant draft. Verify at the official link before acting.",
        "mismatch": "{field} looks different in the form and your proof: form value “{expected}”, proof value “{found}”.",
        "invalid": "{field} does not look like a valid format: “{value}”.",
        "matched": "No obvious name, date, ID or format mismatch was found in the supplied text.",
        "action_compare": "Compare the spelling and name order with the exact text on your proof document.",
        "action_correct": "Correct the value before submitting, or request a correction from the issuing authority.",
        "action_verify": "Verify the current requirement on the official source link.",
        "no_jargon": "No reviewed jargon terms were detected in this text.",
        "upcoming": "Upcoming",
        "soon": "Due soon",
        "overdue": "Overdue",
        "on_track": "On track",
        "stuck": "Needs follow-up",
    },
    "Telugu": {
        "today": "ఈ రోజు",
        "next": "తదుపరి",
        "after": "ఆమోదం తర్వాత",
        "refusal": "అధికారిక వనరుల సారాంశాల్లో ఈ వివరం ధృవీకరించలేకపోయాను. నేను ఊహించను.",
        "advisory": "సలహా తనిఖీ మాత్రమే. ఇది అధికారిక నిర్ణయం కాదు.",
        "draft": "స్వతంత్ర సహాయక డ్రాఫ్ట్. చర్య తీసుకునే ముందు అధికారిక లింక్\u200cలో ధృవీకరించండి.",
        "mismatch": "ఫారమ్\u200cలోని {field} మరియు మీ పత్రంలోని వివరాలు భిన్నంగా ఉన్నాయి: ఫారమ్ “{expected}”, పత్రం “{found}”.",
        "invalid": "{field} సరైన ఫార్మాట్\u200cలో లేదు: “{value}”.",
        "matched": "ఇచ్చిన వచనంలో పేరు, తేదీ, ID లేదా ఫార్మాట్ అసమతుల్యత కనిపించలేదు.",
        "action_compare": "మీ పత్రంలోని అక్షరాలు మరియు పేరు క్రమంతో పోల్చి చూడండి.",
        "action_correct": "సమర్పించే ముందు విలువను సరిచేయండి లేదా జారీ చేసే అధికారి నుండి సరిదిద్దాలని అడగండి.",
        "action_verify": "అధికారిక వనరు లింక్\u200cలో ప్రస్తుత అవసరాన్ని ధృవీకరించండి.",
        "no_jargon": "ఈ వచనంలో సమీక్షించిన పదజాలం కనిపించలేదు.",
        "upcoming": "రాబోయే",
        "soon": "త్వరలో గడువు",
        "overdue": "గడువు దాటింది",
        "on_track": "సాధారణం",
        "stuck": "అనుసరించాలి",
    },
    "Hindi": {
        "today": "आज",
        "next": "अगला चरण",
        "after": "स्वीकृति के बाद",
        "refusal": "मैं आधिकारिक स्रोत अंशों में यह विवरण सत्यापित नहीं कर सका। मैं अनुमान नहीं लगाऊँगा।",
        "advisory": "केवल सलाहकार जाँच। यह आधिकारिक निर्णय नहीं है।",
        "draft": "स्वतंत्र सहायक ड्राफ़्ट। कार्य करने से पहले आधिकारिक लिंक पर सत्यापित करें।",
        "mismatch": "फ़ॉर्म और आपके प्रमाण में {field} अलग दिख रहा है: फ़ॉर्म “{expected}”, प्रमाण “{found}”।",
        "invalid": "{field} सही प्रारूप में नहीं दिख रहा: “{value}”।",
        "matched": "दिए गए पाठ में नाम, तारीख, आईडी या प्रारूप का कोई स्पष्ट मतभेद नहीं मिला।",
        "action_compare": "अपने प्रमाण दस्तावेज़ में लिखे अक्षरों और नाम क्रम से तुलना करें।",
        "action_correct": "जमा करने से पहले मान ठीक करें या जारी करने वाले प्राधिकरण से सुधार माँगें।",
        "action_verify": "आधिकारिक स्रोत लिंक पर वर्तमान आवश्यकता सत्यापित करें।",
        "no_jargon": "इस पाठ में समीक्षित शब्दावली नहीं मिली।",
        "upcoming": "आगामी",
        "soon": "शीघ्र नियत तिथि",
        "overdue": "नियत तिथि बीती",
        "on_track": "सामान्य",
        "stuck": "फ़ॉलो-अप चाहिए",
    },
}

DETECTORS = {
    "learner-licence": ["learner", "driving licence", "driving license", "ll", "lmv", "sarathi", "డ్రైవింగ్", "लर्नर", "ड्राइविंग"],
    "passport": ["passport", "passport seva", "reissue", "పాస్", "पासपोर्ट"],
    "aadhaar-card": ["aadhaar", "uidai", "enrolment", "update", "ఆధార్", "आधार"],
    "scholarship": ["scholarship", "student", "marksheet", "bonafide", "స్కాలర్", "छात्रवृत्ति"],
    "bank-account": ["bank account", "bank", "kyc", " savings", "బ్యాంక్", "बैंक"],
    "gst-registration": ["gst", "gstin", "taxpayer", "business registration", "జీఎస్టీ", "जीएसटी"],
}

SOURCE_LINKS = {
    "learner-licence": "https://parivahan.gov.in/",
    "passport": "https://www.passportindia.gov.in/",
    "aadhaar-card": "https://uidai.gov.in/",
    "scholarship": "https://nsp.gov.in/fagPage",
    "bank-account": "https://www.rbi.org.in/commonman/Upload/English/FAQs/PDFs/KYC09062025.pdf",
    "gst-registration": "https://www.gst.gov.in/",
}

JOURNEYS = {
    "learner-licence": {
        "title": {"en": "Learner licence journey", "te": "లెర్నర్ లైసెన్స్ ప్రయాణం", "hi": "लर्नर लाइसेंस यात्रा"},
        "today": {
            "en": ["Check your state transport portal", "Confirm age and vehicle class rules", "Collect identity, address and age proof"],
            "te": ["మీ రాష్ట్ర రవాణా పోర్టల్\u200cను తనిఖీ చేయండి", "వయస్సు మరియు వాహన తరగతి నియమాలను ధృవీకరించండి", "గుర్తింపు, చిరునామా మరియు వయస్సు పత్రాలను సిద్ధం చేయండి"],
            "hi": ["अपने राज्य परिवहन पोर्टल की जाँच करें", "आयु और वाहन श्रेणी के नियम सत्यापित करें", "पहचान, पता और आयु प्रमाण इकट्ठा करें"],
        },
        "next": {
            "en": ["Fill the learner licence application", "Upload proofs and pay the official fee", "Book an appointment if your state requires one"],
            "te": ["లెర్నర్ లైసెన్స్ దరఖాస్తు పూర్తి చేయండి", "పత్రాలు అప్\u200cలోడ్ చేసి అధికారిక ఫీజు చెల్లించండి", "రాష్ట్రం అవసరమైతే అపాయింట్\u200cమెంట్ బుక్ చేయండి"],
            "hi": ["लर्नर लाइसेंस आवेदन भरें", "प्रमाण अपलोड करें और आधिकारिक शुल्क भरें", "यदि राज्य आवश्यक करे तो अपॉइंटमेंट बुक करें"],
        },
        "after": {
            "en": ["Download the acknowledgement", "Attend the appointment or test", "Collect the licence through the official portal"],
            "te": ["గ్రహణ పత్రాన్ని డౌన్\u200cలోడ్ చేయండి", "అపాయింట్\u200cమెంట్ లేదా పరీక్షకు హాజరు కావండి", "అధికారిక పోర్టల్ నుండి లైసెన్స్ పొందండి"],
            "hi": ["स्वीकृति पत्र डाउनलोड करें", "अपॉइंटमेंट या परीक्षा में उपस्थित हों", "आधिकारिक पोर्टल से लाइसेंस प्राप्त करें"],
        },
    },
    "passport": {
        "title": {"en": "Passport journey", "te": "పాస్\u200cపోర్ట్ ప్రయాణం", "hi": "पासपोर्ट यात्रा"},
        "today": {
            "en": ["Choose fresh passport or reissue", "Check document requirements for your case", "Keep photo, identity, address and date-of-birth proof ready"],
            "te": ["కొత్త పాస్\u200cపోర్ట్ లేదా పునఃజారీ ఎంచుకోండి", "మీ కేసుకు పత్ర అవసరాలు చూడండి", "ఫోటో, గుర్తింపు, చిరునామా మరియు జన్మతేదీ పత్రాలు సిద్ధంగా ఉంచండి"],
            "hi": ["नया पासपोर्ट या पुनः जारी चुनें", "अपने मामले के दस्तावेज़ देखें", "फ़ोटो, पहचान, पता और जन्म तिथि प्रमाण तैयार रखें"],
        },
        "next": {
            "en": ["Register on Passport Seva", "Fill the application and upload documents", "Pay the fee and book an appointment"],
            "te": ["పాస్\u200cపోర్ట్ సేవాలో నమోదు చేయండి", "దరఖాస్తు పూర్తి చేసి పత్రాలు అప్\u200cలోడ్ చేయండి", "ఫీజు చెల్లించి అపాయింట్\u200cమెంట్ బుక్ చేయండి"],
            "hi": ["पासपोर्ट सेवा पर पंजीकरण करें", "आवेदन भरें और दस्तावेज़ अपलोड करें", "शुल्क भरें और अपॉइंटमेंट बुक करें"],
        },
        "after": {
            "en": ["Attend the PSK appointment", "Complete police verification if required", "Track and collect the passport officially"],
            "te": ["PSK అపాయింట్\u200cమెంట్\u200cకు హాజరు కావండి", "అవసరమైతే పోలీస్ ధృవీకరణ పూర్తి చేయండి", "పాస్\u200cపోర్ట్\u200cను అధికారికంగా ట్రాక్ చేసి పొందండి"],
            "hi": ["PSK अपॉइंटमेंट पर जाएँ", "आवश्यक हो तो पुलिस सत्यापन पूरा करें", "पासपोर्ट की आधिकारिक स्थिति देखें और प्राप्त करें"],
        },
    },
    "aadhaar-card": {
        "title": {"en": "Aadhaar update journey", "te": "ఆధార్ నవీకరణ ప్రయాణం", "hi": "आधार अपडेट यात्रा"},
        "today": {
            "en": ["Decide which detail needs correction", "Confirm supporting proof for that detail", "Keep your registered mobile ready for OTP"],
            "te": ["ఏ వివరం సరిదిద్దాలో నిర్ణయించండి", "ఆ వివరానికి సహాయక పత్రం ధృవీకరించండి", "OTP కోసం నమోదిత మొబైల్ సిద్ధంగా ఉంచండి"],
            "hi": ["तय करें कि कौन-सा विवरण सुधारना है", "उस विवरण का समर्थन प्रमाण देखें", "OTP के लिए पंजीकृत मोबाइल तैयार रखें"],
        },
        "next": {
            "en": ["Start the update on the official UIDAI portal", "Upload proof and submit the request", "Note the official update request number"],
            "te": ["అధికారిక UIDAI పోర్టల్\u200cలో నవీకరణ ప్రారంభించండి", "పత్రం అప్\u200cలోడ్ చేసి అభ్యర్థన సమర్పించండి", "అధికారిక అభ్యర్థన సంఖ్య నోట్ చేయండి"],
            "hi": ["आधिकारिक UIDAI पोर्टल पर अपडेट शुरू करें", "प्रमाण अपलोड करें और अनुरोध जमा करें", "आधिकारिक अनुरोध संख्या नोट करें"],
        },
        "after": {
            "en": ["Track the request with the official number", "Respond to any verification query", "Download or verify the updated record"],
            "te": ["అధికారిక సంఖ్యతో అభ్యర్థనను ట్రాక్ చేయండి", "ఏదైనా ధృవీకరణ ప్రశ్నకు స్పందించండి", "నవీకరించిన రికార్డ్\u200cను డౌన్\u200cలోడ్ లేదా ధృవీకరించండి"],
            "hi": ["आधिकारिक संख्या से अनुरोध ट्रैक करें", "किसी सत्यापन प्रश्न का उत्तर दें", "अपडेट किया गया रिकॉर्ड डाउनलोड या सत्यापित करें"],
        },
    },
    "scholarship": {
        "title": {"en": "Scholarship journey", "te": "స్కాలర్\u200cషిప్ ప్రయాణం", "hi": "छात्रवृत्ति यात्रा"},
        "today": {
            "en": ["Identify the exact scheme and state", "Read the official eligibility notification", "Collect marksheets, income and category proof"],
            "te": ["స్కీమ్ మరియు రాష్ట్రాన్ని గుర్తించండి", "అధికారిక అర్హత నోటిఫికేషన్ చదవండి", "మార్కుల పత్రాలు, ఆదాయ మరియు వర్గ పత్రాలు సిద్ధం చేయండి"],
            "hi": ["सही योजना और राज्य पहचानें", "आधिकारिक पात्रता सूचना पढ़ें", "अंक पत्र, आय और श्रेणी प्रमाण इकट्ठा करें"],
        },
        "next": {
            "en": ["Fill the application before the deadline", "Upload documents exactly as named in the notice", "Save the acknowledgement and reference number"],
            "te": ["గడువులోగా దరఖాస్తు పూర్తి చేయండి", "నోటిఫికేషన్\u200cలో పేర్కొన్న విధంగా పత్రాలు అప్\u200cలోడ్ చేయండి", "గ్రహణ పత్రం మరియు రిఫరెన్స్ నంబర్ భద్రపరచండి"],
            "hi": ["नियत तिथि से पहले आवेदन भरें", "सूचना में दिए नाम के अनुसार दस्तावेज़ अपलोड करें", "स्वीकृति पत्र और संदर्भ संख्या सहेजें"],
        },
        "after": {
            "en": ["Track selection and verification", "Respond quickly to document queries", "Check disbursement through official channels"],
            "te": ["ఎంపిక మరియు ధృవీకరణను ట్రాక్ చేయండి", "పత్ర ప్రశ్నలకు వెంటనే స్పందించండి", "అధికారిక మార్గాల్లో చెల్లింపు తనిఖీ చేయండి"],
            "hi": ["चयन और सत्यापन ट्रैक करें", "दस्तावेज़ प्रश्नों का तुरंत उत्तर दें", "आधिकारिक चैनलों से भुगतान देखें"],
        },
    },
    "bank-account": {
        "title": {"en": "Bank account journey", "te": "బ్యాంక్ ఖాతా ప్రయాణం", "hi": "बैंक खाता यात्रा"},
        "today": {
            "en": ["Choose the bank and account type", "Check current KYC requirements", "Collect identity, address and PAN or Form 60"],
            "te": ["బ్యాంక్ మరియు ఖాతా రకం ఎంచుకోండి", "ప్రస్తుత KYC అవసరాలు చూడండి", "గుర్తింపు, చిరునామా మరియు PAN లేదా ఫామ్ 60 సిద్ధం చేయండి"],
            "hi": ["बैंक और खाता प्रकार चुनें", "वर्तमान KYC आवश्यकताएँ देखें", "पहचान, पता और PAN या फ़ॉर्म 60 इकट्ठा करें"],
        },
        "next": {
            "en": ["Apply online or at the branch", "Complete KYC and video verification if needed", "Make the initial deposit if required"],
            "te": ["ఆన్\u200cలైన్ లేదా బ్రాంచ్\u200cలో దరఖాస్తు చేయండి", "అవసరమైతే KYC మరియు వీడియో ధృవీకరణ పూర్తి చేయండి", "అవసరమైతే ప్రారంభ డిపాజిట్ చేయండి"],
            "hi": ["ऑनलाइन या शाखा में आवेदन करें", "आवश्यक हो तो KYC और वीडियो सत्यापन पूरा करें", "आवश्यक हो तो प्रारंभिक जमा करें"],
        },
        "after": {
            "en": ["Collect account details from the bank", "Activate net banking or UPI if needed", "Store the official acknowledgement safely"],
            "te": ["బ్యాంక్ నుండి ఖాతా వివరాలు పొందండి", "అవసరమైతే నెట్\u200cబ్యాంకింగ్ లేదా UPI సక్రియం చేయండి", "అధికారిక గ్రహణ పత్రం భద్రపరచండి"],
            "hi": ["बैंक से खाता विवरण प्राप्त करें", "आवश्यक हो तो नेटबैंकिंग या UPI सक्रिय करें", "आधिकारिक स्वीकृति सुरक्षित रखें"],
        },
    },
    "gst-registration": {
        "title": {"en": "GST registration journey", "te": "GST నమోదు ప్రయాణం", "hi": "GST पंजीकरण यात्रा"},
        "today": {
            "en": ["Confirm whether registration is required", "Collect PAN, address and bank proof", "Prepare authorised signatory details"],
            "te": ["నమోదు అవసరమా కాదా ధృవీకరించండి", "PAN, చిరునామా మరియు బ్యాంక్ పత్రాలు సిద్ధం చేయండి", "అధీకృత సంతకర్త వివరాలు సిద్ధం చేయండి"],
            "hi": ["पंजीकरण आवश्यक है या नहीं, तय करें", "PAN, पता और बैंक प्रमाण इकट्ठा करें", "अधिकृत हस्ताक्षरकर्ता विवरण तैयार करें"],
        },
        "next": {
            "en": ["Apply on the official GST portal", "Upload proofs and submit", "Note the application reference number"],
            "te": ["అధికారిక GST పోర్టల్\u200cలో దరఖాస్తు చేయండి", "పత్రాలు అప్\u200cలోడ్ చేసి సమర్పించండి", "దరఖాస్తు రిఫరెన్స్ నంబర్ నోట్ చేయండి"],
            "hi": ["आधिकारिक GST पोर्टल पर आवेदन करें", "प्रमाण अपलोड करें और जमा करें", "आवेदन संदर्भ संख्या नोट करें"],
        },
        "after": {
            "en": ["Respond to authority queries", "Track the application status officially", "Download the certificate after approval"],
            "te": ["అధికారుల ప్రశ్నలకు స్పందించండి", "దరఖాస్తు స్థితిని అధికారికంగా ట్రాక్ చేయండి", "ఆమోదం తర్వాత ధృవపత్రం డౌన్\u200cలోడ్ చేయండి"],
            "hi": ["प्राधिकरण प्रश्नों का उत्तर दें", "आवेदन स्थिति आधिकारिक रूप से ट्रैक करें", "स्वीकृति के बाद प्रमाणपत्र डाउनलोड करें"],
        },
    },
    "generic": {
        "title": {"en": "Application journey", "te": "దరఖాస్తు ప్రయాణం", "hi": "आवेदन यात्रा"},
        "today": {
            "en": ["Describe the outcome you want", "Write down your state and applicant category", "List documents you already have"],
            "te": ["మీకు కావాల్సిన ఫలితాన్ని వివరించండి", "మీ రాష్ట్రం మరియు దరఖాస్తుదారు వర్గం రాయండి", "మీ వద్ద ఉన్న పత్రాల జాబితా తయారు చేయండి"],
            "hi": ["आप चाहते हैं कि क्या हो, लिखें", "अपना राज्य और आवेदक श्रेणी लिखें", "आपके पास मौजूद दस्तावेज़ों की सूची बनाएँ"],
        },
        "next": {
            "en": ["Ask the assistant for the exact application", "Prepare the official document checklist", "Fill the application through the official portal"],
            "te": ["సరైన దరఖాస్తును అడిగి తెలుసుకోండి", "అధికారిక పత్రాల జాబితా సిద్ధం చేయండి", "అధికారిక పోర్టల్\u200cలో దరఖాస్తు పూర్తి చేయండి"],
            "hi": ["सहायक से सही आवेदन पूछें", "आधिकारिक दस्तावेज़ सूची तैयार करें", "आधिकारिक पोर्टल पर आवेदन भरें"],
        },
        "after": {
            "en": ["Save the acknowledgement", "Track with the official reference number", "Verify the final outcome officially"],
            "te": ["గ్రహణ పత్రం భద్రపరచండి", "అధికారిక రిఫరెన్స్ నంబర్\u200cతో ట్రాక్ చేయండి", "చివరి ఫలితాన్ని అధికారికంగా ధృవీకరించండి"],
            "hi": ["स्वीकृति पत्र सहेजें", "आधिकारिक संदर्भ संख्या से ट्रैक करें", "अंतिम परिणाम आधिकारिक रूप से सत्यापित करें"],
        },
    },
}

JARGON = [
    {
        "patterns": ["arn", "application reference number"],
        "meanings": {
            "en": "ARN is the application reference number used to track an application.",
            "te": "ARN అనేది దరఖాస్తును ట్రాక్ చేయడానికి ఉపయోగించే రిఫరెన్స్ సంఖ్య.",
            "hi": "ARN आवेदन ट्रैक करने के लिए उपयोग होने वाला संदर्भ नंबर है।",
        },
    },
    {
        "patterns": ["srn", "service request number"],
        "meanings": {
            "en": "SRN is the service request number created after you submit a request.",
            "te": "SRN అనేది అభ్యర్థన సమర్పించిన తర్వాత వచ్చే సేవా అభ్యర్థన సంఖ్య.",
            "hi": "SRN अनुरोध जमा करने के बाद बनने वाला सेवा अनुरोध नंबर है।",
        },
    },
    {
        "patterns": ["ll", "learner licence", "learner license"],
        "meanings": {
            "en": "LL means learner licence, a temporary permit to learn driving.",
            "te": "LL అంటే లెర్నర్ లైసెన్స్, డ్రైవింగ్ నేర్చుకోవడానికి తాత్కాలిక అనుమతి.",
            "hi": "LL का अर्थ लर्नर लाइसेंस है, जो ड्राइविंग सीखने की अस्थायी अनुमति है।",
        },
    },
    {
        "patterns": ["lmv"],
        "meanings": {
            "en": "LMV means light motor vehicle, usually a car or small passenger vehicle.",
            "te": "LMV అంటే లైట్ మోటార్ వెహికల్, సాధారణంగా కారు లేదా చిన్న వాహనం.",
            "hi": "LMV का अर्थ हल्का मोटर वाहन है, आमतौर पर कार या छोटा यात्री वाहन।",
        },
    },
    {
        "patterns": ["kyc"],
        "meanings": {
            "en": "KYC means identity verification required by banks and financial services.",
            "te": "KYC అంటే బ్యాంకులు మరియు ఆర్థిక సేవలు కోరే గుర్తింపు ధృవీకరణ.",
            "hi": "KYC का अर्थ पहचान सत्यापन है, जो बैंक और वित्तीय सेवाएँ माँगती हैं।",
        },
    },
    {
        "patterns": ["pan"],
        "meanings": {
            "en": "PAN is a ten-character tax identifier issued by the income tax department.",
            "te": "PAN అనేది ఆదాయపన్ను శాఖ జారీ చేసే పది అక్షరాల పన్ను గుర్తింపు సంఖ్య.",
            "hi": "PAN आयकर विभाग द्वारा जारी दस अक्षरों का कर पहचान नंबर है।",
        },
    },
    {
        "patterns": ["uid", "aadhaar"],
        "meanings": {
            "en": "UID or Aadhaar is a twelve-digit identity number issued by UIDAI.",
            "te": "UID లేదా ఆధార్ అనేది UIDAI జారీ చేసే పన్నెండు అంకెల గుర్తింపు సంఖ్య.",
            "hi": "UID या आधार UIDAI द्वारा जारी बारह अंकों का पहचान नंबर है।",
        },
    },
    {
        "patterns": ["gstin"],
        "meanings": {
            "en": "GSTIN is the fifteen-character GST registration number of a business.",
            "te": "GSTIN అనేది వ్యాపారానికి చెందిన పదిహేను అక్షరాల GST నమోదు సంఖ్య.",
            "hi": "GSTIN व्यवसाय का पंद्रह अक्षरों वाला GST पंजीकरण नंबर है।",
        },
    },
    {
        "patterns": ["psk"],
        "meanings": {
            "en": "PSK means Passport Seva Kendra, where passport appointments are handled.",
            "te": "PSK అంటే పాస్\u200cపోర్ట్ సేవా కేంద్రం, ఇక్కడ అపాయింట్\u200cమెంట్లు జరుగుతాయి.",
            "hi": "PSK का अर्थ पासपोर्ट सेवा केंद्र है, जहाँ अपॉइंटमेंट निपटाए जाते हैं।",
        },
    },
    {
        "patterns": ["csc"],
        "meanings": {
            "en": "CSC means Common Service Centre, a local digital service help point.",
            "te": "CSC అంటే కామన్ సర్వీస్ సెంటర్, స్థానిక డిజిటల్ సేవా సహాయ కేంద్రం.",
            "hi": "CSC का अर्थ कॉमन सर्विस सेंटर है, जो स्थानीय डिजिटल सेवा सहायता केंद्र है।",
        },
    },
    {
        "patterns": ["bonafide"],
        "meanings": {
            "en": "Bonafide certificate confirms that a person is a genuine student of an institution.",
            "te": "బోనాఫైడ్ ధృవపత్రం ఒక వ్యక్తి సంస్థలో నిజమైన విద్యార్థి అని ధృవీకరిస్తుంది.",
            "hi": "बोनाफ़ाइड प्रमाणपत्र पुष्टि करता है कि व्यक्ति संस्थान का वास्तविक छात्र है।",
        },
    },
    {
        "patterns": ["acknowledgement", "acknowledgment"],
        "meanings": {
            "en": "An acknowledgement is the official receipt showing that your application was received.",
            "te": "గ్రహణ పత్రం అనేది దరఖాస్తు అందుకున్నట్లు చూపే అధికారిక రసీదు.",
            "hi": "स्वीकृति पत्र वह आधिकारिक रसीद है जो दर्शाती है कि आवेदन प्राप्त हुआ।",
        },
    },
]


def language_code(language: str) -> str:
    return forms.language_code(language)


def copy_for(language: str) -> dict:
    return COPY.get(language if language in LANGUAGES else "English", COPY["English"])


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def as_json(value) -> str:
    return json.dumps(value, ensure_ascii=False)


def from_json(value: str | None, default):
    if not value:
        return default
    try:
        return json.loads(value)
    except json.JSONDecodeError:
        return default


def normalize_language(language: str) -> str:
    return language if language in LANGUAGES else "English"


def detect_application(message: str) -> str:
    lowered = f" {message.lower()} "
    scores = []
    for key, keywords in DETECTORS.items():
        score = sum(1 for keyword in keywords if keyword in lowered)
        scores.append((score, key))
    scores.sort(reverse=True)
    return scores[0][1] if scores and scores[0][0] > 0 else "generic"


def structured_sources(records: list[dict], fallback_url: str | None = None) -> list[dict]:
    sources = [
        {
            "title": record.get("source_title", "Official source"),
            "url": record.get("source_url", ""),
            "last_checked": record.get("last_checked", ""),
            "excerpt": record.get("text", "")[:600],
        }
        for record in records
    ]
    if not sources and fallback_url:
        sources.append(
            {
                "title": "Official starting point",
                "url": fallback_url,
                "last_checked": "",
                "excerpt": "Open the official portal to confirm current rules, fees and documents.",
            }
        )
    return sources


def journey_plan(message: str, language: str) -> dict:
    language = normalize_language(language)
    code = language_code(language)
    key = detect_application(message)
    plan = JOURNEYS.get(key, JOURNEYS["generic"])
    records = rag.retrieve(message, top_k=3)
    fallback_url = SOURCE_LINKS.get(key)
    sources = structured_sources(records, fallback_url)
    text = copy_for(language)
    phases = []
    for phase_key in ("today", "next", "after"):
        phases.append(
            {
                "key": phase_key,
                "title": text[phase_key],
                "items": plan[phase_key].get(code, plan[phase_key]["en"]),
            }
        )
    return {
        "language": language,
        "title": plan["title"].get(code, plan["title"]["en"]),
        "detected_application": key,
        "phases": phases,
        "sources": sources,
        "refusal_receipt": None if records else text["refusal"],
        "disclaimer": text["advisory"],
    }


def source_truth(query: str, language: str) -> dict:
    language = normalize_language(language)
    records = rag.retrieve(query, top_k=4)
    key = detect_application(query)
    sources = structured_sources(records, SOURCE_LINKS.get(key))
    text = copy_for(language)
    return {
        "language": language,
        "verified": bool(records),
        "sources": sources,
        "refusal_receipt": None if records else text["refusal"],
        "note": text["advisory"],
    }


def normalize_value(value: str, field_id: str) -> str:
    cleaned = re.sub(r"\s+", " ", str(value or "").strip().lower())
    cleaned = re.sub(r"[^\w\s/]", "", cleaned)
    if field_id in {"full_name", "legal_name", "father_name", "business_name"}:
        return " ".join(sorted(cleaned.split()))
    if field_id in {"mobile", "aadhaar_number"}:
        return re.sub(r"\D", "", cleaned)
    if field_id == "pan":
        return re.sub(r"\W", "", cleaned)
    if field_id == "date_of_birth":
        digits = re.sub(r"\D", "", cleaned)
        return digits[-8:] if digits else ""
    return cleaned


def format_issue(field_id: str, value: str) -> str | None:
    if field_id == "mobile":
        return None if re.match(r"^[6-9]\d{9}$", re.sub(r"\D", "", value)) else "mobile"
    if field_id == "aadhaar_number":
        return None if re.match(r"^\d{12}$", re.sub(r"\D", "", value)) else "aadhaar_number"
    if field_id == "pan":
        return None if re.match(r"^[a-z]{5}\d{4}[a-z]$", re.sub(r"\W", "", value.lower())) else "pan"
    if field_id == "date_of_birth":
        digits = re.sub(r"\D", "", value)
        if len(digits) == 8:
            day, month, year = int(digits[:2]), int(digits[2:4]), int(digits[4:])
            if 1 <= day <= 31 and 1 <= month <= 12 and 1900 <= year <= date.today().year:
                return None
        return "date_of_birth"
    return None


def docket_check(form_key: str, values: dict[str, str], documents: list[dict], language: str) -> dict:
    language = normalize_language(language)
    code = language_code(language)
    text = copy_for(language)
    template = forms.get_template(form_key)
    if not template:
        raise ValueError("Unknown form type")

    document_text = "\n".join(str(item.get("text") or "") for item in documents).strip()
    proof_values = forms.extract_values(document_text, template) if document_text else {}
    findings = []
    checked_fields = 0

    for field in template["fields"]:
        field_id = field["id"]
        label = field["labels"].get(code, field["labels"]["en"])
        form_value = str(values.get(field_id) or "").strip()
        proof_value = str(proof_values.get(field_id) or "").strip()
        if form_value or proof_value:
            checked_fields += 1

        if form_value and proof_value and normalize_value(form_value, field_id) != normalize_value(proof_value, field_id):
            findings.append(
                {
                    "severity": "high",
                    "field": field_id,
                    "label": label,
                    "message": text["mismatch"].format(field=label, expected=form_value, found=proof_value),
                    "action": text["action_compare"],
                }
            )
        elif form_value and format_issue(field_id, form_value):
            findings.append(
                {
                    "severity": "medium",
                    "field": field_id,
                    "label": label,
                    "message": text["invalid"].format(field=label, value=form_value),
                    "action": text["action_correct"],
                }
            )
        elif proof_value and not form_value:
            findings.append(
                {
                    "severity": "low",
                    "field": field_id,
                    "label": label,
                    "message": text["mismatch"].format(field=label, expected="not filled", found=proof_value),
                    "action": text["action_correct"],
                }
            )

    actions = list(dict.fromkeys(item["action"] for item in findings)) or [text["matched"], text["action_verify"]]
    digest_source = as_json({"form_key": form_key, "values": values, "documents": documents, "language": language})
    draft_id = hashlib.sha256(digest_source.encode("utf-8")).hexdigest()[:12].upper()
    return {
        "language": language,
        "form_key": form_key,
        "title": template["title"].get(code, template["title"]["en"]),
        "source_url": template["source_url"],
        "draft_id": draft_id,
        "checked_fields": checked_fields,
        "document_count": len(documents),
        "findings": findings,
        "actions": actions,
        "risk": "advisory",
        "disclaimer": text["advisory"],
    }


def decode_jargon(value: str, language: str) -> dict:
    language = normalize_language(language)
    code = language_code(language)
    lowered = value.lower()
    matches = []
    seen = set()
    for entry in JARGON:
        if any(pattern in lowered for pattern in entry["patterns"]):
            term = entry["patterns"][0].upper()
            if term in seen:
                continue
            seen.add(term)
            matches.append({"term": term, "meaning": entry["meanings"].get(code, entry["meanings"]["en"])})
    return {
        "language": language,
        "matches": matches,
        "note": copy_for(language)["advisory"] if matches else copy_for(language)["no_jargon"],
    }


def grievance_draft(issue: str, application: str, language: str) -> dict:
    language = normalize_language(language)
    code = language_code(language)
    issue = issue.strip()[:800]
    application = application.strip()[:120]
    templates = {
        "en": (
            f"Subject: Request for help with {application}\n\n"
            f"I am writing about: {issue}.\n"
            "I request that the concerned department check my case, tell me the current status, and guide me on the next step. "
            "I am willing to provide any additional document that is required. "
            "Please treat this as a request for guidance and correction, not as a legal notice.\n\n"
            "Name: [your name]\nReference number: [if available]\nContact: [your phone or email]"
        ),
        "te": (
            f"విషయం: {application} సంబంధించి సహాయం కోరుతూ\n\n"
            f"నా అభ్యర్థన: {issue}.\n"
            "సంబంధిత శాఖ దయచేసి నా కేసును పరిశీలించి, ప్రస్తుత స్థితి మరియు తదుపరి చర్య తెలియజేయాలని కోరుతున్నాను. "
            "అవసరమైన అదనపు పత్రాన్ని ఇవ్వడానికి నేను సిద్ధంగా ఉన్నాను. "
            "ఇది చట్టపరమైన నోటీస్ కాదు, మార్గదర్శకత్వం కోసం అభ్యర్థన మాత్రమే.\n\n"
            "పేరు: [మీ పేరు]\nరిఫరెన్స్ నంబర్: [ఉంటే]\nసంప్రదింపు: [ఫోన్ లేదా ఇమెయిల్]"
        ),
        "hi": (
            f"विषय: {application} के संबंध में सहायता अनुरोध\n\n"
            f"मेरा अनुरोध है: {issue}.\n"
            "संबंधित विभाग से अनुरोध है कि मेरा मामला देखें, वर्तमान स्थिति बताएँ और अगले चरण के बारे में मार्गदर्शन करें। "
            "मैं आवश्यक कोई भी अतिरिक्त दस्तावेज़ देने के लिए तैयार हूँ। "
            "यह कानूनी नोटिस नहीं, केवल मार्गदर्शन और सुधार का अनुरोध है।\n\n"
            "नाम: [आपका नाम]\nसंदर्भ संख्या: [यदि उपलब्ध हो]\nसंपर्क: [फ़ोन या ईमेल]"
        ),
    }
    channels = {
        "en": ["Department helpdesk", "CPGRAMS", "Common Service Centre"],
        "te": ["శాఖ హెల్ప్\u200cడెస్క్", "CPGRAMS", "కామన్ సర్వీస్ సెంటర్"],
        "hi": ["विभाग हेल्पडेस्क", "CPGRAMS", "कॉमन सर्विस सेंटर"],
    }
    return {
        "language": language,
        "application": application,
        "draft": templates.get(code, templates["en"]),
        "channels": channels.get(code, channels["en"]),
        "disclaimer": copy_for(language)["advisory"],
        "submitted": False,
    }


def counter_script(need: str, application: str, language: str) -> dict:
    language = normalize_language(language)
    code = language_code(language)
    need = need.strip()[:500]
    application = application.strip()[:120]
    scripts = {
        "en": (
            f"Hello, I need help with {application}. My issue is: {need}. "
            "I have my identity proof, address proof and application reference ready. "
            "Could you please tell me which document is missing and where I should submit it?"
        ),
        "te": (
            f"నమస్తే, నాకు {application} సంబంధించి సహాయం కావాలి. నా సమస్య: {need}. "
            "నా గుర్తింపు పత్రం, చిరునామా పత్రం మరియు దరఖాస్తు రిఫరెన్స్ నా వద్ద ఉన్నాయి. "
            "ఏ పత్రం లోపించిందో, దాన్ని ఎక్కడ సమర్పించాలో దయచేసి చెప్పండి."
        ),
        "hi": (
            f"नमस्ते, मुझे {application} के लिए मदद चाहिए। मेरी समस्या है: {need}। "
            "मेरे पास पहचान प्रमाण, पता प्रमाण और आवेदन संदर्भ तैयार हैं। "
            "कृपया बताएँ कि कौन-सा दस्तावेज़ कम है और उसे कहाँ जमा करना है?"
        ),
    }
    checklist = {
        "en": ["Original proofs", "Copies", "Reference number", "Fee receipt if any", "Pen and form"],
        "te": ["అసలు పత్రాలు", "కాపీలు", "రిఫరెన్స్ నంబర్", "ఫీజు రసీదు", "పెన్ మరియు ఫారమ్"],
        "hi": ["मूल प्रमाण", "प्रतियाँ", "संदर्भ नंबर", "शुल्क रसीद", "पेन और फ़ॉर्म"],
    }
    return {
        "language": language,
        "script": scripts.get(code, scripts["en"]),
        "checklist": checklist.get(code, checklist["en"]),
        "disclaimer": copy_for(language)["advisory"],
    }


def log_event(user_id: str, event: str, detail: str) -> None:
    with db.connect() as connection:
        connection.execute(
            "INSERT INTO audit_events (id, user_id, event, detail, created_at) VALUES (?, ?, ?, ?, ?)",
            (str(uuid.uuid4()), user_id, event, detail[:1000], now()),
        )


def save_fact(user_id: str, key: str, value: str, language: str, consent: bool) -> dict:
    if key not in FACT_KEYS:
        raise ValueError("Unsupported fact key")
    if not value.strip():
        raise ValueError("Fact value is required")
    if not consent:
        raise ValueError("Consent is required to save a fact")
    record = {
        "key": key,
        "value": value.strip(),
        "language": normalize_language(language),
        "updated_at": now(),
    }
    with db.connect() as connection:
        connection.execute(
            """
            INSERT INTO facts (id, user_id, key, value, language, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id, key) DO UPDATE SET
                value = excluded.value,
                language = excluded.language,
                updated_at = excluded.updated_at
            """,
            (str(uuid.uuid4()), user_id, key, record["value"], record["language"], record["updated_at"]),
        )
        connection.execute(
            "INSERT INTO consents (id, user_id, purpose, version, accepted, created_at) VALUES (?, ?, ?, ?, 1, ?)",
            (str(uuid.uuid4()), user_id, "fact_vault", "2026-11-28", now()),
        )
    log_event(user_id, "fact_saved", key)
    return record


def get_facts(user_id: str) -> list[dict]:
    with db.connect() as connection:
        rows = connection.execute(
            "SELECT key, value, language, updated_at FROM facts WHERE user_id = ? ORDER BY key",
            (user_id,),
        ).fetchall()
    return [dict(row) for row in rows]


def delete_fact(user_id: str, key: str) -> None:
    with db.connect() as connection:
        connection.execute("DELETE FROM facts WHERE user_id = ? AND key = ?", (user_id, key))
    log_event(user_id, "fact_deleted", key)


def save_case(user_id: str, message: str, plan: dict) -> dict:
    record = {
        "id": str(uuid.uuid4()),
        "message": message.strip(),
        "language": plan.get("language", "English"),
        "plan": plan,
        "created_at": now(),
    }
    with db.connect() as connection:
        connection.execute(
            """
            INSERT INTO cases (id, user_id, message, language, plan_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (record["id"], user_id, record["message"], record["language"], as_json(plan), record["created_at"]),
        )
    log_event(user_id, "case_saved", record["id"])
    return {"id": record["id"], "message": record["message"], "language": record["language"], "created_at": record["created_at"]}


def get_cases(user_id: str) -> list[dict]:
    with db.connect() as connection:
        rows = connection.execute(
            "SELECT id, message, language, plan_json, created_at FROM cases WHERE user_id = ? ORDER BY created_at DESC LIMIT 20",
            (user_id,),
        ).fetchall()
    return [
        {
            "id": row["id"],
            "message": row["message"],
            "language": row["language"],
            "plan": from_json(row["plan_json"], {}),
            "created_at": row["created_at"],
        }
        for row in rows
    ]


def status_snapshot(row) -> dict:
    text = copy_for(row["language"] or "English")
    try:
        submitted = date.fromisoformat(str(row["submitted_at"])[:10])
    except ValueError:
        submitted = date.today()
    expected = max(1, int(row["expected_days"] or 30))
    elapsed = max(0, (date.today() - submitted).days)
    stuck = elapsed > expected
    return {
        "id": row["id"],
        "application": row["application"],
        "reference": row["reference"],
        "stage": row["stage"],
        "submitted_at": row["submitted_at"],
        "expected_days": expected,
        "elapsed_days": elapsed,
        "language": row["language"] or "English",
        "status": text["stuck"] if stuck else text["on_track"],
        "stuck": stuck,
        "notes": row["notes"] or "",
    }


def save_status(user_id: str, payload: dict) -> dict:
    try:
        date.fromisoformat(str(payload["submitted_at"])[:10])
    except (ValueError, KeyError) as exc:
        raise ValueError("Submitted date must be YYYY-MM-DD") from exc
    record_id = str(uuid.uuid4())
    values = (
        record_id,
        user_id,
        payload["application"].strip()[:120],
        payload.get("reference", "").strip()[:120],
        payload.get("stage", "Submitted").strip()[:120],
        payload["submitted_at"][:10],
        max(1, int(payload.get("expected_days", 30))),
        payload.get("notes", "").strip()[:1000],
        normalize_language(payload.get("language", "English")),
        now(),
    )
    with db.connect() as connection:
        connection.execute(
            """
            INSERT INTO statuses (
                id, user_id, application, reference, stage, submitted_at,
                expected_days, notes, language, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            values,
        )
        row = connection.execute("SELECT * FROM statuses WHERE id = ?", (record_id,)).fetchone()
    log_event(user_id, "status_saved", record_id)
    return status_snapshot(row)


def get_statuses(user_id: str) -> list[dict]:
    with db.connect() as connection:
        rows = connection.execute(
            "SELECT * FROM statuses WHERE user_id = ? ORDER BY submitted_at DESC",
            (user_id,),
        ).fetchall()
    return [status_snapshot(row) for row in rows]


def update_status(user_id: str, status_id: str, payload: dict) -> dict:
    updates = []
    values = []
    for key in ("stage", "notes", "expected_days"):
        if key in payload:
            updates.append(f"{key} = ?")
            values.append(payload[key])
    if not updates:
        raise ValueError("No status changes were provided")
    values.extend([status_id, user_id])
    with db.connect() as connection:
        connection.execute(
            f"UPDATE statuses SET {', '.join(updates)} WHERE id = ? AND user_id = ?",
            values,
        )
        row = connection.execute("SELECT * FROM statuses WHERE id = ? AND user_id = ?", (status_id, user_id)).fetchone()
    if not row:
        raise ValueError("Status record not found")
    log_event(user_id, "status_updated", status_id)
    return status_snapshot(row)


def deadline_snapshot(row) -> dict:
    text = copy_for(row["language"] or "English")
    try:
        due = date.fromisoformat(str(row["due_date"])[:10])
    except ValueError:
        due = date.today()
    days_left = (due - date.today()).days
    status = text["overdue"] if days_left < 0 else text["soon"] if days_left <= 7 else text["upcoming"]
    return {
        "id": row["id"],
        "title": row["title"],
        "due_date": row["due_date"],
        "source_url": row["source_url"] or "",
        "notes": row["notes"] or "",
        "language": row["language"] or "English",
        "days_left": days_left,
        "status": status,
    }


def save_deadline(user_id: str, payload: dict) -> dict:
    try:
        date.fromisoformat(str(payload["due_date"])[:10])
    except (ValueError, KeyError) as exc:
        raise ValueError("Due date must be YYYY-MM-DD") from exc
    record_id = str(uuid.uuid4())
    with db.connect() as connection:
        connection.execute(
            """
            INSERT INTO deadlines (id, user_id, title, due_date, source_url, notes, language, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record_id,
                user_id,
                payload["title"].strip()[:160],
                payload["due_date"][:10],
                payload.get("source_url", "").strip()[:500],
                payload.get("notes", "").strip()[:1000],
                normalize_language(payload.get("language", "English")),
                now(),
            ),
        )
        row = connection.execute("SELECT * FROM deadlines WHERE id = ?", (record_id,)).fetchone()
    log_event(user_id, "deadline_saved", record_id)
    return deadline_snapshot(row)


def get_deadlines(user_id: str) -> list[dict]:
    with db.connect() as connection:
        rows = connection.execute(
            "SELECT * FROM deadlines WHERE user_id = ? ORDER BY due_date",
            (user_id,),
        ).fetchall()
    return [deadline_snapshot(row) for row in rows]


def delete_deadline(user_id: str, deadline_id: str) -> None:
    with db.connect() as connection:
        connection.execute("DELETE FROM deadlines WHERE id = ? AND user_id = ?", (deadline_id, user_id))
    log_event(user_id, "deadline_deleted", deadline_id)


def save_grievance(user_id: str, payload: dict, draft: dict) -> dict:
    record_id = str(uuid.uuid4())
    with db.connect() as connection:
        connection.execute(
            """
            INSERT INTO grievances (id, user_id, language, application, issue, draft, channel, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record_id,
                user_id,
                draft["language"],
                payload.get("application", "")[:120],
                payload.get("issue", "")[:800],
                draft["draft"],
                payload.get("channel", "")[:120],
                now(),
            ),
        )
    log_event(user_id, "grievance_saved", record_id)
    return {"id": record_id, "created_at": now()}


def get_grievances(user_id: str) -> list[dict]:
    with db.connect() as connection:
        rows = connection.execute(
            """
            SELECT id, language, application, issue, draft, channel, created_at
            FROM grievances WHERE user_id = ? ORDER BY created_at DESC
            """,
            (user_id,),
        ).fetchall()
    return [dict(row) for row in rows]


def export_user_data(user_id: str) -> dict:
    return {
        "facts": get_facts(user_id),
        "cases": get_cases(user_id),
        "statuses": get_statuses(user_id),
        "deadlines": get_deadlines(user_id),
        "grievances": get_grievances(user_id),
    }
