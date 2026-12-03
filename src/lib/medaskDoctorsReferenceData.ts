import type {
  DoctorPlanCard,
  DoctorWelcomeFeature,
  DoctorsCitation,
  DoctorsConversationDetail,
  DoctorsConversationSummary,
  DoctorsStarterPrompt,
  DoctorsSearchResult,
} from '@/types/medaskDoctors'

export const DOCTOR_SPECIALTIES: string[] = [
  'Cardiology',
  'Diabetology / Endocrinology',
  'Dermatology',
  'Emergency Medicine',
  'Gastroenterology',
  'General Medicine',
  'Haematology',
  'Infectious Disease',
  'Nephrology',
  'Neurology',
  'Obstetrics & Gynaecology',
  'Orthopaedics',
  'Paediatrics',
  'Pharmacology',
  'Psychiatry',
  'Pulmonology',
]

export const DOCTOR_COUNTRIES: Array<{ code: string; name: string }> = [
  { code: 'IN', name: 'India' },
  { code: 'AE', name: 'United Arab Emirates' },
  { code: 'US', name: 'United States' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'SG', name: 'Singapore' },
  { code: 'AU', name: 'Australia' },
  { code: 'CA', name: 'Canada' },
  { code: 'NZ', name: 'New Zealand' },
  { code: 'ZA', name: 'South Africa' },
  { code: 'MY', name: 'Malaysia' },
  { code: 'PH', name: 'Philippines' },
  { code: 'LK', name: 'Sri Lanka' },
  { code: 'BD', name: 'Bangladesh' },
  { code: 'NP', name: 'Nepal' },
  { code: 'OTHER', name: 'Other' },
]

export const DOCTOR_PRACTICE_SETTINGS: string[] = [
  'Private clinic',
  'Private hospital',
  'Government hospital',
  'Teaching hospital / medical college',
  'Corporate hospital chain',
  'Nursing home',
  'Telemedicine / online practice',
  'Multi-speciality polyclinic',
  'Research institute',
  'Other',
]

export const DOCTOR_YEARS_IN_PRACTICE: string[] = ['<2', '2-5', '5-10', '10+']

export const DOCTOR_YEARS_LABELS: Record<string, string> = {
  '<2': 'Less than 2',
  '2-5': '2–5 years',
  '5-10': '5–10 years',
  '10+': '10+ years',
}

export const DOCTOR_WELCOME_FEATURES: DoctorWelcomeFeature[] = [
  {
    icon: 'info',
    title: 'Ask anything',
    description: 'Clinical questions, case discussions, drug interactions, or document analysis.',
  },
  {
    icon: 'document',
    title: 'Search across sources',
    description: 'Guidelines, curated literature, and PubMed — all retrieved in one answer.',
  },
  {
    icon: 'star',
    title: 'Export & share',
    description: 'Turn any conversation into a PPT deck, PDF, or Word doc for patients or peers.',
  },
]

export const DOCTOR_PLAN_CARDS: DoctorPlanCard[] = [
  {
    id: 'monthly',
    title: 'Monthly',
    price_label: '$25 / month',
    description: 'Flexible month-to-month access with 10 questions a day after the free trial.',
    badge: null,
    is_recommended: false,
  },
  {
    id: 'annual',
    title: 'Annual',
    price_label: '$250 / year',
    description: 'Best value for clinicians who expect to use MedAsk every week.',
    badge: 'Recommended',
    is_recommended: true,
  },
]

function flattenCitations(
  tier: 1 | 2 | 3,
  citations: Array<Omit<DoctorsCitation, 'tier'>>,
): DoctorsCitation[] {
  return citations.map((citation: Omit<DoctorsCitation, 'tier'>): DoctorsCitation => ({
    tier,
    badge: citation.badge,
    year: citation.year,
    title: citation.title,
    meta: citation.meta,
  }))
}

export const MEDASK_DOCTORS_SEED_CONVERSATIONS: DoctorsConversationDetail[] = [
  {
    id: 'conv-antihypertensives-diabetes-ckd',
    title: 'Antihypertensives in diabetes & CKD',
    question: 'What are the first-line antihypertensives in a 65-year-old with diabetes and CKD?',
    answer_text:
      'ACE inhibitors or ARBs are preferred first-line agents. Add an SGLT2 inhibitor early, target BP <130/80, and monitor renal function and potassium closely.',
    answer_html: `
<div class="medask-answer-section">
  <div class="medask-answer-section-head">Primary recommendation</div>
  <p><strong>ACE inhibitors</strong> (enalapril, ramipril) or <strong>Angiotensin Receptor Blockers</strong> (losartan, telmisartan) are the preferred first-line agents. They reduce proteinuria, slow CKD progression, and lower cardiovascular events independently of blood pressure lowering.</p>
  <p>Target blood pressure: <span class="medask-pill-inline">&lt;130/80 mmHg</span> if tolerated, per ADA 2024 and KDIGO 2024. Most patients with CKD will ultimately require 2–3 agents to reach target.</p>
</div>
<div class="medask-answer-section">
  <div class="medask-answer-section-head">Key points</div>
  <ul>
    <li><strong>Do not combine ACE-I and ARB</strong> — dual RAAS blockade increases hyperkalaemia and AKI risk without added benefit.</li>
    <li><strong>SGLT2 inhibitors</strong> (empagliflozin, dapagliflozin) should be added early — EMPA-KIDNEY and DAPA-CKD show reduction in CKD progression and CV mortality in this population.</li>
    <li><strong>Thiazide diuretics</strong> (chlorthalidone preferred over HCTZ) if BP remains uncontrolled; loop diuretics if eGFR &lt;30.</li>
    <li><strong>Dihydropyridine CCBs</strong> (amlodipine) are a strong third-line option — no renal dose adjustment.</li>
  </ul>
</div>
<div class="medask-answer-section">
  <div class="medask-answer-section-head">Monitoring</div>
  <ul>
    <li>Check baseline creatinine, eGFR, potassium before starting. Recheck at 1–2 weeks.</li>
    <li>A creatinine rise up to 30% is expected and acceptable with RAAS blockade.</li>
    <li>Monitor potassium especially if eGFR &lt;45 or on concurrent spironolactone/NSAIDs.</li>
    <li>Avoid RAAS blockade in pregnancy; hold during acute illness or before contrast.</li>
  </ul>
</div>`.trim(),
    takeaway:
      'Start with an ACE inhibitor or ARB. Add an SGLT2 inhibitor early for combined cardiorenal benefit. Target BP <130/80.',
    citations: [
      ...flattenCitations(1, [
        {
          badge: 'Guideline',
          year: '2024',
          title: 'KDIGO Clinical Practice Guideline for CKD Evaluation & Management',
          meta: 'Kidney Disease: Improving Global Outcomes · §3.2',
        },
        {
          badge: 'Guideline',
          year: '2024',
          title: 'ADA Standards of Care in Diabetes — Cardiovascular Risk Management',
          meta: 'American Diabetes Association · §10.6',
        },
      ]),
      ...flattenCitations(2, [
        {
          badge: 'Journal',
          year: '2023',
          title: 'Empagliflozin in Patients with CKD (EMPA-KIDNEY)',
          meta: 'NEJM · Herrington WG et al. · N=6,609',
        },
      ]),
      ...flattenCitations(3, [
        {
          badge: 'PubMed',
          year: '2024',
          title: 'Hyperkalaemia risk with RAAS inhibitors in DKD',
          meta: 'PMID: 38412344 · Nephrol Dial Transplant',
        },
      ]),
    ],
    usage_percentage: 12,
    last_message_preview: 'ACE inhibitors or ARBs are preferred first-line agents.',
    createdAt: '2026-06-20T10:00:00.000Z',
    updated_at: '2026-06-20T10:00:00.000Z',
    is_patient_scoped: false,
    patient_id: null,
    starter_prompt_id: 'prompt-1',
    has_summarise: true,
  },
  {
    id: 'conv-esc-af-guidelines',
    title: 'ESC atrial fibrillation guidelines (2024)',
    question: 'Summarise the latest ESC guidelines for atrial fibrillation management',
    answer_text:
      'The 2024 ESC AF guidelines move to the CARE framework, use CHA₂DS₂-VA for stroke prevention, and prefer early rhythm control with catheter ablation as a first-line option for paroxysmal AF.',
    answer_html: `
<p>The 2024 ESC AF guidelines mark a shift from the earlier ABC pathway to a patient-centric <strong>CARE framework</strong> — Comorbidity control, Avoid stroke, Reduce symptoms, Evaluate. The framing is intentionally iterative: CARE is continuous reassessment, not a one-time decision.</p>
<p>On <strong>stroke prevention</strong>, the guidelines move to <span class="medask-pill-inline">CHA₂DS₂-VA</span> (sex is no longer a separate modifier). A score of 2 or more triggers anticoagulation; 1 is a consider. DOACs are first-line, with warfarin reserved for mechanical valves or moderate-to-severe mitral stenosis.</p>
<p>The biggest practical shift is on <strong>rhythm vs. rate control</strong>:</p>
<ul>
  <li><strong>Early rhythm control</strong> within 12 months of diagnosis is now preferred for symptomatic AF.</li>
  <li><strong>Catheter ablation</strong> is now a Class I first-line option for paroxysmal AF.</li>
  <li>Rate control is reserved for permanent AF or where rhythm control fails.</li>
</ul>`.trim(),
    takeaway:
      '2024 ESC AF guidelines adopt the CARE framework. DOACs are default for stroke prevention, and early rhythm control is preferred over long-term rate control.',
    citations: [
      ...flattenCitations(1, [
        {
          badge: 'Guideline',
          year: '2024',
          title: '2024 ESC Guidelines for the Management of Atrial Fibrillation',
          meta: 'European Society of Cardiology',
        },
      ]),
      ...flattenCitations(2, [
        {
          badge: 'Journal',
          year: '2020',
          title: 'Early Rhythm-Control Therapy in AF (EAST-AFNET 4)',
          meta: 'NEJM · Kirchhof P et al. · N=2,789',
        },
      ]),
    ],
    usage_percentage: 18,
    last_message_preview: 'The 2024 ESC AF guidelines move to the CARE framework.',
    createdAt: '2026-06-20T09:00:00.000Z',
    updated_at: '2026-06-20T09:00:00.000Z',
    is_patient_scoped: false,
    patient_id: null,
    starter_prompt_id: 'prompt-2',
    has_summarise: true,
  },
  {
    id: 'conv-empagliflozin-diuretics',
    title: 'Empagliflozin + diuretics — interactions',
    question: 'Drug interactions to watch for when adding empagliflozin to diuretics',
    answer_text:
      'The main risk is additive volume depletion and hypotension. Reduce the existing diuretic dose by 25–50% when appropriate and counsel on sick-day rules.',
    answer_html: `
<p>The main thing to watch for is <strong>additive volume depletion and hypotension</strong>, especially in the first 2–4 weeks. Empagliflozin drives osmotic diuresis and the effect is cumulative when stacked on a loop or thiazide diuretic.</p>
<p>Standard practice is to <strong>reduce the existing diuretic dose by 25–50%</strong> when starting empagliflozin, particularly in elderly patients or anyone already on an ACE-I/ARB.</p>
<p>Counsel the patient on volume-depletion symptoms and apply sick-day rules: hold both empagliflozin and the diuretic during acute illness with reduced intake.</p>`.trim(),
    takeaway:
      'Main risk is additive volume depletion. Cut the diuretic dose 25–50% when starting empagliflozin, check electrolytes at 2–4 weeks, and give the patient sick-day rules.',
    citations: [
      ...flattenCitations(1, [
        {
          badge: 'Guideline',
          year: '2024',
          title: 'ADA Standards of Care — Pharmacologic Approaches to Glycaemic Treatment',
          meta: '§9.8 SGLT2 inhibitors',
        },
      ]),
      ...flattenCitations(3, [
        {
          badge: 'PubMed',
          year: '2023',
          title: 'Diuretic dose reduction at SGLT2i initiation — clinical outcomes',
          meta: 'PMID: 37890211 · Diabetes Care · N=3,412',
        },
      ]),
    ],
    usage_percentage: 23,
    last_message_preview: 'The main risk is additive volume depletion and hypotension.',
    createdAt: '2026-06-19T16:30:00.000Z',
    updated_at: '2026-06-19T16:30:00.000Z',
    is_patient_scoped: false,
    patient_id: null,
    starter_prompt_id: 'prompt-3',
    has_summarise: true,
  },
  {
    id: 'conv-escalating-metformin',
    title: 'Escalating beyond metformin in T2DM',
    question: 'When should I escalate from metformin monotherapy in T2DM?',
    answer_text:
      'Escalate at 3 months if HbA1c remains above target despite adherence and lifestyle optimisation. Choose the add-on by comorbidity, not HbA1c alone.',
    answer_html: `
<div class="medask-answer-section">
  <div class="medask-answer-section-head">When to escalate</div>
  <p>Re-assess HbA1c at 3 months after starting metformin. If above target despite adherence and lifestyle optimisation, add a second agent.</p>
</div>
<div class="medask-answer-section">
  <div class="medask-answer-section-head">Choose the add-on by comorbidity</div>
  <ul>
    <li><strong>HF or CKD</strong> → SGLT2 inhibitor</li>
    <li><strong>Established ASCVD</strong> → GLP-1 RA or SGLT2i</li>
    <li><strong>Obesity</strong> → GLP-1 RA preferred for weight-loss benefit</li>
  </ul>
</div>`.trim(),
    takeaway:
      'Escalate at 3 months if HbA1c is above target. Pick the add-on by comorbidity — SGLT2i for HF/CKD, GLP-1 RA for ASCVD or obesity.',
    citations: [
      ...flattenCitations(1, [
        {
          badge: 'Guideline',
          year: '2024',
          title: 'ADA/EASD Consensus Report — Management of Hyperglycaemia in T2DM',
          meta: 'ADA & EASD',
        },
      ]),
    ],
    usage_percentage: 29,
    last_message_preview: 'Escalate at 3 months if HbA1c remains above target.',
    createdAt: '2026-06-18T08:45:00.000Z',
    updated_at: '2026-06-18T08:45:00.000Z',
    is_patient_scoped: false,
    patient_id: null,
    starter_prompt_id: 'prompt-4',
    has_summarise: true,
  },
]

export const MEDASK_DOCTORS_STARTER_PROMPTS: DoctorsStarterPrompt[] = [
  {
    id: 'prompt-1',
    icon: 'info',
    title: 'Antihypertensives in diabetes & CKD',
    prompt: 'What are the first-line antihypertensives in a 65-year-old with diabetes and CKD?',
  },
  {
    id: 'prompt-2',
    icon: 'document',
    title: 'ESC atrial fibrillation guidelines (2024)',
    prompt: 'Summarise the latest ESC guidelines for atrial fibrillation management',
  },
  {
    id: 'prompt-3',
    icon: 'bookmark',
    title: 'Empagliflozin + diuretics — interactions',
    prompt: 'Drug interactions to watch for when adding empagliflozin to diuretics',
  },
  {
    id: 'prompt-4',
    icon: 'check',
    title: 'Escalating beyond metformin in T2DM',
    prompt: 'When should I escalate from metformin monotherapy in T2DM?',
  },
]

export const MEDASK_DOCTORS_SEED_PATIENT_RESULTS: DoctorsSearchResult[] = [
  {
    type: 'patient',
    id: 'ravi-kumar',
    title: 'Ravi Kumar',
    meta: '58M · T2DM, HTN, CKD Stage 3a',
    initials: 'RK',
    avatar_tone: 'navy',
  },
  {
    type: 'patient',
    id: 'anjali-nair',
    title: 'Anjali Nair',
    meta: '34F · Antenatal care · G2P1',
    initials: 'AN',
    avatar_tone: 'teal',
  },
]

export function buildConversationSummaries(
  conversations: DoctorsConversationDetail[],
): DoctorsConversationSummary[] {
  return conversations.map(
    (conversation: DoctorsConversationDetail): DoctorsConversationSummary => ({
      id: conversation.id,
      title: conversation.title,
      last_message_preview: conversation.last_message_preview,
      createdAt: conversation.createdAt ?? null,
      updated_at: conversation.updated_at,
      is_patient_scoped: conversation.is_patient_scoped,
      patient_id: conversation.patient_id,
    }),
  )
}
