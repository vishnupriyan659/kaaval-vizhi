import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FileText,
  Globe,
  LogIn,
  LogOut,
  Paperclip,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import { VigilWordmark } from './VigilWordmark';
import { useVigil } from '../context/VigilContext';
import { TAMIL_NADU_DISTRICTS } from '../data/syntheticDataset';
import { ComplaintRecord, FraudCategory } from '../types/vigil';
import { formatInr } from '../services/apiAdapter';
import { SignatureButton } from './ui/SignatureButton';

type Lang = 'en' | 'ta';

const COPY: Record<
  Lang,
  {
    portalTitle: string;
    portalSubtitle: string;
    demoBanner: string;
    tabRegister: string;
    tabTrack: string;
    backHome: string;
    stepLabels: [string, string, string, string];
    catPrompt: string;
    districtLabel: string;
    dateLabel: string;
    titleLabel: string;
    titlePlaceholder: string;
    descLabel: string;
    descPlaceholder: string;
    lossLabel: string;
    aliasLabel: string;
    aliasHint: string;
    identifiersHeading: string;
    identifiersSub: string;
    uploadLabel: string;
    uploadHint: string;
    addSampleDoc: string;
    reviewHeading: string;
    reviewSub: string;
    nextBtn: string;
    prevBtn: string;
    submitBtn: string;
    confirmTitle: string;
    confirmSub: string;
    refLabel: string;
    trackNowBtn: string;
    viewInPoliceBtn: string;
    fileAnotherBtn: string;
    trackHeading: string;
    trackPlaceholder: string;
    trackBtn: string;
    sampleRefs: string;
    notFound: string;
    fillDemoScenario: string;
  }
> = {
  en: {
    portalTitle: 'Citizen Cybercrime Reporting',
    portalSubtitle: 'Submit a synthetic demonstration complaint or track your existing reference.',
    demoBanner:
      'Hackathon Demonstration Portal: Use fictional or sample information only. Do not enter real personal identifiers, Aadhaar numbers, OTPs, or official credentials.',
    tabRegister: 'Register Complaint',
    tabTrack: 'Track Status',
    backHome: 'Home',
    stepLabels: [
      'Category & Location',
      'Incident & Loss',
      'Digital Clues & Files',
      'Review & Submit',
    ],
    catPrompt: 'Select the type of cyber incident',
    districtLabel: 'District (Tamil Nadu)',
    dateLabel: 'Incident Date',
    titleLabel: 'Brief Incident Subject',
    titlePlaceholder: 'e.g., Spoofed electricity bill UPI debit',
    descLabel: 'Describe what happened',
    descPlaceholder:
      'Explain how you were contacted, any payment request or link received, and the sequence of events...',
    lossLabel: 'Reported Financial Loss (₹ INR)',
    aliasLabel: 'Demonstration Complainant Alias',
    aliasHint: 'Use a synthetic name or alias (e.g., Citizen Demo — Adyar)',
    identifiersHeading: 'Digital Identifiers & Supporting Evidence',
    identifiersSub:
      'Fields adapt automatically to your chosen category so investigators can trace faster.',
    uploadLabel: 'Supporting Documents (Optional)',
    uploadHint: 'Attach screenshots, UPI receipts, or chat logs (stored locally in demo session)',
    addSampleDoc: 'Attach sample receipt',
    reviewHeading: 'Review Demonstration Complaint',
    reviewSub: 'Confirm details before generating your tracking reference.',
    nextBtn: 'Continue',
    prevBtn: 'Back',
    submitBtn: 'Submit Complaint',
    confirmTitle: 'Demonstration Complaint Registered',
    confirmSub:
      'Your complaint has been logged with a demonstration reference and synchronized immediately with the Kaaval Vizhi Police Intelligence Centre.',
    refLabel: 'Complaint Reference Number',
    trackNowBtn: 'Track This Complaint',
    viewInPoliceBtn: 'Open in Police Intelligence Centre',
    fileAnotherBtn: 'Register Another Complaint',
    trackHeading: 'Track Complaint Progress',
    trackPlaceholder: 'Enter Reference ID (e.g. TN-CYB-2027-0412)',
    trackBtn: 'Check Status',
    sampleRefs: 'Recent demonstration references',
    notFound: 'No demonstration complaint matched that reference ID.',
    fillDemoScenario: 'Pre-fill sample UPI case',
  },
  ta: {
    portalTitle: 'குடிமக்கள் சைபர் குற்றப் புகார் தளம்',
    portalSubtitle: 'மாதிரி சைபர் புகாரைப் பதிவு செய்யவும் அல்லது புகாரின் நிலையை அறியவும்.',
    demoBanner:
      'ஹேக்கத்தான் மாதிரி தளம்: மாதிரி தரவுகளை மட்டுமே பயன்படுத்தவும். உண்மையான ஆதார், வங்கி கடவுச்சொல் அல்லது தனிப்பட்ட தகவல்களை உள்ளிட வேண்டாம்.',
    tabRegister: 'புகார் பதிவு',
    tabTrack: 'புகார் நிலை',
    backHome: 'முகப்பு',
    stepLabels: [
      'வகை & மாவட்டம்',
      'விவரம் & இழப்பு',
      'டிஜிட்டல் ஆதாரங்கள்',
      'சரிபார்ப்பு & சமர்ப்பிப்பு',
    ],
    catPrompt: 'சைபர் மோசடி வகையைத் தேர்ந்தெடுக்கவும்',
    districtLabel: 'மாவட்டம் (தமிழ்நாடு)',
    dateLabel: 'சம்பவம் நடந்த தேதி',
    titleLabel: 'புகார் தலைப்பு',
    titlePlaceholder: 'எ.கா., போலி மின் கட்டண UPI மோசடி',
    descLabel: 'நடந்த சம்பவத்தை விவரிக்கவும்',
    descPlaceholder:
      'உங்களை எவ்வாறு தொடர்பு கொண்டனர், அனுப்பப்பட்ட இணைப்பு அல்லது பணப் பரிமாற்ற விவரங்களை எழுதவும்...',
    lossLabel: 'நிதி இழப்பு தொகை (₹ INR)',
    aliasLabel: 'மாதிரி புகார்தாரர் பெயர்',
    aliasHint: 'மாதிரி பெயரை உள்ளிடவும் (எ.கா., குடிமகன் மாதிரி — சென்னை)',
    identifiersHeading: 'டிஜிட்டல் அடையாளங்கள் & ஆவணங்கள்',
    identifiersSub: 'தேர்ந்தெடுத்த புகார் வகைக்கேற்ப புலங்கள் தானாக மாறும்.',
    uploadLabel: 'ஆதார ஆவணங்கள் (விருப்பம்)',
    uploadHint: 'UPI ரசீதுகள், ஸ்கிரீன்ஷாட்கள் அல்லது உரையாடல் நகல்களை இணைக்கவும்',
    addSampleDoc: 'மாதிரி ரசீது இணைக்கவும்',
    reviewHeading: 'புகார் விவரங்களைச் சரிபார்க்கவும்',
    reviewSub: 'குறிப்பு எண்ணை உருவாக்கும் முன் விவரங்களை உறுதிசெய்யவும்.',
    nextBtn: 'தொடரவும்',
    prevBtn: 'பின்செல்',
    submitBtn: 'புகாரைச் சமர்ப்பிக்கவும்',
    confirmTitle: 'மாதிரி புகார் வெற்றிகரமாகப் பதிவு செய்யப்பட்டது',
    confirmSub: 'உங்கள் புகார் உடனடியாக காவல் விழி நுண்ணறிவு மையத்துடன் இணைக்கப்பட்டுள்ளது.',
    refLabel: 'புகார் குறிப்பு எண்',
    trackNowBtn: 'புகார் நிலையைப் பார்வையிடுக',
    viewInPoliceBtn: 'காவல் நுண்ணறிவு மையத்தில் திறக்கவும்',
    fileAnotherBtn: 'புதிய புகார் பதிவு',
    trackHeading: 'புகார் நிலையை அறியவும்',
    trackPlaceholder: 'குறிப்பு எண்ணை உள்ளிடவும் (எ.கா. TN-CYB-2027-0412)',
    trackBtn: 'நிலையைக் காண்க',
    sampleRefs: 'சமீபத்திய மாதிரி குறிப்பு எண்கள்',
    notFound: 'இந்த குறிப்பு எண்ணுடன் எந்தப் புகாரும் இல்லை.',
    fillDemoScenario: 'மாதிரி UPI புகாரை நிரப்பவும்',
  },
};

const CATEGORIES: { value: FraudCategory; labelEn: string; labelTa: string; hintEn: string }[] = [
  {
    value: 'UPI Payment Fraud',
    labelEn: 'UPI Payment Fraud',
    labelTa: 'UPI பணப் பரிமாற்ற மோசடி',
    hintEn: 'Collect requests, spoofed QR codes, or fake bill debits',
  },
  {
    value: 'Cryptocurrency Investment Fraud',
    labelEn: 'Cryptocurrency Investment Fraud',
    labelTa: 'கிரிப்டோகரன்சி முதலீட்டு மோசடி',
    hintEn: 'Fake arbitrage apps, USDT transfers, or wallet drainers',
  },
  {
    value: 'Phishing & Spoofed Website',
    labelEn: 'Phishing & Spoofed Website',
    labelTa: 'போலி இணையதளம் & பிஷிங்',
    hintEn: 'Cloned utility, bank KYC, or government portals',
  },
  {
    value: 'Banking & KYC Impersonation',
    labelEn: 'Banking & KYC Impersonation',
    labelTa: 'வங்கி & KYC ஆள்மாறாட்டம்',
    hintEn: 'NEFT/RTGS redirection, vendor invoice or OTP fraud',
  },
  {
    value: 'Task & Job Recruitment Scam',
    labelEn: 'Task & Job Recruitment Scam',
    labelTa: 'வேலை & டாஸ்க் மோசடி',
    hintEn: 'Telegram prepaid tasks, review jobs, or VIP tiers',
  },
  {
    value: 'Digital Arrest & Extortion',
    labelEn: 'Digital Arrest & Extortion',
    labelTa: 'டிஜிட்டல் கைது மிரட்டல்',
    hintEn: 'Fake parcel seizure or impersonated police video calls',
  },
];

export const CitizenPortal: React.FC = () => {
  const {
    complaints,
    citizenUser,
    citizenMyComplaints,
    loginCitizen,
    registerCitizen,
    logoutCitizen,
    submitCitizenComplaint,
    trackCitizenComplaint,
    setView,
    openComplaintInWorkspace,
    pushToast,
  } = useVigil();
  const [lang, setLang] = useState<Lang>('en');
  const [mode, setMode] = useState<'register' | 'track'>('register');
  const t = COPY[lang];

  // Citizen Auth panel state (optional sign-in / register for persistent My Complaints)
  const [authPanelOpen, setAuthPanelOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('karthik.demo@citizen.test');
  const [authPassword, setAuthPassword] = useState('Citizen@2026');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Multi-step registration state
  const [step, setStep] = useState<number>(0);
  const [category, setCategory] = useState<FraudCategory>('UPI Payment Fraud');
  const [district, setDistrict] = useState<string>('Chennai');
  const [incidentDate, setIncidentDate] = useState<string>('2026-12-27');
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [amountInr, setAmountInr] = useState<string>('');
  const [complainantAlias, setComplainantAlias] = useState<string>('');

  // Dynamic digital identifier fields
  const [upiId, setUpiId] = useState<string>('');
  const [utrNumber, setUtrNumber] = useState<string>('');
  const [bankAccount, setBankAccount] = useState<string>('');
  const [walletAddress, setWalletAddress] = useState<string>('');
  const [txHash, setTxHash] = useState<string>('');
  const [suspiciousUrl, setSuspiciousUrl] = useState<string>('');
  const [suspiciousEmail, setSuspiciousEmail] = useState<string>('');
  const [suspiciousPhone, setSuspiciousPhone] = useState<string>('');
  const [socialHandle, setSocialHandle] = useState<string>('');
  const [uploadedFiles, setUploadedFiles] = useState<{ name: string; sizeKb: number; file?: File }[]>([]);

  const [errorMsg, setErrorMsg] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submittedRecord, setSubmittedRecord] = useState<ComplaintRecord | null>(null);

  // Live backend tracking state
  const [trackQuery, setTrackQuery] = useState<string>(
    citizenMyComplaints[0]?.acknowledgementNo || complaints[0]?.referenceId || 'VIGIL-TN-2026-100001'
  );
  const [activeTrackRef, setActiveTrackRef] = useState<string>('');
  const [liveTracked, setLiveTracked] = useState<any | null>(null);
  const [trackLoading, setTrackLoading] = useState<boolean>(false);
  const [trackError, setTrackError] = useState<string>('');

  const trackedComplaint = useMemo(() => {
    if (liveTracked) {
      return {
        id: liveTracked.complaintId,
        referenceId: liveTracked.acknowledgementNo || liveTracked.complaintId,
        title: `${liveTracked.category} — ${liveTracked.district}`,
        category: liveTracked.category,
        district: liveTracked.district,
        amountInr: Number(liveTracked.reportedLoss || 0),
        status: liveTracked.status,
        documents: [],
        timelineUpdates: (liveTracked.steps || []).map((s: any) => ({
          date: s.done ? 'Completed' : 'Pending',
          label: s.label,
          detail: s.done ? 'Recorded in KAAVAL VIZHI MongoDB Atlas audit trail.' : 'Awaiting stage completion.',
          completed: Boolean(s.done),
        })),
      };
    }
    return complaints.find(
      (c) =>
        c.referenceId.toLowerCase() === activeTrackRef.trim().toLowerCase() ||
        c.id.toLowerCase() === activeTrackRef.trim().toLowerCase()
    );
  }, [liveTracked, complaints, activeTrackRef]);

  const executeLiveTrack = async (refVal: string) => {
    const clean = refVal.trim();
    if (!clean) return;
    setActiveTrackRef(clean);
    setTrackLoading(true);
    setTrackError('');
    try {
      const data = await trackCitizenComplaint(clean);
      setLiveTracked(data);
    } catch (err: any) {
      setLiveTracked(null);
      setTrackError(err?.message || t.notFound);
    } finally {
      setTrackLoading(false);
    }
  };

  const handleCitizenAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      if (authMode === 'login') {
        await loginCitizen(authEmail.trim(), authPassword);
      } else {
        await registerCitizen({
          fullName: authName.trim(),
          email: authEmail.trim(),
          password: authPassword,
          district,
          preferredLanguage: lang === 'ta' ? 'Tamil' : 'English',
        });
      }
      setAuthPanelOpen(false);
    } catch (err: any) {
      setAuthError(err?.message || 'Citizen authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePrefillSample = () => {
    setCategory('UPI Payment Fraud');
    setDistrict('Chennai');
    setIncidentDate('2027-02-17');
    setTitle('Urgent TNEB Disconnection SMS & UPI Verification Debit');
    setDescription(
      'Received an SMS stating domestic electricity supply would be disconnected at 9:00 PM. Clicked tneb-quickpay-verify.in and authorized a ₹10 UPI check to tneb.verifydesk@okaxis, followed by an unauthorized ₹88,500 debit under UTR 704891224501.'
    );
    setAmountInr('88500');
    setComplainantAlias('Citizen Demo — Mylapore');
    setUpiId('tneb.verifydesk@okaxis');
    setUtrNumber('704891224501');
    setSuspiciousUrl('https://tneb-quickpay-verify.in/bill-update');
    setSuspiciousPhone('+91-98400-00142 (Demo)');
    setUploadedFiles([{ name: 'Demo_UPI_Receipt_704891224501.pdf', sizeKb: 318 }]);
    setErrorMsg('');
    pushToast({
      tone: 'info',
      title: 'Sample UPI scenario loaded',
      detail: 'Step through the wizard to verify fields and synchronize with Police Intelligence.',
    });
  };

  const validateStep = (currentStep: number): boolean => {
    if (currentStep === 1) {
      if (title.trim().length < 5) {
        setErrorMsg(
          lang === 'en'
            ? 'Please enter a brief subject (at least 5 characters).'
            : 'குறைந்தது 5 எழுத்துக்களில் புகார் தலைப்பை உள்ளிடவும்.'
        );
        return false;
      }
      if (description.trim().length < 18) {
        setErrorMsg(
          lang === 'en'
            ? 'Please describe the incident in at least one full sentence.'
            : 'நடந்த சம்பவத்தை விரிவாக ஒரு வாக்கியத்திலாவது எழுதவும்.'
        );
        return false;
      }
      if (amountInr && Number(amountInr) < 0) {
        setErrorMsg(
          lang === 'en'
            ? 'Financial loss cannot be negative.'
            : 'இழப்பு தொகை எதிர்மறையாக இருக்கக் கூடாது.'
        );
        return false;
      }
    }
    if (currentStep === 2) {
      if (category === 'UPI Payment Fraud' && !upiId.trim() && !utrNumber.trim()) {
        setErrorMsg(
          lang === 'en'
            ? 'For UPI complaints, enter at least a UPI ID or UTR reference.'
            : 'UPI புகாருக்கு குறைந்தது UPI ID அல்லது UTR எண்ணை உள்ளிடவும்.'
        );
        return false;
      }
      if (
        category === 'Cryptocurrency Investment Fraud' &&
        !walletAddress.trim() &&
        !txHash.trim()
      ) {
        setErrorMsg(
          lang === 'en'
            ? 'For crypto complaints, provide a wallet address or transaction hash.'
            : 'கிரிப்டோ புகாருக்கு வாலட் முகவரி அல்லது பரிவர்த்தனை ஹாஷை உள்ளிடவும்.'
        );
        return false;
      }
      if (category === 'Phishing & Spoofed Website' && !suspiciousUrl.trim()) {
        setErrorMsg(
          lang === 'en'
            ? 'Please provide the suspicious website URL.'
            : 'சந்தேகத்திற்கிடமான இணையதள முகவரியை (URL) உள்ளிடவும்.'
        );
        return false;
      }
    }
    setErrorMsg('');
    return true;
  };

  const handleNext = () => {
    if (validateStep(step)) {
      setStep((s) => Math.min(3, s + 1));
    }
  };

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      const created = await submitCitizenComplaint({
        title,
        category,
        district,
        incidentDate,
        complainantAlias: complainantAlias || citizenUser?.fullName || `Citizen Demo (${district})`,
        amountInr: Number(amountInr) || 0,
        description,
        language: lang === 'ta' ? 'Tamil' : 'English',
        upiId,
        utrNumber,
        bankAccount,
        walletAddress,
        txHash,
        suspiciousUrl,
        suspiciousEmail,
        suspiciousPhone,
        socialHandle,
        uploadedFiles,
      });
      setSubmittedRecord(created);
      setTrackQuery(created.referenceId);
      setActiveTrackRef(created.referenceId);
      executeLiveTrack(created.referenceId);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to register complaint. Verify fields and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSubmittedRecord(null);
    setStep(0);
    setTitle('');
    setDescription('');
    setAmountInr('');
    setComplainantAlias('');
    setUpiId('');
    setUtrNumber('');
    setBankAccount('');
    setWalletAddress('');
    setTxHash('');
    setSuspiciousUrl('');
    setSuspiciousEmail('');
    setSuspiciousPhone('');
    setSocialHandle('');
    setUploadedFiles([]);
    setErrorMsg('');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const added = Array.from(files).map((f) => ({
      name: f.name,
      sizeKb: Math.max(10, Math.round(f.size / 1024)),
      file: f,
    }));
    setUploadedFiles((prev) => [...prev, ...added]);
  };

  const showUpiFields =
    category === 'UPI Payment Fraud' ||
    category === 'Task & Job Recruitment Scam' ||
    category === 'Banking & KYC Impersonation';
  const showCryptoFields =
    category === 'Cryptocurrency Investment Fraud' || category === 'Task & Job Recruitment Scam';
  const showWebsiteFields =
    category === 'Phishing & Spoofed Website' ||
    category === 'UPI Payment Fraud' ||
    category === 'Cryptocurrency Investment Fraud' ||
    category === 'Digital Arrest & Extortion';

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28 }}
      className={`min-h-screen bg-[#F4F6F4] text-[#252E2A] flex flex-col ${
        lang === 'ta' ? 'font-tamil' : ''
      }`}
    >
      {/* Compact Sticky Light Header */}
      <header className="bg-[#FAFBFA]/92 backdrop-blur-md border-b border-[#DCE2DE] sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setView('landing')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#69756F] hover:text-[#174539] transition-colors whitespace-nowrap shrink-0 py-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">{t.backHome}</span>
            </button>
            <span className="text-[#DCE2DE]" aria-hidden="true">
              |
            </span>
            <VigilWordmark size="sm" onClick={() => setView('landing')} />
          </div>

          {/* Bilingual Toggle */}
          <div
            role="group"
            aria-label="Language Selector"
            className="inline-flex items-center bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg p-0.5 shrink-0"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                lang === 'en'
                  ? 'bg-[#174539] text-white'
                  : 'text-[#69756F] hover:text-[#252E2A]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang('ta')}
              className={`px-2.5 py-1 text-xs font-medium font-tamil rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                lang === 'ta'
                  ? 'bg-[#174539] text-white'
                  : 'text-[#69756F] hover:text-[#252E2A]'
              }`}
            >
              தமிழ்
            </button>
          </div>
        </div>
      </header>

      <main className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-7 sm:py-10 flex-1">
        {/* Heading & Synthetic Notice */}
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#326A54]">
            Tamil Nadu Cyber Assistance
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[#252E2A] leading-tight mt-1 tracking-tight">
            {t.portalTitle}
          </h1>
          <p className="text-sm text-[#69756F] mt-1.5">{t.portalSubtitle}</p>

          <div className="mt-4 bg-[#EDF4EF] border border-[#C5D8CC] rounded-xl px-4 py-3 flex items-start gap-3">
            <ShieldAlert className="w-4 h-4 text-[#174539] shrink-0 mt-0.5" />
            <p className="text-xs text-[#252E2A] leading-relaxed">{t.demoBanner}</p>
          </div>

          {/* Authenticated Citizen Session Strip (RBAC: citizen) */}
          <div className="mt-3 bg-white border border-[#DCE2DE] rounded-xl px-4 py-3">
            {citizenUser ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-[#174539]" />
                  <span className="font-semibold text-[#252E2A]">{citizenUser.fullName}</span>
                  <span className="font-data text-[11px] text-[#326A54]">
                    ({citizenUser.citizenId} · {citizenMyComplaints.length} filed)
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  {citizenMyComplaints.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const firstAck = citizenMyComplaints[0].acknowledgementNo || citizenMyComplaints[0].complaintId;
                        setMode('track');
                        setTrackQuery(firstAck);
                        executeLiveTrack(firstAck);
                      }}
                      className="text-xs font-semibold text-[#174539] hover:underline cursor-pointer"
                    >
                      My Complaints
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={logoutCitizen}
                    className="inline-flex items-center gap-1 text-xs text-[#69756F] hover:text-[#B42318] cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#55625B]">
                    Sign in to link complaints to your Citizen Account (or submit as a guest demo).
                  </span>
                  <button
                    type="button"
                    onClick={() => setAuthPanelOpen((o) => !o)}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#174539] hover:underline cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    {authPanelOpen ? 'Close Sign-In' : 'Citizen Sign In / Register'}
                  </button>
                </div>

                {authPanelOpen && (
                  <form
                    onSubmit={handleCitizenAuthSubmit}
                    className="mt-3 pt-3 border-t border-[#EDF1EE] space-y-3"
                  >
                    <div className="flex items-center gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => setAuthMode('login')}
                        className={`font-semibold cursor-pointer ${
                          authMode === 'login' ? 'text-[#174539] underline' : 'text-[#69756F]'
                        }`}
                      >
                        Sign In
                      </button>
                      <button
                        type="button"
                        onClick={() => setAuthMode('register')}
                        className={`font-semibold cursor-pointer ${
                          authMode === 'register' ? 'text-[#174539] underline' : 'text-[#69756F]'
                        }`}
                      >
                        Create Account
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('login');
                          setAuthEmail('karthik.demo@citizen.test');
                          setAuthPassword('Citizen@2026');
                        }}
                        className="ml-auto text-[11px] font-data text-[#326A54] hover:underline cursor-pointer"
                      >
                        Fill Demo Citizen
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {authMode === 'register' && (
                        <input
                          type="text"
                          required
                          value={authName}
                          onChange={(e) => setAuthName(e.target.value)}
                          placeholder="Full Name (Demo)"
                          className="px-3 py-2 text-xs bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg"
                        />
                      )}
                      <input
                        type="email"
                        required
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        placeholder="citizen@demo.test"
                        className="px-3 py-2 text-xs font-data bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg"
                      />
                      <input
                        type="password"
                        required
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        placeholder="Password"
                        className="px-3 py-2 text-xs bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg"
                      />
                    </div>
                    {authError && <p className="text-xs text-[#B42318]">{authError}</p>}
                    <button
                      type="submit"
                      disabled={authBusy}
                      className="px-4 py-1.5 rounded-lg bg-[#174539] text-white text-xs font-medium hover:bg-[#11352C] disabled:opacity-60 cursor-pointer"
                    >
                      {authBusy ? 'Please wait…' : authMode === 'login' ? 'Sign In' : 'Register & Sign In'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center justify-between gap-4 border-b border-[#DCE2DE] mb-7">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`relative pb-3 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'register' ? 'text-[#174539]' : 'text-[#69756F] hover:text-[#252E2A]'
              }`}
            >
              {t.tabRegister}
              {mode === 'register' && (
                <motion.span
                  layoutId="citizen-tab-underline"
                  className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#174539]"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => setMode('track')}
              className={`relative pb-3 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'track' ? 'text-[#174539]' : 'text-[#69756F] hover:text-[#252E2A]'
              }`}
            >
              {t.tabTrack}
              {mode === 'track' && (
                <motion.span
                  layoutId="citizen-tab-underline"
                  className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#174539]"
                />
              )}
            </button>
          </div>

          {mode === 'register' && !submittedRecord && (
            <button
              type="button"
              onClick={handlePrefillSample}
              className="pb-3 text-xs font-semibold text-[#174539] hover:underline whitespace-nowrap cursor-pointer"
            >
              {t.fillDemoScenario}
            </button>
          )}
        </div>

        <AnimatePresence mode="wait">
          {mode === 'register' ? (
            submittedRecord ? (
              /* Confirmation Experience */
              <motion.div
                key="confirmed"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="bg-white border border-[#DCE2DE] rounded-2xl p-6 sm:p-8 shadow-xs"
              >
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-xl bg-[#EDF4EF] border border-[#C5D8CC] flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-6 h-6 text-[#174539]" />
                  </div>
                  <div>
                    <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#252E2A]">
                      {t.confirmTitle}
                    </h2>
                    <p className="text-sm text-[#69756F] mt-1.5 leading-relaxed">{t.confirmSub}</p>
                  </div>
                </div>

                <div className="mt-6 bg-[#F4F6F4] border border-[#DCE2DE] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#69756F]">{t.refLabel}</p>
                    <p className="font-data text-2xl font-semibold text-[#174539] mt-1">
                      {submittedRecord.referenceId}
                    </p>
                  </div>
                  <div className="text-xs text-[#69756F] space-y-1 sm:text-right">
                    <p className="font-semibold text-[#252E2A]">{submittedRecord.category}</p>
                    <p>
                      {submittedRecord.district} · {formatInr(submittedRecord.amountInr)}
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <SignatureButton
                    variant="primary"
                    size="md"
                    onClick={() => openComplaintInWorkspace(submittedRecord.id)}
                  >
                    {t.viewInPoliceBtn}
                  </SignatureButton>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTrackRef(submittedRecord.referenceId);
                      setTrackQuery(submittedRecord.referenceId);
                      setMode('track');
                      executeLiveTrack(submittedRecord.referenceId);
                    }}
                    className="px-5 py-2.5 rounded-xl bg-white border border-[#DCE2DE] text-[#252E2A] text-sm font-medium hover:border-[#174539] hover:text-[#174539] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {t.trackNowBtn}
                  </button>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-4 py-2.5 text-sm text-[#69756F] hover:text-[#252E2A] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {t.fileAnotherBtn}
                  </button>
                </div>
              </motion.div>
            ) : (
              /* Multi-Step Wizard */
              <motion.div
                key="wizard"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bg-white border border-[#DCE2DE] rounded-2xl p-5 sm:p-8 shadow-xs"
              >
                {/* Animated Step Progress */}
                <div className="mb-7">
                  <div className="grid grid-cols-4 gap-2.5">
                    {t.stepLabels.map((label, idx) => {
                      const active = idx === step;
                      const done = idx < step;
                      return (
                        <div key={label} className="flex flex-col">
                          <div className="h-1.5 rounded-full bg-[#EDF1EE] overflow-hidden mb-2">
                            <motion.div
                              initial={false}
                              animate={{ width: done || active ? '100%' : '0%' }}
                              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                              className={`h-full ${done ? 'bg-[#326A54]' : 'bg-[#174539]'}`}
                            />
                          </div>
                          <span
                            className={`text-[11px] leading-snug ${
                              active
                                ? 'font-semibold text-[#174539]'
                                : done
                                  ? 'text-[#252E2A]'
                                  : 'text-[#69756F]'
                            }`}
                          >
                            {idx + 1}. {label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Step Content */}
                <AnimatePresence mode="wait">
                  {step === 0 && (
                    <motion.div
                      key="step-0"
                      initial={{ opacity: 0, x: 14 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -14 }}
                      transition={{ duration: 0.22 }}
                      className="space-y-6"
                    >
                      <div>
                        <label className="block text-sm font-semibold text-[#252E2A] mb-3">
                          {t.catPrompt}
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {CATEGORIES.map((cat) => {
                            const selected = category === cat.value;
                            return (
                              <button
                                key={cat.value}
                                type="button"
                                onClick={() => setCategory(cat.value)}
                                className={`text-left p-4 rounded-xl border transition-all duration-150 cursor-pointer ${
                                  selected
                                    ? 'border-[#174539] bg-[#EDF4EF]/75 shadow-xs'
                                    : 'border-[#DCE2DE] bg-[#FAFBFA] hover:border-[#326A54]/60'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-sm font-semibold text-[#252E2A]">
                                    {lang === 'en' ? cat.labelEn : cat.labelTa}
                                  </span>
                                  {selected && (
                                    <Check className="w-4 h-4 text-[#174539] shrink-0" />
                                  )}
                                </div>
                                <p className="text-xs text-[#69756F] mt-1 leading-relaxed">
                                  {cat.hintEn}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#EDF1EE]">
                        <div>
                          <label
                            htmlFor="cit-district"
                            className="block text-xs font-medium text-[#252E2A] mb-1.5"
                          >
                            {t.districtLabel}
                          </label>
                          <select
                            id="cit-district"
                            value={district}
                            onChange={(e) => setDistrict(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg text-[#252E2A] focus:border-[#174539] focus:bg-white transition-colors"
                          >
                            {TAMIL_NADU_DISTRICTS.map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="cit-date"
                            className="block text-xs font-medium text-[#252E2A] mb-1.5"
                          >
                            {t.dateLabel}
                          </label>
                          <input
                            id="cit-date"
                            type="date"
                            value={incidentDate}
                            onChange={(e) => setIncidentDate(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm font-data bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg text-[#252E2A] focus:border-[#174539] focus:bg-white transition-colors"
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {step === 1 && (
                    <motion.div
                      key="step-1"
                      initial={{ opacity: 0, x: 14 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -14 }}
                      transition={{ duration: 0.22 }}
                      className="space-y-5"
                    >
                      <div>
                        <label
                          htmlFor="cit-title"
                          className="block text-xs font-medium text-[#252E2A] mb-1.5"
                        >
                          {t.titleLabel}
                        </label>
                        <input
                          id="cit-title"
                          type="text"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder={t.titlePlaceholder}
                          className="w-full px-3.5 py-2.5 text-sm bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg focus:border-[#174539] focus:bg-white transition-colors"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="cit-desc"
                          className="block text-xs font-medium text-[#252E2A] mb-1.5"
                        >
                          {t.descLabel}
                        </label>
                        <textarea
                          id="cit-desc"
                          rows={4}
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder={t.descPlaceholder}
                          className="w-full px-3.5 py-2.5 text-sm bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg focus:border-[#174539] focus:bg-white transition-colors leading-relaxed"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="cit-loss"
                            className="block text-xs font-medium text-[#252E2A] mb-1.5"
                          >
                            {t.lossLabel}
                          </label>
                          <input
                            id="cit-loss"
                            type="number"
                            min={0}
                            value={amountInr}
                            onChange={(e) => setAmountInr(e.target.value)}
                            placeholder="e.g. 85000"
                            className="w-full px-3.5 py-2.5 text-sm font-data bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg focus:border-[#174539] focus:bg-white transition-colors"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="cit-alias"
                            className="block text-xs font-medium text-[#252E2A] mb-1.5"
                          >
                            {t.aliasLabel}
                          </label>
                          <input
                            id="cit-alias"
                            type="text"
                            value={complainantAlias}
                            onChange={(e) => setComplainantAlias(e.target.value)}
                            placeholder={t.aliasHint}
                            className="w-full px-3.5 py-2.5 text-sm bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg focus:border-[#174539] focus:bg-white transition-colors"
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {step === 2 && (
                    <motion.div
                      key="step-2"
                      initial={{ opacity: 0, x: 14 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -14 }}
                      transition={{ duration: 0.22 }}
                      className="space-y-5"
                    >
                      <div>
                        <h3 className="text-sm font-semibold text-[#252E2A]">
                          {t.identifiersHeading}
                        </h3>
                        <p className="text-xs text-[#69756F] mt-0.5">
                          {t.identifiersSub} ({category})
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {showUpiFields && (
                          <>
                            <div>
                              <label className="block text-xs font-medium text-[#252E2A] mb-1.5">
                                Suspect UPI ID (VPA)
                              </label>
                              <input
                                type="text"
                                value={upiId}
                                onChange={(e) => setUpiId(e.target.value)}
                                placeholder="e.g. tneb.verifydesk@okaxis"
                                className="w-full px-3.5 py-2.5 text-sm font-data bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg focus:border-[#174539] focus:bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-[#252E2A] mb-1.5">
                                UTR / Payment Reference Number
                              </label>
                              <input
                                type="text"
                                value={utrNumber}
                                onChange={(e) => setUtrNumber(e.target.value)}
                                placeholder="e.g. 704891224501"
                                className="w-full px-3.5 py-2.5 text-sm font-data bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg focus:border-[#174539] focus:bg-white"
                              />
                            </div>
                          </>
                        )}

                        {(category === 'Banking & KYC Impersonation' ||
                          category === 'Digital Arrest & Extortion') && (
                          <div>
                            <label className="block text-xs font-medium text-[#252E2A] mb-1.5">
                              Beneficiary Bank Account Reference
                            </label>
                            <input
                              type="text"
                              value={bankAccount}
                              onChange={(e) => setBankAccount(e.target.value)}
                              placeholder="e.g. HDFC-DEMO-3319"
                              className="w-full px-3.5 py-2.5 text-sm font-data bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg focus:border-[#174539] focus:bg-white"
                            />
                          </div>
                        )}

                        {showCryptoFields && (
                          <>
                            <div>
                              <label className="block text-xs font-medium text-[#252E2A] mb-1.5">
                                Suspect Cryptocurrency Wallet Address
                              </label>
                              <input
                                type="text"
                                value={walletAddress}
                                onChange={(e) => setWalletAddress(e.target.value)}
                                placeholder="0x... or T... (Tron / ETH / Polygon)"
                                className="w-full px-3.5 py-2.5 text-sm font-data bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg focus:border-[#174539] focus:bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-[#252E2A] mb-1.5">
                                On-Chain Transaction Hash
                              </label>
                              <input
                                type="text"
                                value={txHash}
                                onChange={(e) => setTxHash(e.target.value)}
                                placeholder="0x... transaction hash"
                                className="w-full px-3.5 py-2.5 text-sm font-data bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg focus:border-[#174539] focus:bg-white"
                              />
                            </div>
                          </>
                        )}

                        {showWebsiteFields && (
                          <div>
                            <label className="block text-xs font-medium text-[#252E2A] mb-1.5">
                              Suspicious Website / Phishing URL
                            </label>
                            <input
                              type="text"
                              value={suspiciousUrl}
                              onChange={(e) => setSuspiciousUrl(e.target.value)}
                              placeholder="https://example-spoof.in"
                              className="w-full px-3.5 py-2.5 text-sm font-data bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg focus:border-[#174539] focus:bg-white"
                            />
                          </div>
                        )}

                        <div>
                          <label className="block text-xs font-medium text-[#252E2A] mb-1.5">
                            Reported Contact Phone / Sender (Demo)
                          </label>
                          <input
                            type="text"
                            value={suspiciousPhone}
                            onChange={(e) => setSuspiciousPhone(e.target.value)}
                            placeholder="+91-98400-00142 (Demo)"
                            className="w-full px-3.5 py-2.5 text-sm font-data bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg focus:border-[#174539] focus:bg-white"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#252E2A] mb-1.5">
                            Social Media Handle / Suspicious Email (Optional)
                          </label>
                          <input
                            type="text"
                            value={socialHandle || suspiciousEmail}
                            onChange={(e) => {
                              const v = e.target.value;
                              if (v.includes('@') && v.includes('.')) {
                                setSuspiciousEmail(v);
                                setSocialHandle('');
                              } else {
                                setSocialHandle(v);
                                setSuspiciousEmail('');
                              }
                            }}
                            placeholder="Telegram @handle or sender@domain.in"
                            className="w-full px-3.5 py-2.5 text-sm font-data bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg focus:border-[#174539] focus:bg-white"
                          />
                        </div>
                      </div>

                      {/* Supporting Documents Upload */}
                      <div className="pt-4 border-t border-[#EDF1EE]">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-medium text-[#252E2A]">
                            {t.uploadLabel}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setUploadedFiles((prev) => [
                                ...prev,
                                { name: `Synthetic_Evidence_${prev.length + 1}.pdf`, sizeKb: 245 },
                              ])
                            }
                            className="text-xs font-semibold text-[#174539] hover:underline cursor-pointer"
                          >
                            + {t.addSampleDoc}
                          </button>
                        </div>

                        <label className="flex flex-col items-center justify-center border border-dashed border-[#A9C2B3] bg-[#F4F6F4] rounded-xl p-5 cursor-pointer hover:border-[#174539] hover:bg-[#EDF4EF]/40 transition-colors">
                          <Upload className="w-5 h-5 text-[#174539] mb-1.5" />
                          <span className="text-xs font-medium text-[#252E2A]">{t.uploadHint}</span>
                          <input
                            type="file"
                            multiple
                            onChange={handleFileChange}
                            className="hidden"
                          />
                        </label>

                        {uploadedFiles.length > 0 && (
                          <ul className="mt-3 divide-y divide-[#EDF1EE] border border-[#DCE2DE] rounded-lg bg-white">
                            {uploadedFiles.map((file, idx) => (
                              <li
                                key={`${file.name}-${idx}`}
                                className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <Paperclip className="w-3.5 h-3.5 text-[#174539] shrink-0" />
                                  <span className="text-xs text-[#252E2A] truncate">
                                    {file.name}
                                  </span>
                                  <span className="text-[11px] font-data text-[#69756F] shrink-0">
                                    {file.sizeKb} KB
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setUploadedFiles((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  className="text-[#69756F] hover:text-[#B42318] p-1 cursor-pointer"
                                  aria-label="Remove file"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </motion.div>
                  )}

                  {step === 3 && (
                    <motion.div
                      key="step-3"
                      initial={{ opacity: 0, x: 14 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -14 }}
                      transition={{ duration: 0.22 }}
                      className="space-y-5"
                    >
                      <div>
                        <h3 className="text-sm font-semibold text-[#252E2A]">{t.reviewHeading}</h3>
                        <p className="text-xs text-[#69756F] mt-0.5">{t.reviewSub}</p>
                      </div>

                      <dl className="divide-y divide-[#EDF1EE] border border-[#DCE2DE] rounded-xl bg-[#FAFBFA] text-sm">
                        <div className="px-4 py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                          <dt className="text-xs text-[#69756F]">Category &amp; District</dt>
                          <dd className="sm:col-span-2 font-medium text-[#252E2A]">
                            {category} · {district} ({incidentDate})
                          </dd>
                        </div>
                        <div className="px-4 py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                          <dt className="text-xs text-[#69756F]">Subject &amp; Loss</dt>
                          <dd className="sm:col-span-2">
                            <p className="font-medium text-[#252E2A]">{title}</p>
                            <p className="font-data text-xs text-[#174539] font-semibold mt-0.5">
                              {formatInr(Number(amountInr) || 0)}
                            </p>
                          </dd>
                        </div>
                        <div className="px-4 py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                          <dt className="text-xs text-[#69756F]">Original Statement</dt>
                          <dd className="sm:col-span-2 text-xs text-[#55625B] leading-relaxed">
                            {description}
                          </dd>
                        </div>
                        <div className="px-4 py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                          <dt className="text-xs text-[#69756F]">Reported Identifiers</dt>
                          <dd className="sm:col-span-2 font-data text-xs text-[#252E2A] space-y-1">
                            {upiId && <p>UPI: {upiId}</p>}
                            {utrNumber && <p>UTR: {utrNumber}</p>}
                            {bankAccount && <p>Account: {bankAccount}</p>}
                            {walletAddress && <p>Wallet: {walletAddress}</p>}
                            {txHash && <p>TxHash: {txHash}</p>}
                            {suspiciousUrl && <p>URL: {suspiciousUrl}</p>}
                            {suspiciousPhone && <p>Phone: {suspiciousPhone}</p>}
                            {socialHandle && <p>Social: {socialHandle}</p>}
                            {suspiciousEmail && <p>Email: {suspiciousEmail}</p>}
                            {!upiId &&
                              !utrNumber &&
                              !bankAccount &&
                              !walletAddress &&
                              !suspiciousUrl &&
                              !suspiciousPhone && <p className="text-[#69756F]">None entered</p>}
                          </dd>
                        </div>
                        <div className="px-4 py-3 grid grid-cols-1 sm:grid-cols-3 gap-1">
                          <dt className="text-xs text-[#69756F]">Attachments</dt>
                          <dd className="sm:col-span-2 text-xs text-[#252E2A]">
                            {uploadedFiles.length > 0
                              ? uploadedFiles.map((f) => f.name).join(', ')
                              : 'No files attached'}
                          </dd>
                        </div>
                      </dl>
                    </motion.div>
                  )}
                </AnimatePresence>

                {errorMsg && (
                  <p className="mt-4 text-xs text-[#B42318] font-medium" role="alert">
                    {errorMsg}
                  </p>
                )}

                {/* Navigation Footer */}
                <div className="mt-7 pt-5 border-t border-[#EDF1EE] flex items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg('');
                      setStep((s) => Math.max(0, s - 1));
                    }}
                    disabled={step === 0}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#69756F] hover:text-[#252E2A] disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    {t.prevBtn}
                  </button>

                  {step < 3 ? (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.98 }}
                      onClick={handleNext}
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#174539] text-white text-sm font-medium hover:bg-[#11352C] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {t.nextBtn}
                      <ArrowRight className="w-4 h-4" />
                    </motion.button>
                  ) : (
                    <SignatureButton
                      variant="primary"
                      size="md"
                      loading={submitting}
                      onClick={handleSubmit}
                    >
                      {submitting ? 'Submitting to Atlas…' : t.submitBtn}
                    </SignatureButton>
                  )}
                </div>
              </motion.div>
            )
          ) : (
            /* Track Complaint Status View */
            <motion.div
              key="track"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <div className="bg-white border border-[#DCE2DE] rounded-2xl p-5 sm:p-7">
                <h2 className="text-base font-semibold text-[#252E2A] mb-3">{t.trackHeading}</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    executeLiveTrack(trackQuery);
                  }}
                  className="flex flex-col sm:flex-row gap-3"
                >
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#69756F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={trackQuery}
                      onChange={(e) => setTrackQuery(e.target.value)}
                      placeholder={t.trackPlaceholder}
                      className="w-full pl-10 pr-4 py-2.5 text-sm font-data bg-[#F4F6F4] border border-[#DCE2DE] rounded-lg focus:border-[#174539] focus:bg-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={trackLoading}
                    className="px-5 py-2.5 rounded-lg bg-[#174539] text-white text-sm font-medium hover:bg-[#11352C] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {trackLoading ? 'Checking…' : t.trackBtn}
                  </button>
                </form>

                {/* Quick clickable citizen / sample references */}
                <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#69756F]">
                  <span>{t.sampleRefs}:</span>
                  {(citizenMyComplaints.length > 0
                    ? citizenMyComplaints.slice(0, 4).map((c) => ({
                        id: c.complaintId,
                        ref: c.acknowledgementNo || c.complaintId,
                      }))
                    : complaints.length > 0
                      ? complaints.slice(0, 4).map((c) => ({ id: c.id, ref: c.referenceId }))
                      : [
                          { id: 'CMP-2026-DEMO-001', ref: 'CMP-2026-DEMO-001' },
                          { id: 'VIGIL-TN-2026-100001', ref: 'VIGIL-TN-2026-100001' },
                        ]
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTrackQuery(item.ref);
                        executeLiveTrack(item.ref);
                      }}
                      className={`font-data underline-offset-4 hover:underline cursor-pointer ${
                        activeTrackRef === item.ref
                          ? 'text-[#174539] font-semibold'
                          : 'text-[#55625B]'
                      }`}
                    >
                      {item.ref}
                    </button>
                  ))}
                </div>
                {trackError && <p className="mt-2 text-xs text-[#B42318]">{trackError}</p>}
              </div>

              {trackedComplaint ? (
                <div className="bg-white border border-[#DCE2DE] rounded-2xl p-5 sm:p-7">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#EDF1EE]">
                    <div>
                      <p className="font-data text-xs text-[#174539] font-semibold">
                        {trackedComplaint.referenceId}
                      </p>
                      <h3 className="font-editorial text-2xl font-bold text-[#252E2A] mt-1">
                        {trackedComplaint.title}
                      </h3>
                      <p className="text-xs text-[#69756F] mt-1">
                        {trackedComplaint.category} · {trackedComplaint.district} ·{' '}
                        <span className="font-data text-[#252E2A]">
                          {formatInr(trackedComplaint.amountInr)}
                        </span>
                      </p>
                    </div>
                    <div className="text-xs sm:text-right">
                      <p className="text-[#69756F]">Current Stage</p>
                      <p className="font-semibold text-[#174539] mt-0.5">
                        {trackedComplaint.status}
                      </p>
                    </div>
                  </div>

                  {/* Milestone Progress */}
                  <ol className="mt-6 space-y-5">
                    {trackedComplaint.timelineUpdates.map(
                      (
                        u: { date: string; label: string; detail: string; completed: boolean },
                        idx: number
                      ) => (
                      <li key={idx} className="flex items-start gap-4">
                        <div className="flex flex-col items-center">
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                              u.completed
                                ? 'bg-[#174539] border-[#174539] text-white'
                                : 'bg-[#F4F6F4] border-[#C5D8CC] text-[#69756F]'
                            }`}
                          >
                            {u.completed ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#326A54]" />
                            )}
                          </span>
                          {idx < trackedComplaint.timelineUpdates.length - 1 && (
                            <span className="w-px h-7 bg-[#DCE2DE] mt-1" />
                          )}
                        </div>
                        <div className="pb-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-[#252E2A]">{u.label}</span>
                            <span aria-hidden="true" className="text-[#C5D8CC]">
                              ·
                            </span>
                            <span className="font-data text-[#69756F]">{u.date}</span>
                          </div>
                          <p className="text-xs text-[#69756F] mt-1 leading-relaxed">{u.detail}</p>
                        </div>
                      </li>
                    ))}
                  </ol>

                  <div className="mt-6 pt-5 border-t border-[#EDF1EE] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-[#69756F]">
                      <FileText className="w-4 h-4 text-[#326A54]" />
                      <span>{trackedComplaint.documents.length} supporting document(s) logged</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openComplaintInWorkspace(trackedComplaint.id)}
                      className="text-xs font-semibold text-[#174539] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      Inspect in Police Demo Portal
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-[#DCE2DE] rounded-2xl p-8 text-center">
                  <Globe className="w-6 h-6 text-[#326A54] mx-auto mb-2" />
                  <p className="text-sm text-[#69756F]">{t.notFound}</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </motion.div>
  );
};
