export type PatientReport = {
  id: string;
  title: string;
  kind: 'pdf' | 'doc' | 'image';
  sizeLabel: string;
  uploaded: string;
  indexed: boolean;
  /** Set while a new upload is in flight. */
  status?: 'uploading' | 'processing' | 'failed' | 'unreadable';
  progress?: number;
};

export type PatientVisit = {
  id: string;
  date: string;
  relative: string;
  notes: string;
  plan?: string;
  attachments?: string[];
};

export type PatientChat = {
  id: string;
  title: string;
  preview: string;
  time: string;
};

export type Patient = {
  id: string;
  initials: string;
  avatarTone: 'navy' | 'teal' | 'warm';
  name: string;
  age: number;
  sex: 'M' | 'F';
  mrn: string;
  addedLabel: string;
  primaryConditions: string[];
  secondaryConditions: string[];
  importantNotes: string;
  reports: PatientReport[];
  visits: PatientVisit[];
  chats: PatientChat[];
  lastSeenLabel: string;
  oneLineSummary: string; // used in context chip + search
};

export const PATIENTS: Patient[] = [
  {
    id: 'ravi-kumar',
    initials: 'RK',
    avatarTone: 'navy',
    name: 'Ravi Kumar',
    age: 58,
    sex: 'M',
    mrn: '10442',
    addedLabel: 'Added Feb 2026',
    primaryConditions: [
      'Type 2 Diabetes (since 2014)',
      'Hypertension',
      'CKD Stage 3a (eGFR 52)',
    ],
    secondaryConditions: ['Hyperlipidaemia', 'Former smoker (quit 2019)'],
    importantNotes:
      'Metformin intolerance (GI upset at >1g/day). Family history of early CAD, father MI age 62. Lives alone, compliance concerns noted in 2025 follow-ups. Routine BP self-monitoring at home.',
    reports: [
      { id: 'r1', title: 'Echocardiogram, Apollo Hospital', kind: 'pdf', sizeLabel: 'PDF · 2.3 MB', uploaded: 'Apr 20, 2026', indexed: true },
      { id: 'r2', title: 'HbA1c + Lipid Panel, Dr Lal PathLabs', kind: 'pdf', sizeLabel: 'PDF · 860 KB', uploaded: 'Apr 15, 2026', indexed: true },
      { id: 'r3', title: 'ECG strip, home BP monitor sync', kind: 'image', sizeLabel: 'Image · 1.1 MB', uploaded: 'Apr 12, 2026', indexed: true },
      { id: 'r4', title: 'Kidney function panel, eGFR + urine ACR', kind: 'pdf', sizeLabel: 'PDF · 540 KB', uploaded: 'Mar 28, 2026', indexed: true },
      { id: 'r5', title: 'Cardiology consultation summary, Dr Iyer', kind: 'doc', sizeLabel: 'DOCX · 320 KB', uploaded: 'Mar 10, 2026', indexed: true },
    ],
    visits: [
      {
        id: 'v1',
        date: 'Apr 20, 2026',
        relative: '2 days ago',
        notes:
          'BP 148/92 in clinic, home average last 2 weeks 144/88. eGFR now 52 (was 58 in Dec). HbA1c 7.8%, up from 7.3%. Patient reports good medication adherence but admits to irregular diet over festive season. No oedema, no dyspnoea on exertion. ECG NSR.',
        plan: 'Add empagliflozin 10mg OD. Up-titrate telmisartan to 80mg. Recheck renal panel in 2 weeks. Dietary counselling.',
        attachments: ['Echocardiogram, Apollo Hospital', 'HbA1c + Lipid Panel'],
      },
      {
        id: 'v2',
        date: 'Mar 28, 2026',
        relative: '25 days ago',
        notes:
          'Routine follow-up. BP 138/86, weight stable. No new symptoms. HbA1c pending at time of visit.',
        plan: 'Continue current regime. Repeat renal panel and HbA1c at next visit.',
        attachments: ['Kidney function panel'],
      },
      {
        id: 'v3',
        date: 'Mar 10, 2026',
        relative: '6 weeks ago',
        notes:
          'Cardiology referral follow-up with Dr Iyer. No evidence of ischaemia on stress echo. LVEF 58%. Advised medical management only.',
        plan: 'Continue ACE inhibitor. Repeat echo in 6 months.',
        attachments: ['Cardiology consultation summary'],
      },
      {
        id: 'v4',
        date: 'Feb 18, 2026',
        relative: '2 months ago',
        notes:
          'Complaint of occasional lightheadedness. BP 132/80 on telmisartan 40mg + amlodipine 5mg. Postural drop noted, 128/76 seated, 114/70 standing.',
        plan: 'Reduce amlodipine to 2.5mg. Review in 3 weeks. Counsel on slow rising.',
      },
    ],
    chats: [
      { id: 'c1', title: 'Review of recent HbA1c trend', preview: 'Last HbA1c jumped from 7.3% to 7.8%. Should we escalate or wait given the lifestyle context…', time: '2 hours ago' },
      { id: 'c2', title: 'Adjusting anti-hypertensives', preview: 'BP still above target after telmisartan up-titration. Options to layer in given CKD stage 3a…', time: 'Yesterday' },
      { id: 'c3', title: 'Starting empagliflozin, is he ready?', preview: 'Given eGFR 52 and recent BP trend, is now the right time to add an SGLT2 inhibitor…', time: '3 days ago' },
      { id: 'c4', title: 'Review echo report, April 2026', preview: 'Quick summary of the echo findings and implications for current management…', time: 'Apr 20' },
      { id: 'c5', title: 'Statin dose with eGFR 52', preview: 'LDL is 96 on atorvastatin 20 mg. Is a dose increase safe at this level of kidney function…', time: 'Apr 12' },
      { id: 'c6', title: 'Foot care advice and neuropathy screening', preview: 'What should the annual foot check cover, and how often should it be repeated…', time: 'Mar 30' },
      { id: 'c7', title: 'Metformin intolerance: options', preview: 'GI upset above 1 g a day. Would the modified-release form help, or should I switch…', time: 'Mar 14' },
      { id: 'c8', title: 'Home blood pressure readings', preview: 'Home readings average 142/88 over two weeks. How should I read these against clinic values…', time: 'Feb 27' },
    ],
    lastSeenLabel: 'Seen 2 days ago',
    oneLineSummary: '58M · T2DM, HTN, CKD Stage 3a',
  },
  {
    id: 'anjali-nair',
    initials: 'AN',
    avatarTone: 'teal',
    name: 'Anjali Nair',
    age: 34,
    sex: 'F',
    mrn: '10519',
    addedLabel: 'Added Mar 2026',
    primaryConditions: ['Antenatal care · G2P1', '28 weeks gestation'],
    secondaryConditions: [],
    importantNotes:
      'Low-risk pregnancy. Previous uneventful vaginal delivery in 2022. No gestational diabetes or hypertensive disorder. Iron supplementation started at 20 weeks.',
    reports: [
      { id: 'r1', title: 'Anomaly scan, 20 weeks', kind: 'pdf', sizeLabel: 'PDF · 1.8 MB', uploaded: 'Feb 24, 2026', indexed: true },
      { id: 'r2', title: 'GTT results, 26 weeks', kind: 'pdf', sizeLabel: 'PDF · 420 KB', uploaded: 'Apr 6, 2026', indexed: true },
      { id: 'r3', title: 'CBC + haemoglobin', kind: 'pdf', sizeLabel: 'PDF · 380 KB', uploaded: 'Apr 6, 2026', indexed: true },
    ],
    visits: [
      {
        id: 'v1',
        date: 'Apr 21, 2026',
        relative: 'Yesterday',
        notes:
          '28-week antenatal visit. Fundal height appropriate for gestational age. Foetal heart rate 140 bpm, regular. Hb 10.8, mild anaemia. BP 112/72.',
        plan: 'Continue iron + folic acid. Recheck Hb at 32 weeks. Review at 32 weeks or earlier if concerns.',
      },
    ],
    chats: [
      { id: 'c1', title: 'Iron supplementation dose in 28w pregnancy', preview: 'Patient has Hb 10.8. Current regime is 60mg elemental iron. Options to optimise…', time: 'Yesterday' },
      { id: 'c2', title: 'GTT interpretation, normal or borderline?', preview: 'Fasting 89, 1hr 145, 2hr 130. Does this meet criteria for GDM under current guidelines…', time: '2 weeks ago' },
    ],
    lastSeenLabel: 'Seen yesterday',
    oneLineSummary: '34F · Antenatal care · G2P1',
  },
  {
    id: 'prakash-menon',
    initials: 'PM',
    avatarTone: 'warm',
    name: 'Prakash Menon',
    age: 71,
    sex: 'M',
    mrn: '10378',
    addedLabel: 'Added Nov 2025',
    primaryConditions: ['Post-MI (6 months)', 'AFib', 'On warfarin'],
    secondaryConditions: ['HFrEF (LVEF 38%)', 'Hypertension', 'Dyslipidaemia'],
    importantNotes:
      'STEMI Oct 2025, anterior wall, primary PCI to LAD. AFib diagnosed during admission, warfarin initiated. INR target 2.0–3.0. Lives with spouse, excellent adherence.',
    reports: [
      { id: 'r1', title: 'Echocardiogram, 6 month post-MI', kind: 'pdf', sizeLabel: 'PDF · 1.9 MB', uploaded: 'Apr 5, 2026', indexed: true },
      { id: 'r2', title: 'INR trend, last 12 weeks', kind: 'pdf', sizeLabel: 'PDF · 220 KB', uploaded: 'Apr 18, 2026', indexed: true },
      { id: 'r3', title: 'Lipid panel, 6 month', kind: 'pdf', sizeLabel: 'PDF · 180 KB', uploaded: 'Apr 5, 2026', indexed: true },
    ],
    visits: [
      {
        id: 'v1',
        date: 'Apr 18, 2026',
        relative: '4 days ago',
        notes:
          '6-month post-MI review. NYHA II, walking comfortably up one flight. BP 124/76. INR 2.4, in range. LDL 62 on atorvastatin 40mg.',
        plan: 'Continue dual antiplatelet + warfarin (triple therapy reviewed, aspirin discontinued at 3 months as planned). Cardiac rehab completed. Next review 3 months.',
        attachments: ['Echocardiogram, 6 month post-MI'],
      },
    ],
    chats: [
      { id: 'c1', title: 'Warfarin interaction with new antibiotic', preview: 'Prescribing ciprofloxacin for UTI. What should we watch on his INR monitoring…', time: '4 days ago' },
    ],
    lastSeenLabel: 'Seen 4 days ago',
    oneLineSummary: '71M · Post-MI · AFib · on warfarin',
  },
];

export function getPatient(id: string): Patient | undefined {
  return PATIENTS.find((p) => p.id === id);
}
