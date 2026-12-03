import type { LegalBlock, LegalDocument } from '@/types/legal'

// Public paths for the static legal pages (served under the /mda/ base).
export const TERMS_AND_CONDITIONS_PATH: string = '/terms-and-conditions'
export const PRIVACY_POLICY_PATH: string = '/privacy-policy'
export const CLINICAL_DISCLAIMER_PATH: string = '/disclaimer'

const LAST_UPDATED: string = 'October 30, 2026'

const PRIVACY_EMAIL: string = '[privacy@centropiq.com]'

function paragraphs(...texts: string[]): LegalBlock[] {
  return texts.map((text: string): LegalBlock => ({ type: 'paragraph', text }))
}

// Numbered clause ("1.1 Who can hold an account"): a subheading followed by plain paragraphs.
function clause(heading: string, ...texts: string[]): LegalBlock[] {
  return [{ type: 'subheading', text: heading }, ...paragraphs(...texts)]
}

// Source: "MedSyn Terms of Use — Draft for review, Version 1.0" (Centropiq Ltd).
// Bracketed values are placeholders still to be confirmed in that draft.
export const TERMS_AND_CONDITIONS: LegalDocument = {
  title: 'MedSyn Terms of Use',
  meta: `Version 1.0 · Last updated: ${LAST_UPDATED}`,
  intro: [
    'MedSyn is a clinical evidence platform. The website, web application and related services known as MedSyn are developed and operated by Centropiq Ltd, a company registered in England and Wales under company number 16842918, with its registered office at 67 Barleycorn Way, London E14 8DE (Centropiq, we, us, our).',
    'By creating an account or using MedSyn, you agree to these Terms of Use (Terms), our Usage Policy and our Privacy Policy. If you do not agree, do not use MedSyn. You confirm that you have the authority to enter into these Terms.',
  ],
  sections: [
    {
      heading: 'Accounts and registration',
      blocks: [
        ...clause(
          '1.1 Who can hold an account',
          'MedSyn is for registered medical practitioners and other licensed healthcare professionals we approve (Practitioners). To hold an account you must be 18 or over, hold a current registration with the medical council or regulator in the place you practise, and use MedSyn only in your professional capacity.',
        ),
        ...clause(
          '1.2 Registration',
          'When you register we ask for your name, professional email, medical registration number and council, specialty, institution and country. We use this information to run MedSyn, to confirm you are a Practitioner, and as described in our Privacy Policy. We may ask for proof of registration at any time and may suspend your account until we receive it.',
        ),
        ...clause(
          '1.3 How you get access',
          'Access to MedSyn is provided through your hospital, organisation or an authorised distributor (your Organisation). Where your Organisation provides your account, our agreement with it also applies to your use, and it may receive information about your account status and usage as set out in our Privacy Policy.',
        ),
        ...clause(
          '1.4 Keeping your account secure',
          'Your account is personal to you. Do not share your login or let anyone else use your account. Keep your credentials secure and tell us at once at [security@centropiq.com] if you suspect unauthorised access. You are responsible for activity under your account unless it results from our failure to protect it.',
        ),
        ...clause(
          '1.5 Changes to your registration',
          'Tell us promptly if your professional registration is suspended, restricted or lapses. We may close your account when it does.',
        ),
      ],
    },
    {
      heading: 'The service',
      blocks: [
        ...clause(
          '2.1 What MedSyn does',
          'MedSyn retrieves and summarises published medical literature, clinical guidelines and other reference material, and cites its sources, to support your clinical reasoning.',
        ),
        ...clause(
          '2.2 What MedSyn does not do',
          'MedSyn does not diagnose, treat, prescribe, or recommend treatment for an individual patient. It is not a medical device, and it is not intended to be one. It does not replace your professional judgement, your examination of the patient, or the guidelines and protocols that apply where you practise. Section 9 and the Usage Policy say more.',
        ),
        ...clause(
          '2.3 Changes to MedSyn',
          'We may change, add or remove features, including for safety, security or legal reasons. We will give reasonable notice of material changes where we can. New features may carry additional terms, which we will tell you about before you use them.',
        ),
        ...clause(
          '2.4 Term',
          'These Terms start when you first use MedSyn and continue until your account is closed by you or by us under section 11.',
        ),
      ],
    },
    {
      heading: 'Fees',
      blocks: paragraphs(
        'MedSyn is currently provided to Practitioners at no charge, through their Organisation. We may introduce paid plans or features in future. If we do, we will publish the fees and ask you or your Organisation to agree to them before they apply. Nothing in these Terms obliges you to pay for MedSyn unless you have agreed to a paid plan.',
      ),
    },
    {
      heading: 'Privacy and personal data',
      blocks: [
        ...clause(
          '4.1 Your personal data',
          'Our Privacy Policy explains what personal data we collect about you, why, where it is stored, who sees it and how to exercise your rights. By using MedSyn you acknowledge that we handle your personal data as described there.',
        ),
        ...clause(
          '4.2 Patient information',
          'MedSyn is not a medical records system and is not designed to hold information about patients. You must not enter, upload or photograph information that identifies a patient. This includes names, initials together with dates, hospital or record numbers, national identifiers, addresses, phone numbers, email addresses, full dates of birth, and images that show a face or identifying mark. Describe clinical scenarios in de-identified terms and remove identifiers from anything you upload.',
          'If identifiable patient information is entered in breach of this section, you are responsible for it under the laws and professional rules that apply to you. We may delete it without notice once we become aware of it. Any future feature designed to hold patient context will be offered under separate terms and, where required, a data processing agreement with your Organisation.',
        ),
        ...clause(
          '4.3 Improving MedSyn',
          "We may review your questions, MedSyn's answers and any feedback you give to monitor and improve the safety and quality of MedSyn. We do not allow our AI model providers to use your content to train their models.",
        ),
      ],
    },
    {
      heading: 'Using MedSyn',
      blocks: [
        ...clause(
          '5.1 Your obligations',
          'You must comply with the laws and professional obligations that apply to you, follow our Usage Policy, use MedSyn only for your professional practice, education or research, keep accurate records of your own clinical decisions as your regulator requires, and tell us promptly about any defect, safety concern or complaint relating to MedSyn.',
        ),
        ...clause('5.2 What you must not do', 'Except as these Terms permit, you must not:'),
        {
          type: 'list',
          items: [
            { text: 'copy, distribute, sub-license, sell or transfer any part of MedSyn or its content;' },
            { text: 'scrape, bulk-download or systematically extract content, sources or answers, by hand or by script;' },
            { text: 'reverse engineer, decompile or try to discover the source code, models or prompts behind MedSyn, except where the law allows;' },
            { text: 'bypass or interfere with rate limits, usage caps, safety filters or other technical controls;' },
            { text: 'use MedSyn or its answers to build, train or improve a competing product or AI model;' },
            { text: 'enter false, misleading or malicious content, or content you have no right to share;' },
            { text: "use MedSyn in a way that damages Centropiq's reputation or breaks any law." },
          ],
        },
        ...clause(
          '5.3 Third-party services',
          "MedSyn relies on services provided by third parties, including cloud hosting and AI model providers. Their terms may place further restrictions on how MedSyn's answers can be used. We will tell you of any such restriction that affects you.",
        ),
        ...clause(
          '5.4 Usage limits',
          'We may apply reasonable limits on use, such as query caps or rate limits, where use goes beyond what is reasonable for a single Practitioner or is inconsistent with the Usage Policy.',
        ),
      ],
    },
    {
      heading: 'Links to other sites',
      blocks: paragraphs(
        'MedSyn cites and links to material published by third parties, such as journals and professional societies. We do not control, endorse or take responsibility for that material. Their own terms apply when you open it.',
      ),
    },
    {
      heading: 'Intellectual property',
      blocks: [
        ...clause(
          '7.1 What we own',
          'MedSyn, its software, design, curated collections, trade marks and all material we make available through it (MedSyn Content) belong to Centropiq or its licensors.',
        ),
        ...clause(
          '7.2 Your licence to use MedSyn',
          "We grant you a limited, personal, non-exclusive, non-transferable, revocable licence to use MedSyn and MedSyn Content for your professional practice, teaching and non-commercial research while these Terms last. Cited third-party material stays subject to its owner's rights, so do not reproduce it beyond what your own licence or fair dealing allows.",
        ),
        ...clause(
          '7.3 What you provide',
          'You keep any rights you hold in the questions, files and other material you enter (Inputs). You grant us a licence to host, process, transmit and store Inputs to provide, secure, support and improve MedSyn, in line with these Terms and our Privacy Policy.',
        ),
        ...clause(
          '7.4 Feedback',
          'If you send us feedback, suggestions or enhancement requests, you grant us a perpetual, royalty-free licence to use them to improve MedSyn without restriction or payment.',
        ),
      ],
    },
    {
      heading: 'Confidentiality',
      blocks: paragraphs(
        'Information about MedSyn that is not public, including unreleased features, pricing, security details and the way MedSyn works, is confidential. You must not disclose it except to colleagues who need to know, where the law requires, or where you obtained it independently. Tell us promptly if you become aware of a security breach affecting MedSyn or your account.',
      ),
    },
    {
      heading: 'Clinical responsibility and limitations',
      blocks: [
        ...clause(
          '9.1 AI-generated answers',
          "MedSyn's answers are generated by artificial intelligence. Even with safeguards, an answer may be wrong, incomplete, out of date, or misattributed to a source. Identical questions may produce different answers. Answers are not reviewed by a clinician before you see them.",
        ),
        ...clause(
          '9.2 Your responsibility',
          'You must check every answer against the cited sources before relying on it, and exercise your own professional judgement about whether it applies to the patient in front of you. Every decision to diagnose, prescribe, treat, refer or withhold treatment is yours alone. You agree not to present MedSyn to patients or colleagues as a source of medical advice or as a substitute for professional judgement.',
        ),
        ...clause('9.3 Not for emergencies', 'Do not rely on MedSyn to manage a medical emergency or any time-critical decision.'),
        ...clause('9.4 Technical requirements', 'You are responsible for making sure your device, browser and connection work with MedSyn.'),
      ],
    },
    {
      heading: 'Warranties and liability',
      blocks: [
        ...clause(
          '10.1 No warranty',
          'To the fullest extent the law allows, MedSyn and its answers are provided "as is" and "as available". We do not warrant that MedSyn will be uninterrupted or error-free, or that any answer is accurate, complete, current or suitable for a particular clinical purpose.',
        ),
        ...clause(
          '10.2 What we do not exclude',
          'Nothing in these Terms limits our liability for death or personal injury caused by our negligence, for fraud, or for anything else the law does not allow us to limit.',
        ),
        ...clause(
          '10.3 What we exclude',
          'Subject to 10.2, we are not liable for any loss arising from a clinical decision made or not made using MedSyn, or for any indirect or consequential loss, loss of profit, revenue, data or reputation.',
        ),
        ...clause(
          '10.4 Cap',
          'Subject to 10.2, our total liability to you in any twelve-month period is limited to the greater of the fees you paid us in that period and GBP [100].',
        ),
        ...clause(
          '10.5 Your indemnity',
          'You agree to compensate us for claims, losses and costs arising from your breach of these Terms or the Usage Policy, from your clinical decisions, or from your entry of patient information in breach of section 4.2.',
        ),
      ],
    },
    {
      heading: 'Suspension and termination',
      blocks: paragraphs(
        "You may stop using MedSyn and ask us to close your account at any time. We may suspend or close your account, with notice where reasonable, if you breach these Terms or the Usage Policy, if your professional registration lapses, if your Organisation's agreement with us ends, if your use creates risk to patients, other users or MedSyn, or if the law requires it. Sections 4.2, 7, 8, 9, 10 and 13 survive termination.",
      ),
    },
    {
      heading: 'Changes to these Terms',
      blocks: paragraphs(
        'We may update these Terms. For material changes we will notify you in MedSyn or by email at least 30 days before they take effect and ask you to accept the new version before you continue. Each version you accept is recorded against your account.',
      ),
    },
    {
      heading: 'Governing law',
      blocks: paragraphs(
        'These Terms are governed by the laws of England and Wales, and the courts of England and Wales have exclusive jurisdiction, except where the law of the country in which you live or practise gives you the right to bring proceedings there.',
      ),
    },
    {
      heading: 'General',
      blocks: paragraphs(
        'If any part of these Terms is unenforceable, the rest stays in force. Our not enforcing a right is not a waiver of it. You may not transfer your rights under these Terms. We may transfer ours to a successor operating MedSyn. These Terms, the Usage Policy and the Privacy Policy are the whole agreement between you and us about MedSyn.',
      ),
    },
    {
      heading: 'Contact',
      blocks: paragraphs('Centropiq Ltd, 67 Barleycorn Way, London E14 8DE, England. Email: [legal@centropiq.com].'),
    },
  ],
}

// Source: "MedSyn Privacy Policy — Draft for review, Version 1.0" (Centropiq Ltd).
// Bracketed values are placeholders still to be confirmed in that draft.
export const PRIVACY_POLICY: LegalDocument = {
  title: 'MedSyn Privacy Policy',
  meta: `Version 1.0 · Last updated: ${LAST_UPDATED}`,
  sections: [
    {
      heading: "We're here to help",
      blocks: paragraphs(
        `You can contact us at any time about how we handle your information: to ask a question, update your details, close your account, change your preferences, raise a concern, opt out of marketing, or anything else. Email ${PRIVACY_EMAIL}.`,
      ),
    },
    {
      heading: 'About us',
      blocks: [
        ...paragraphs(
          'MedSyn is a clinical evidence platform that lets registered medical practitioners search published medical literature and clinical guidelines and receive summarised, cited answers. It is provided to practitioners through their hospital, organisation or an authorised distributor.',
          "MedSyn is operated by Centropiq Ltd, a company registered in England and Wales under company number 16842918, with its registered office at 67 Barleycorn Way, London E14 8DE. We decide how and why your personal information is used, so we are the controller under the UK GDPR and the EU GDPR, and the data fiduciary under India's Digital Personal Data Protection Act 2023.",
          'In this policy:',
        ),
        {
          type: 'list',
          items: [
            { lead: 'we, us, our', text: 'means Centropiq Ltd;' },
            { lead: 'our services', text: 'means MedSyn and the related services we provide to you as a practitioner;' },
            { lead: 'you', text: 'means the reader of this policy;' },
            { lead: 'your information', text: 'means personal information about you;' },
            {
              lead: 'privacy laws',
              text: 'means all data protection and privacy laws that apply to us when we handle your information, including the UK GDPR, the Data Protection Act 2018, the EU GDPR and the DPDP Act 2023.',
            },
          ],
        },
        ...paragraphs(
          'Where a hospital or organisation provides your access to MedSyn, it may also be a controller of some of your information, and our agreement with it applies alongside this policy.',
        ),
      ],
    },
    {
      heading: 'What information do we collect?',
      blocks: [
        ...paragraphs(
          'We collect and hold the following categories of information. If you choose not to provide information we ask for, we may not be able to give you access to MedSyn.',
        ),
        {
          type: 'table',
          headers: ['Category', 'What it includes'],
          rows: [
            [
              'Account and professional information',
              'Your name, professional email, phone number, medical registration number and council, specialty, institution and country. Where your organisation provides your account, it may give us this information.',
            ],
            [
              'Questions and answers',
              "The questions you ask, files and images you upload, MedSyn's answers, your conversation history, summaries and exports you create, and any ratings or feedback you give on an answer. These are stored in a chat format against your account. They are not linked to any patient record.",
            ],
            [
              'Device and usage information',
              'Your IP address, device and browser type, log-in times, pages and features used, error logs and security events.',
            ],
            [
              'Records of acceptance',
              'The version and time at which you accepted the Terms of Use, the Usage Policy, this policy and the in-product acknowledgement.',
            ],
            ['Communications', 'Support requests, emails and survey responses you send us.'],
            [
              'Feedback and review',
              "We may review your questions, MedSyn's answers and any feedback you give, to improve MedSyn's safety and quality.",
            ],
          ],
        },
        { type: 'subheading', text: 'Patient information' },
        {
          type: 'note',
          paragraphs: [
            'MedSyn is not designed to process patient information. Our Usage Policy requires practitioners to describe clinical scenarios without identifiers and to remove identifiers from anything they upload.',
            'If patient-identifiable information is entered despite this, we treat it as health information, protect it to the same standard as everything else on MedSyn, handle it in line with the privacy laws that apply, and delete it once we become aware of it unless the law requires otherwise. Patient information is never used to train, develop or improve any AI model.',
          ],
        },
      ],
    },
    {
      heading: 'How do we collect your information?',
      blocks: [
        {
          type: 'table',
          headers: ['How', 'When'],
          rows: [
            ['Registration', 'When you or your organisation create your account.'],
            ['Use', 'When you ask questions, upload files, create summaries, or otherwise use MedSyn.'],
            ['Communication', 'When you contact us by email, through a support channel, or by responding to a survey.'],
            ['Automatically', 'When you use MedSyn, through logs and strictly necessary cookies.'],
            [
              'Third parties',
              'From your organisation or distributor, and where we check your professional registration against a public register.',
            ],
          ],
        },
      ],
    },
    {
      heading: 'How do we use your information?',
      blocks: [
        ...paragraphs(
          'We use your information to provide, secure and improve MedSyn. We follow privacy-by-design principles and keep account identifiers separate from the content we send to AI model providers.',
        ),
        {
          type: 'table',
          headers: ['Purpose', 'What we do', 'Legal basis under the GDPR'],
          rows: [
            [
              'Access',
              'Create and manage your account, and confirm you are a registered practitioner.',
              'Performance of a contract; legitimate interest in limiting MedSyn to professionals',
            ],
            ['Service', 'Answer your questions, keep your history, and produce summaries and exports.', 'Performance of a contract'],
            [
              'Safety and quality',
              'Monitor and improve the accuracy and safety of answers by reviewing questions, answers and feedback.',
              'Legitimate interests (you can object)',
            ],
            [
              'Security',
              'Detect and prevent misuse, investigate incidents, and keep MedSyn secure.',
              'Legitimate interests; legal obligation',
            ],
            [
              'Support and notices',
              'Send service, safety, security and policy messages, and respond to your requests.',
              'Performance of a contract; legal obligation',
            ],
            [
              'Organisation reporting',
              'Tell your organisation or distributor whether your account is active and how much it is used, in aggregate.',
              'Legitimate interests',
            ],
            ['Marketing', 'Send product news, if you have agreed to receive it.', 'Consent, which you can withdraw at any time'],
            ['Legal', 'Comply with laws, regulators and lawful requests.', 'Legal obligation'],
          ],
        },
        ...paragraphs(
          'For users in India, we process your information on the basis of the consent you give when you register and accept these documents, and for the legitimate uses the DPDP Act permits. You can withdraw consent at any time, though we will then be unable to provide MedSyn to you.',
          'We do not use your information to make decisions about you that have legal or similarly significant effects.',
        ),
      ],
    },
    {
      heading: 'How does the AI processing work?',
      blocks: paragraphs(
        'MedSyn uses AI models from third-party providers to understand your question and draft an answer from published sources. We send them the text of your question, relevant extracts from the sources, and any file or image you upload with the question. We do not send your name, email, registration number or account identifier.',
        'Our providers do not use your content to train their models. Under their standard API terms they may keep the content of a request for up to 30 days for abuse and misuse monitoring, after which it is deleted. A current list of providers is available on request.',
      ),
    },
    {
      heading: 'How do we use your information for marketing, and how do you opt out?',
      blocks: paragraphs(
        `We will only send you marketing if you have agreed to it. You can opt out at any time using the unsubscribe link in any message or by emailing ${PRIVACY_EMAIL}. We never share your information with a third party so that it can market to you.`,
      ),
    },
    {
      heading: 'Where is your information stored, and does it leave your country?',
      blocks: paragraphs(
        'MedSyn data is stored in the European Union. [Confirm region, for example AWS Frankfurt (eu-central-1) or Ireland (eu-west-1).]',
        "Some of our service providers, including AI model providers, process data in other countries, such as the United States. Where information protected by the UK GDPR or EU GDPR leaves the UK or the European Economic Area, we rely on an adequacy decision, the EU-US and UK-US Data Privacy Frameworks where the provider is certified, or the European Commission's Standard Contractual Clauses and the UK International Data Transfer Addendum with supplementary measures. Transfers of information about users in India follow the DPDP Act and any restrictions the Indian government notifies.",
      ),
    },
    {
      heading: 'Who do we share your information with?',
      blocks: [
        ...paragraphs("We share your information only where this policy says, and never for a third party's advertising."),
        {
          type: 'list',
          items: [
            {
              lead: 'Service providers',
              text: 'who process information on our instructions under written agreements: cloud hosting, AI model providers, email delivery, error monitoring and support tools. A current list is available on request.',
            },
            {
              lead: 'Your organisation or distributor,',
              text: 'limited to account status and aggregate usage it needs to administer access.',
            },
            { lead: 'Our professional advisers,', text: 'such as lawyers, auditors and insurers, where they need it.' },
            {
              lead: 'Authorities,',
              text: 'such as regulators, courts and law enforcement, where the law requires it or to protect rights, safety and security.',
            },
            {
              lead: 'A successor,',
              text: 'if MedSyn is transferred as part of a sale, merger or restructuring, under equivalent protections.',
            },
          ],
        },
        ...paragraphs('We do not sell personal information.'),
      ],
    },
    {
      heading: 'Cookies and analytics',
      blocks: paragraphs(
        'MedSyn sets one cookie: a secure, HttpOnly session cookie that keeps you signed in. It is strictly necessary for MedSyn to work, so no consent banner is needed. We do not use analytics, tracking or advertising cookies, and no third-party analytics tool receives your information.',
      ),
    },
    {
      heading: 'How long do we keep your information?',
      blocks: [
        {
          type: 'table',
          headers: ['Information', 'How long'],
          rows: [
            ['Account information', 'While your account is active, then deleted after your account is closed'],
            ['Questions, answers and uploads', 'Until you delete them or your account is closed, then deleted'],
            ['Backups', 'Kept only as long as needed to restore service, then overwritten'],
            ['Application and security logs', '7 days in our logging system; account audit records for the life of the account'],
            ['Records of acceptance', 'For as long as your account exists'],
          ],
        },
        ...paragraphs('We may keep information longer where the law requires it or to establish or defend a legal claim.'),
      ],
    },
    {
      heading: 'How do we protect your information?',
      blocks: [
        {
          type: 'table',
          headers: ['Measure', 'What we do'],
          rows: [
            [
              'Encryption',
              'Information is encrypted in transit (TLS 1.2 or higher) and stored on encrypted volumes in our EU hosting environment.',
            ],
            [
              'Access control',
              'Role-based access in MedSyn, and least-privilege access to production systems for the people who run it.',
            ],
            ['Separation', 'Account identifiers are kept separate from the content sent to AI model providers.'],
            ['Logging', 'Access to MedSyn and to production systems is logged.'],
            ['Suppliers', 'Every supplier that handles your information is assessed and bound by written data protection terms.'],
            ['Incident response', 'We have a process for identifying, containing and reporting security incidents.'],
            ['Staff', 'Everyone who handles your information is bound by confidentiality obligations.'],
          ],
        },
        ...paragraphs(
          "If a breach affects your information, we will notify the relevant regulator and you as the law requires, including the UK Information Commissioner's Office within 72 hours where the UK GDPR applies, the relevant EU supervisory authority where the EU GDPR applies, and the Data Protection Board of India where the DPDP Act applies.",
        ),
      ],
    },
    {
      heading: 'What are your rights?',
      blocks: [
        ...paragraphs('Depending on where you are, you can:'),
        {
          type: 'list',
          items: [
            { text: 'ask for a copy of your information, in a portable format;' },
            { text: 'ask us to correct information that is wrong or incomplete;' },
            { text: 'ask us to delete your information, or close your account;' },
            { text: 'ask us to restrict or stop processing your information, including quality monitoring based on legitimate interests;' },
            { text: 'withdraw consent at any time, without affecting what was done before;' },
            { text: 'nominate someone to exercise your rights if you are unable to (India);' },
            {
              text: "complain to a regulator, including the UK Information Commissioner's Office, your EU supervisory authority, or the Data Protection Board of India.",
            },
          ],
        },
        ...paragraphs(
          `To exercise a right, email ${PRIVACY_EMAIL} or use the settings in your account. We respond within one month, or sooner where the law requires. We may need to confirm your identity first.`,
        ),
      ],
    },
    {
      heading: 'Children',
      blocks: paragraphs('MedSyn is for professionals aged 18 and over. We do not knowingly collect information from children.'),
    },
    {
      heading: 'Changes to this policy',
      blocks: paragraphs(
        'We will post updates here with a new version number and date. For material changes we will notify you in MedSyn or by email before they take effect.',
      ),
    },
    {
      heading: 'Contact',
      blocks: [
        {
          type: 'list',
          items: [
            { text: `Privacy enquiries: ${PRIVACY_EMAIL}` },
            { text: 'Data protection lead: [name, email]' },
            { text: 'Grievance Officer (India): [name, email, address]' },
            { text: 'EU representative under Article 27 GDPR: [name, address], if we have no establishment in the EU' },
          ],
        },
        ...paragraphs('Centropiq Ltd, 67 Barleycorn Way, London E14 8DE, England.'),
      ],
    },
  ],
}

// DRAFT. This wording comes from the design prototype, not from Centropiq's
// legal text. Replace it with the approved disclaimer before release.
export const CLINICAL_DISCLAIMER: LegalDocument = {
  title: 'Clinical disclaimer',
  meta: 'Draft for review',
  sections: [
    {
      heading: 'Who this is for',
      blocks: paragraphs(
        'MedSyn is for registered medical practitioners and other licensed healthcare professionals. It is not for patients or the public.',
      ),
    },
    {
      heading: 'What the answers are',
      blocks: paragraphs(
        'Answers are generated by AI from guidelines, reference texts and published literature. They support your judgement and do not replace it.',
      ),
    },
    {
      heading: 'Your responsibility',
      blocks: paragraphs(
        'Check every answer against its cited source and the patient in front of you before you act on it. Doses, contraindications and local protocols can differ.',
      ),
    },
    {
      heading: 'Emergencies',
      blocks: paragraphs('Do not use MedSyn for decisions that cannot wait. Follow your emergency protocols.'),
    },
  ],
}
