import type { Language } from '../types';

export const ASSETS = {
  logo: '/src/assets/images/awaazsetu_logo.png',
  appleIcon: '/src/assets/images/awaazsetu_apple_icon.png',
  pipelineLeak: '/src/assets/images/pipeline_leak.png',
  citizenAvatar: '/src/assets/images/citizen_profile_rohit_1795840010999.jpg',
  sanitationBin: '/src/assets/images/sanitation_overflow_bin_1795840011166.jpg',
  potholeCloseup: '/src/assets/images/pothole_road_closeup_1795840011106.jpg',
  potholeTraffic: '/src/assets/images/pothole_street_traffic_1795840012556.jpg',
};

export interface LangStrings {
  taglineEn: string;
  taglineNative: string;
  selectLanguageTitle: string;
  superpowersTitle: string;
  getStartedOtp: string;
  exploreFirst: string;
  greeting: string;
  greetingNative: string;
  speakHeadline: string;
  speakSubtitle: string;
  tapToRecord: string;
  activeInWard: string;
  viewOnMap: string;
  sampleVoicePrompt: string;
  sampleVoiceTranslation: string;
  sampleDetectedQuote: string;
  sampleDetectedCategory: string;
}

export const LANG_COPY: Record<Language, LangStrings> = {
  en: {
    taglineEn: 'One Voice. One Community. One Solution.',
    taglineNative: 'एक आवाज़ • एक समुदाय • एक समाधान',
    selectLanguageTitle: 'Select Language / भाषा चुनें',
    superpowersTitle: 'Civic Superpowers For You',
    getStartedOtp: 'Get Started with Mobile OTP',
    exploreFirst: 'Explore Community Issues First',
    greeting: 'Namaste, Rohit!',
    greetingNative: 'નમસ્તે રોહિત • Good Morning',
    speakHeadline: 'Speak your civic issue',
    speakSubtitle: 'તમારી સમસ્યા બોલીને જણાવો (Gujarati / Hindi / English)',
    tapToRecord: 'Tap to record grievance',
    activeInWard: 'Active in Bodakdev',
    viewOnMap: 'View on Map',
    sampleVoicePrompt: '"Potholes near sector 4 community center require asphalt repairs"',
    sampleVoiceTranslation: 'Translation: "Road asphalt near Sector 4 community center needs urgent patching"',
    sampleDetectedQuote: 'AI detected: "Potholes near Sector 4 community center require asphalt repairs"',
    sampleDetectedCategory: 'Categorized: Road Infrastructure',
  },
  hi: {
    taglineEn: 'One Voice. One Community. One Solution.',
    taglineNative: 'एक आवाज़ • एक समुदाय • एक समाधान',
    selectLanguageTitle: 'अपनी भाषा चुनें / Select Language',
    superpowersTitle: 'आपके लिए नागरिक सुविधाएं',
    getStartedOtp: 'मोबाइल OTP से शुरू करें',
    exploreFirst: 'पहले स्थानीय शिकायतें देखें',
    greeting: 'नमस्ते, रोहित!',
    greetingNative: 'सुप्रभात • बोडकदेव, वार्ड 14',
    speakHeadline: 'अपनी समस्या बोलकर बताएं',
    speakSubtitle: 'गुजराती / हिंदी / अंग्रेजी में अपनी आवाज रिकॉर्ड करें',
    tapToRecord: 'शिकायत रिकॉर्ड करने के लिए टैप करें',
    activeInWard: 'बोडकदेव में सक्रिय मुद्दे',
    viewOnMap: 'मानचित्र पर देखें',
    sampleVoicePrompt: '"सेक्टर 4 पार्क की स्ट्रीट लाइट दो दिन से खराब है"',
    sampleVoiceTranslation: 'Translation: "Streetlights at Sector 4 park have not been working for two days"',
    sampleDetectedQuote: 'AI ने पहचाना: "सेक्टर 4 पार्क की स्ट्रीट लाइट दो दिन से खराब है"',
    sampleDetectedCategory: 'श्रेणी: स्ट्रीटलाइट और विद्युत',
  },
  gu: {
    taglineEn: 'One Voice. One Community. One Solution.',
    taglineNative: 'એક અવાજ • એક સમુદાય • એક સમાધાન',
    selectLanguageTitle: 'ભાષા પસંદ કરો / Select Language',
    superpowersTitle: 'તમારા માટે નાગરિક સુવિધાઓ',
    getStartedOtp: 'મોબાઇલ OTP થી શરૂ કરો',
    exploreFirst: 'પહેલા વિસ્તારની ફરિયાદો જુઓ',
    greeting: 'નમસ્તે, રોહિત!',
    greetingNative: 'શુભ સવાર • બોડકદેવ, વોર્ડ 14',
    speakHeadline: 'તમારી સમસ્યા બોલીને જણાવો',
    speakSubtitle: 'ગુજરાતી / હિન્દી / અંગ્રેજીમાં અવાજ દ્વારા ફરિયાદ નોંધાવો',
    tapToRecord: 'ફરિયાદ રેકોર્ડ કરવા માટે ટેપ કરો',
    activeInWard: 'બોડકદેવમાં સક્રિય ફરિયાદો',
    viewOnMap: 'નકશા પર જુઓ',
    sampleVoicePrompt: '"Mara ward ma streetlight band che"',
    sampleVoiceTranslation: 'Translation: "Streetlights in my ward are not functioning"',
    sampleDetectedQuote: 'AI એ ઓળખ્યું: "મારા વોર્ડમાં સ્ટ્રીટલાઇટ બંધ છે"',
    sampleDetectedCategory: 'શ્રેણી: સ્ટ્રીટલાઇટ અને ઇલેક્ટ્રિકલ',
  },
};
