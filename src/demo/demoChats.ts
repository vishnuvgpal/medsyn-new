/* Sample conversations for sample-data mode (copied from the design reference app).
 * Sample conversations.
 *
 * The server sends each answer as ONE block of formatted text (Markdown). The screen does not
 * receive separate fields for key points, tables or safety notes. What it does with the text:
 *   - The quote block under "Key Points" is drawn as the tinted box. It is the only tinted block.
 *   - Citations such as [T-1] and [1] are plain text. They are not chips and not clickable.
 *   - The closing section "What You Might Want to Ask Next" is lifted out and shown as
 *     "Ask a follow up" links under the Copy response button.
 * See components/chat/Answer.tsx.
 *
 * `sources` is the separate list of citations the server sends with an answer. Only the
 * Sources tab of the conversation files panel reads it.
 */

export interface AnswerSource {
  /** The tag used in the answer text: "T-1" for textbooks and guidelines, "1" for papers, "W-1" for web. */
  tag: string;
  tier: 'guideline' | 'textbook' | 'journal';
  title: string;
  detail: string;
  region?: string;
}

/** A follow-up turn inside the same conversation. */
export interface FollowUpTurn {
  question: string;
  answerMd: string;
}

export interface ChatData {
  id: number;
  title: string;
  question: string;
  /** The answer exactly as the server sends it. */
  answerMd: string;
  sources: AnswerSource[];
  /** Additional turns, shown after the first answer. */
  turns?: FollowUpTurn[];
  usagePct: number;
  /** Chats that show Summarise in the top bar. */
  hasSummarise?: boolean;
  /** Shows the daily budget edge states. */
  limitState?: 'near' | 'reached';
  /** Shows the refusal for a scanned PDF over the server's page or image-size limit. */
  refusedScan?: { name: string };
  /** Review-only chats that are kept out of the sidebar history. */
  hidden?: boolean;
}

/** The fixed reply the server sends for a question that is not about health or medicine. */
export const NON_MEDICAL_REPLY =
  "This isn't a valid medical query that I can help you with. Please ask a question about health or medicine.";

export const CHATS: ChatData[] = [
  {
    id: 1,
    title: "Type 2 diabetes with CKD: treatment plan",
    question: "A 58-year-old with type 2 diabetes and CKD (eGFR 38, urine ACR 420 mg/g) is on metformin 1 g twice daily and a maximum-dose ARB. What should change, according to KDIGO?",
    answerMd: `
## Key Points

> - **Reduce metformin:** at an eGFR of 30 to 44, halve the dose to a maximum of 1 g a day. Stop it if the eGFR falls below 30. [T-1]
> - **Add an SGLT2 inhibitor:** recommended in type 2 diabetes with CKD at an eGFR of 20 or above, whatever the HbA1c. [T-1] [T-2]
> - **Keep the ARB at the maximum tolerated dose:** do not add an ACE inhibitor to it. [T-2]
> - **Consider finerenone next:** albuminuria persists on a maximum-dose ARB, so a nonsteroidal MRA is suggested if potassium is normal and the eGFR is 25 or above. [T-1] [1]

## Details

### Recommended treatment changes

**Table: KDIGO 2022 treatment plan**

| Medicine | Now | Change | Why |
|---|---|---|---|
| Metformin | 1 g twice daily | Reduce to 500 mg twice daily | At an eGFR of 30 to 44 the maximum is 1 g a day [T-1] |
| SGLT2 inhibitor | Not prescribed | Start, for example empagliflozin 10 mg once daily | Slows CKD progression and lowers cardiovascular risk at an eGFR of 20 or above [T-1] [2] |
| ARB | Maximum dose | Continue | First line in diabetes with hypertension and albuminuria [T-2] |
| Finerenone | Not prescribed | Consider once potassium is confirmed at 4.8 mmol/L or below | Albuminuria remains despite a maximum-dose ARB [T-1] [1] |
| Statin | Not stated | Check that one is prescribed | Recommended for adults with diabetes and CKD [T-1] |

### Sequencing

1. Reduce metformin today and recheck the eGFR in 3 months.
2. Start the SGLT2 inhibitor at the same visit. It does not need to wait for the metformin change.
3. Review volume status, and reduce any diuretic if the patient is at risk of hypovolaemia. [T-1]
4. Add finerenone if the ACR stays at 30 mg/g or above and potassium is normal.
5. If the glycaemic target is still not met, add a long-acting GLP-1 receptor agonist. [T-1]

### Finerenone monitoring

- Start only if potassium is 4.8 mmol/L or below. [T-1]
- Dose by kidney function: 10 mg once daily at an eGFR of 25 to 59, and 20 mg once daily at 60 or above.
- Check potassium 1 month after starting, then every 4 months.
- Potassium 4.9 to 5.5 mmol/L: continue, and keep monitoring.
- Potassium above 5.5 mmol/L: hold finerenone, and restart at 10 mg once daily when potassium is 5.0 mmol/L or below. [T-1]

## Safety & Caveats

- An early fall in eGFR after starting an SGLT2 inhibitor is expected and reversible. It is generally not a reason to stop. [T-2]
- Withhold the SGLT2 inhibitor during prolonged fasting, surgery or critical illness, when the risk of ketosis is higher. [T-2]
- If the patient also takes insulin or a sulfonylurea, review those doses when the SGLT2 inhibitor starts, to limit hypoglycaemia. [T-1]
- Check vitamin B12 in patients who have taken metformin for more than 4 years. [T-1]
- These steps assume stable kidney function. Confirm that the eGFR is not the result of an acute illness before changing long-term treatment.

## References

*Peer-Reviewed*

- [1] Bakris GL, Agarwal R, Anker SD, et al. Effect of Finerenone on Chronic Kidney Disease Outcomes in Type 2 Diabetes. *New England Journal of Medicine*, 2020.
- [2] The EMPA-KIDNEY Collaborative Group. Empagliflozin in Patients with Chronic Kidney Disease. *New England Journal of Medicine*, 2023.

*Textbooks & Guidelines*

- [T-1] KDIGO 2022 Clinical Practice Guideline for Diabetes Management in Chronic Kidney Disease, chapters 1 and 4.
- [T-2] KDIGO 2024 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease, chapter 3.

## What You Might Want to Ask Next

- What protein and sodium intake should I advise?
- Which SGLT2 inhibitor doses apply at an eGFR of 38?
- When should a GLP-1 receptor agonist be added?
`,
    sources: [
      { tag: 'T-1', tier: 'guideline', title: "KDIGO 2022 Clinical Practice Guideline for Diabetes Management in Chronic Kidney Disease", detail: "KDIGO, chapters 1 and 4", region: 'Global' },
      { tag: 'T-2', tier: 'guideline', title: "KDIGO 2024 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease", detail: "KDIGO, chapter 3", region: 'Global' },
      { tag: '1', tier: 'journal', title: "Effect of Finerenone on Chronic Kidney Disease Outcomes in Type 2 Diabetes", detail: "Bakris GL et al., New England Journal of Medicine, 2020" },
      { tag: '2', tier: 'journal', title: "Empagliflozin in Patients with Chronic Kidney Disease", detail: "The EMPA-KIDNEY Collaborative Group, New England Journal of Medicine, 2023" },
    ],
    turns: [
      {
        question: "What protein and sodium intake should I advise?",
        answerMd: `
## Key Points

> - **Protein target:** 0.8 g per kg of body weight a day for adults with diabetes and CKD who are not on dialysis. [T-1]
> - **Sodium target:** less than 2 g of sodium a day, which is less than 5 g of salt. [T-1] [T-2]
> - **Avoid high protein intake:** more than 1.3 g per kg a day may speed the decline in kidney function. [T-2]
> - **Diet overall:** mostly vegetables, fruit, whole grains, plant protein and unsaturated fats, with less processed meat and refined carbohydrate. [T-1]

## Details

### Protein

- 0.8 g/kg/day matches the WHO allowance for the general population. It is a level to maintain, not a restriction. [T-1]
- 100 g of cooked meat holds only about 25 g of protein, so grams of protein are not grams of food. [T-2]
- On dialysis the target rises to 1.0 to 1.2 g/kg/day. [T-1]

**Table: Daily protein at 0.8 g/kg**

| Body weight | Protein a day |
|---|---|
| 50 kg | 40 g |
| 60 kg | 48 g |
| 70 kg | 56 g |
| 80 kg | 64 g |
| 90 kg | 72 g |

### Sodium

- Less than 2 g of sodium a day equals less than 90 mmol of sodium, or less than 5 g of sodium chloride. [T-1]
- A lower sodium intake reduces blood pressure and albuminuria, and adds to the effect of the ARB. [T-2]
- Most sodium comes from processed and restaurant food, so advise on reading labels as well as on salt added at the table.

## Safety & Caveats

- Do not restrict sodium in patients with sodium-wasting nephropathy. [T-2]
- In older adults with frailty or sarcopenia, consider higher protein and calorie targets. [T-2]
- Salt substitutes are high in potassium. Avoid them if potassium is raised or finerenone is started.
- Refer to a renal dietitian where one is available.

## References

*Textbooks & Guidelines*

- [T-1] KDIGO 2022 Clinical Practice Guideline for Diabetes Management in Chronic Kidney Disease, chapter 3.
- [T-2] KDIGO 2024 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease, section 3.3.

## What You Might Want to Ask Next

- How should I advise on potassium intake?
- Is a plant-based diet better for slowing CKD?
`,
      },
    ],
    usagePct: 12,
    hasSummarise: true,
  },
  {
    id: 2,
    title: "ESC atrial fibrillation guidelines (2024)",
    question: "Summarise the latest ESC guidelines for atrial fibrillation management",
    answerMd: `
## Key Points

> - Score every patient with CHA₂DS₂-VASc. Anticoagulate at 2 or above in men and 3 or above in women. [T-1]
> - A direct oral anticoagulant is preferred over warfarin in all patients except those with a mechanical valve or moderate to severe mitral stenosis. [T-1] [T-2]
> - Early rhythm control within twelve months of diagnosis reduces cardiovascular death and stroke compared with rate control alone. [1]
> - Catheter ablation is first line in selected younger patients with paroxysmal atrial fibrillation and in heart failure with reduced ejection fraction. [T-1]
> - Aspirin has no role in stroke prevention in atrial fibrillation and should not be used as an alternative to anticoagulation. [T-1]

## Details

Anticoagulation is decided by stroke risk, not by the rhythm itself, and not by whether the atrial fibrillation is paroxysmal or persistent. Score every patient with CHA₂DS₂-VASc and anticoagulate at 2 or above in men and 3 or above in women. A direct oral anticoagulant is the default choice for almost everyone; warfarin now belongs only to patients with a mechanical valve or moderate to severe mitral stenosis. Aspirin has no role at all in stroke prevention here and should not be offered as a softer alternative. On rhythm, the position has shifted: early rhythm control started within twelve months of diagnosis reduces cardiovascular death and stroke compared with rate control alone, so the question is no longer whether to attempt it but how soon. Catheter ablation is first line in selected younger patients with paroxysmal disease and in heart failure with reduced ejection fraction.

**Table: Direct oral anticoagulant dosing and reduction criteria**

| Drug | Standard dose | Reduced dose when |
|---|---|---|
| Apixaban | 5 mg twice daily | Two of: age 80 or above, weight 60 kg or below, creatinine 1.5 mg/dL or above |
| Rivaroxaban | 20 mg once daily with food | Creatinine clearance 15 to 50 mL/min |
| Edoxaban | 60 mg once daily | Creatinine clearance 15 to 50 mL/min, weight 60 kg or below, or potent P-gp inhibitor |
| Dabigatran | 150 mg twice daily | Age 80 or above, or on verapamil |

## Safety & Caveats

- Assess renal function before starting and at least annually. More often if creatinine clearance is below 60 mL/min. [T-2]
- Do not use a direct oral anticoagulant with a mechanical heart valve. Warfarin is the only option. [T-1]
- Modifiable bleeding risk factors are addressed, not used as a reason to withhold anticoagulation. HAS-BLED identifies what to fix, not who to exclude. [T-1]

## References

*Peer-Reviewed*

- [1] Kirchhof P et al. Early Rhythm-Control Therapy in Patients with Atrial Fibrillation. *New England Journal of Medicine*, 2020.

*Textbooks & Guidelines*

- [T-1] 2024 ESC Guidelines for the management of atrial fibrillation, pp. 88 to 104.
- [T-2] 2023 ACC/AHA Guideline for the Management of Atrial Fibrillation, pp. 42 to 51.

## What You Might Want to Ask Next

- How often should rhythm control be reassessed?
- When is catheter ablation preferred over antiarrhythmic drugs?
- How do I manage anticoagulation around a planned procedure?
`,
    sources: [
      { tag: 'T-1', tier: 'guideline', title: "2024 ESC Guidelines for the management of atrial fibrillation", detail: "European Society of Cardiology, p. 88 to 104", region: 'Europe' },
      { tag: 'T-2', tier: 'guideline', title: "2023 ACC/AHA Guideline for the Management of Atrial Fibrillation", detail: "American College of Cardiology, p. 42 to 51", region: 'US' },
      { tag: '1', tier: 'journal', title: "Early Rhythm-Control Therapy in Patients with Atrial Fibrillation", detail: "Kirchhof P et al., NEJM 2020" },
    ],
    usagePct: 18,
    hasSummarise: true,
  },
  {
    id: 3,
    title: "Empagliflozin + diuretics: interactions",
    question: "Drug interactions to watch for when adding empagliflozin to diuretics",
    answerMd: `
## Key Points

> - Empagliflozin causes osmotic diuresis. Combined with a loop diuretic the volume effect is additive, not merely concurrent. [T-1] [T-3]
> - A transient eGFR dip of 5 to 10 percent in the first weeks is haemodynamic, expected, and reverses. It is not kidney injury. [T-2]
> - Reduce the loop diuretic dose by 25 to 50 percent at initiation if the patient is euvolaemic or close to it. [T-1]
> - Hypoglycaemia risk is low unless the patient is also on a sulfonylurea or insulin, in which case reduce those doses. [T-3]
> - Genital mycotic infection is the most common adverse effect and rises with age. [T-3]

## Details

The interaction that matters is volume, not pharmacokinetics. Empagliflozin produces an osmotic diuresis, and on top of a loop diuretic that effect is additive rather than merely concurrent, so symptomatic hypotension and a transient rise in creatinine are expected in the first two to four weeks. The right response is to reduce the loop diuretic dose by a quarter to a half at initiation in a patient who is euvolaemic or close to it, rather than withholding the SGLT2 inhibitor. The early fall in eGFR of roughly 5 to 10 percent is haemodynamic and reverses; it is not kidney injury, and stopping the drug at that point is the commonest avoidable error in this combination. Hypoglycaemia is not a concern unless the patient is also on a sulfonylurea or insulin, in which case those doses need reducing. Genital mycotic infection remains the most common adverse effect and becomes more likely with age.

### In practice

- In an elderly patient the blood pressure fall is more pronounced and more likely to cause symptoms. Check standing blood pressure at the first review, not only seated. [T-1]
- Watch for reduced urine output alongside thirst and light-headedness. That combination points to over-diuresis rather than the expected early diuretic effect. [T-1]
- If the patient is also on spironolactone, potassium needs checking at one to two weeks as well as creatinine. [T-2]

## Safety & Caveats

- Hold empagliflozin during acute illness, prolonged fasting, or before surgery. Euglycaemic diabetic ketoacidosis is rare but occurs at normal glucose levels and is easily missed. [T-3]
- Do not stop for the expected early creatinine rise. Stopping at this point is the commonest avoidable error. [T-2]
- Counsel on genital hygiene and on reporting perineal pain or swelling urgently. Fournier gangrene is very rare but reported. [T-3]

## References

*Textbooks & Guidelines*

- [T-1] 2023 ESC Guidelines for the management of heart failure, pp. 62 to 70.
- [T-2] KDIGO 2024 Clinical Practice Guideline for CKD, pp. 141 to 148.
- [T-3] Joslin’s Diabetes Mellitus, 15th edition, chapter 42.

## What You Might Want to Ask Next

- When should empagliflozin be held?
- What creatinine rise is acceptable after starting?
- How much should I reduce the loop diuretic by?
`,
    sources: [
      { tag: 'T-1', tier: 'guideline', title: "2023 ESC Guidelines for the management of heart failure", detail: "European Society of Cardiology, p. 62 to 70", region: 'Europe' },
      { tag: 'T-2', tier: 'guideline', title: "KDIGO 2024 Clinical Practice Guideline for CKD", detail: "KDIGO, p. 141 to 148", region: 'Global' },
      { tag: 'T-3', tier: 'textbook', title: "Joslin’s Diabetes Mellitus, 15th edition", detail: "Wolters Kluwer, chapter 42" },
    ],
    usagePct: 23,
    hasSummarise: true,
  },
  {
    id: 4,
    title: "Escalating beyond metformin in T2DM",
    question: "When should I escalate from metformin monotherapy in T2DM?",
    answerMd: `
## Key Points

> - Reassess at three months. If HbA1c remains above target after metformin and lifestyle optimisation, add a second agent rather than waiting. [T-1]
> - With heart failure or CKD, add an SGLT2 inhibitor. The benefit is independent of glycaemic effect. [T-1] [1]
> - With established atherosclerotic cardiovascular disease or obesity, add a GLP-1 receptor agonist. [T-1] [T-2]
> - Metformin continues alongside the second agent unless contraindicated or not tolerated. [T-1]
> - Set the target with the patient. Tighter when young and otherwise well, looser when frail or with hypoglycaemia risk. [T-1]

## Details

Escalate at three months if HbA1c remains above the target you have agreed with the patient, and set that target individually rather than applying a single number to everyone. The more important decision is what to add, and that is driven by comorbidity rather than by how far the HbA1c sits above target. An SGLT2 inhibitor is the choice where there is heart failure or chronic kidney disease, and a GLP-1 receptor agonist where there is established atherosclerotic disease or obesity, because in both cases the outcome benefit is independent of the glucose lowering. Metformin continues alongside the new agent unless it is contraindicated or not tolerated. Where neither comorbidity is present and cost is the deciding factor, a sulfonylurea or a DPP-4 inhibitor remains reasonable, with the hypoglycaemia risk of the former made explicit to the patient. Combination therapy at diagnosis is worth considering when the HbA1c is far above target at presentation.

**Table: Choosing the second agent**

| Dominant comorbidity | Add | Why |
|---|---|---|
| Heart failure | SGLT2 inhibitor | Reduces hospitalisation, benefit independent of HbA1c |
| Chronic kidney disease | SGLT2 inhibitor | Slows eGFR decline and reduces albuminuria |
| Established ASCVD | GLP-1 receptor agonist | Reduces major adverse cardiovascular events |
| Obesity | GLP-1 receptor agonist | Largest weight reduction of the available classes |
| None of the above | Either, or a DPP-4 inhibitor or sulfonylurea | Choose on cost, tolerability and hypoglycaemia risk |

## Safety & Caveats

- Sulfonylureas and insulin carry hypoglycaemia risk that the other classes largely do not. Warn the patient before adding either. [T-1]
- Check renal function before starting an SGLT2 inhibitor and expect a small early eGFR dip that reverses. [1]
- Counsel on genital mycotic infection with SGLT2 inhibitors, and on gastrointestinal effects with GLP-1 receptor agonists during escalation. [T-2]

## References

*Peer-Reviewed*

- [1] The EMPA-KIDNEY Collaborative Group. Empagliflozin in Patients with Chronic Kidney Disease. *New England Journal of Medicine*, 2023.

*Textbooks & Guidelines*

- [T-1] ADA Standards of Care in Diabetes 2024, pp. S158 to S178.
- [T-2] ADA and EASD Consensus Report on Hyperglycaemia Management, 2022, p. 1935 to 1941.

## What You Might Want to Ask Next

- Which add-on suits a patient with both obesity and ASCVD?
- How long before reassessing HbA1c after escalation?
- Is combination therapy reasonable at diagnosis?
`,
    sources: [
      { tag: 'T-1', tier: 'guideline', title: "ADA Standards of Care in Diabetes 2024", detail: "American Diabetes Association, p. S158 to S178", region: 'US' },
      { tag: 'T-2', tier: 'guideline', title: "ADA and EASD Consensus Report on Hyperglycaemia Management", detail: "Davies MJ et al., 2022, p. 1935 to 1941", region: 'EU' },
      { tag: '1', tier: 'journal', title: "Empagliflozin in Patients with Chronic Kidney Disease", detail: "The EMPA-KIDNEY Collaborative Group, NEJM 2023" },
    ],
    usagePct: 29,
    hasSummarise: true,
  },
  {
    id: 5,
    title: "Anticoagulation in AF with CKD",
    question: "How should I dose apixaban in atrial fibrillation with an eGFR of 28?",
    answerMd: `
## Key Points

> - **Apixaban can be used at an eGFR of 28.** The dose depends on which labelling you follow, so check the local product information. [T-1]
> - **US labelling:** 5 mg twice daily, reduced to 2.5 mg twice daily when two of these apply: age 80 or above, weight 60 kg or below, creatinine 1.5 mg/dL or above. [T-1]
> - **European labelling:** 2.5 mg twice daily when creatinine clearance is 15 to 29 mL/min. [T-2]
> - **Dose on creatinine clearance, not eGFR.** Calculate it with Cockcroft-Gault using actual body weight. [T-2]

## Details

### Choosing the dose

**Table: Apixaban dose in atrial fibrillation with reduced kidney function**

| Creatinine clearance | US labelling | European labelling |
|---|---|---|
| 30 mL/min or above | 5 mg twice daily unless two reduction criteria are met | 5 mg twice daily unless two reduction criteria are met |
| 15 to 29 mL/min | 5 mg twice daily unless two reduction criteria are met | 2.5 mg twice daily |
| Below 15 mL/min, not on dialysis | Not studied | Not recommended |

### Follow-up

1. Calculate creatinine clearance before prescribing.
2. Recheck kidney function about every 3 months at this level. [T-2]
3. Review the dose whenever weight, age band or creatinine changes.

## Safety & Caveats

- Do not reduce the dose only because bleeding risk is high. Under-dosing loses stroke protection. [T-1]
- Review interacting medicines, in particular strong inhibitors of both CYP3A4 and P-gp.
- An eGFR of 28 may overstate or understate creatinine clearance in older or lighter patients.

## References

*Textbooks & Guidelines*

- [T-1] 2023 ACC/AHA/ACCP/HRS Guideline for the Diagnosis and Management of Atrial Fibrillation, section 6.
- [T-2] 2021 EHRA Practical Guide on the Use of Non-Vitamin K Antagonist Oral Anticoagulants in Patients with Atrial Fibrillation, chapter 8.

## What You Might Want to Ask Next

- How does this change if the patient starts dialysis?
- Is warfarin a better choice at this level of kidney function?
`,
    sources: [
      { tag: 'T-1', tier: 'guideline', title: "2023 ACC/AHA/ACCP/HRS Guideline for the Diagnosis and Management of Atrial Fibrillation", detail: "American College of Cardiology, section 6", region: 'US' },
      { tag: 'T-2', tier: 'guideline', title: "2021 EHRA Practical Guide on the Use of Non-Vitamin K Antagonist Oral Anticoagulants in Patients with Atrial Fibrillation", detail: "European Heart Rhythm Association, chapter 8", region: 'Europe' },
    ],
    usagePct: 78,
    limitState: 'near',
    refusedScan: { name: 'Discharge_summary_scan.pdf' },
  },
  {
    id: 6,
    title: "Statin intolerance workup",
    question: "What is the workup for suspected statin-associated muscle symptoms?",
    answerMd: `
## Key Points

> - **Check creatine kinase first.** Compare it with a baseline if one exists. [T-1]
> - **Look for another cause:** hypothyroidism, vitamin D deficiency, recent heavy exercise, alcohol and interacting medicines. [1]
> - **CK below 4 times the upper limit with tolerable symptoms:** stop the statin for 2 to 4 weeks, then rechallenge. [1]
> - **CK above 10 times the upper limit:** stop the statin, check kidney function and assess for rhabdomyolysis. [T-1]

## Details

### Workup

1. Take a history of the symptoms: onset after starting or increasing the statin, symmetrical, in large muscle groups.
2. Measure CK, TSH, creatinine, liver enzymes and vitamin D.
3. Review medicines that raise statin levels, such as macrolides, azole antifungals, fibrates and ciclosporin.
4. Stop the statin for 2 to 4 weeks and see whether symptoms settle. [1]

### After the washout

- If symptoms settle, rechallenge with the same statin at a lower dose, or with a different statin.
- If symptoms return, try alternate-day dosing or add ezetimibe to the highest tolerated dose. [T-1]
- If symptoms continue off the statin, look for another diagnosis.

## Safety & Caveats

- Evidence is limited on which rechallenge strategy works best. Most recommendations here rest on consensus rather than trials. [1]
- Dark urine or severe weakness needs same-day assessment.
- Do not leave a high-risk patient without lipid-lowering treatment for longer than the washout.

## References

*Peer-Reviewed*

- [1] Stroes ES, Thompson PD, Corsini A, et al. Statin-associated muscle symptoms: impact on statin therapy. European Atherosclerosis Society Consensus Panel Statement. *European Heart Journal*, 2015.

*Textbooks & Guidelines*

- [T-1] 2019 ESC/EAS Guidelines for the Management of Dyslipidaemias, section 8.

## What You Might Want to Ask Next

- Which statin is least likely to cause muscle symptoms?
- When should bempedoic acid or a PCSK9 inhibitor be considered?
`,
    sources: [
      { tag: 'T-1', tier: 'guideline', title: "2019 ESC/EAS Guidelines for the Management of Dyslipidaemias", detail: "European Society of Cardiology, section 8", region: 'Europe' },
      { tag: '1', tier: 'journal', title: "Statin-associated muscle symptoms: impact on statin therapy", detail: "Stroes ES et al., European Heart Journal, 2015" },
    ],
    usagePct: 100,
    limitState: 'reached',
  },
  /* Second answer example: the same layout, with a wide table that scrolls sideways on a narrow screen. */
  {
    id: 7,
    hidden: true,
    title: "Hyperkalaemia on an ACE inhibitor",
    question: "Potassium is 5.8 on ramipril in a patient with CKD stage 3b. How should I manage it?",
    answerMd: `
## Key Points

> - **Confirm it is real:** repeat the sample to rule out haemolysis, and do an ECG. [T-2]
> - **Remove reversible causes first:** potassium supplements, salt substitutes, NSAIDs and trimethoprim. [T-1]
> - **Try to keep the ACE inhibitor:** it protects the kidney. Stopping it for good is the last step, not the first. [T-1]
> - **Use a potassium binder** if potassium stays high after these steps. [T-2]

## Details

### First steps

1. Repeat the potassium and do a 12-lead ECG.
2. Review medicines and diet.
3. Correct acidosis if bicarbonate is below 22 mmol/L.
4. Recheck potassium in 1 week.

**Table: What to do at each level**

| Potassium (mmol/L) | ECG | ACE inhibitor | Other action | Recheck |
|---|---|---|---|---|
| 5.5 to 5.9 | Normal | Continue | Remove causes, review diet | 1 week |
| 6.0 to 6.4 | Normal | Halve the dose or pause | Start a potassium binder | 3 days |
| 6.5 or above | Any | Stop | Emergency treatment in hospital | Same day |
| Any level | Changes present | Stop | Emergency treatment in hospital | Same day |

### If potassium stays high

- A binder such as patiromer or sodium zirconium cyclosilicate lets most patients stay on treatment. [T-2]
- Add or increase a loop or thiazide diuretic if the patient is fluid overloaded.

## Safety & Caveats

- A potassium of 6.5 mmol/L or above, or any ECG change, is an emergency whatever the symptoms. [T-2]
- Restart the ACE inhibitor at a lower dose once potassium is below 5.5 mmol/L, and recheck within 2 weeks. [T-1]
- Dietary potassium advice should come from a renal dietitian where possible.

## References

*Textbooks & Guidelines*

- [T-1] KDIGO 2024 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease, section 3.11.
- [T-2] UK Kidney Association Clinical Practice Guideline: Management of Hyperkalaemia in Adults, 2023.

## What You Might Want to Ask Next

- Which potassium binder should I choose?
- When can the ACE inhibitor go back to the full dose?
- Does an SGLT2 inhibitor lower the risk of hyperkalaemia?
`,
    sources: [
      { tag: 'T-1', tier: 'guideline', title: "KDIGO 2024 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease", detail: "KDIGO, section 3.11", region: 'Global' },
      { tag: 'T-2', tier: 'guideline', title: "UK Kidney Association Clinical Practice Guideline: Management of Hyperkalaemia in Adults", detail: "UK Kidney Association, 2023", region: 'UK' },
    ],
    usagePct: 34,
  },
  /* An answer that contains a flow diagram. Wide diagrams scroll sideways. */
  {
    id: 8,
    hidden: true,
    title: "Chest pain triage pathway",
    question: "Can you lay out the triage pathway for a patient with acute chest pain as a diagram?",
    answerMd: `
<p>This is the usual pathway from first contact to disposition. Each step depends on the ECG and troponin result.</p>
<div class="answer-diagram" role="img" aria-label="Chest pain triage pathway">
  <div class="diagram-flow">
    <div class="diagram-node is-start">Acute chest pain</div>
    <div class="diagram-arrow"><svg width="7" height="10" viewBox="0 0 7 10" aria-hidden="true"><path d="M0 0 L7 5 L0 10 Z" fill="currentColor"/></svg></div>
    <div class="diagram-node">12-lead ECG within 10 minutes</div>
    <div class="diagram-arrow"><svg width="7" height="10" viewBox="0 0 7 10" aria-hidden="true"><path d="M0 0 L7 5 L0 10 Z" fill="currentColor"/></svg></div>
    <div class="diagram-node is-decision">ST elevation?</div>
    <div class="diagram-arrow"><span>Yes</span><svg width="7" height="10" viewBox="0 0 7 10" aria-hidden="true"><path d="M0 0 L7 5 L0 10 Z" fill="currentColor"/></svg></div>
    <div class="diagram-node is-end">Primary PCI pathway</div>
  </div>
  <div class="diagram-flow">
    <div class="diagram-node is-decision">No ST elevation</div>
    <div class="diagram-arrow"><svg width="7" height="10" viewBox="0 0 7 10" aria-hidden="true"><path d="M0 0 L7 5 L0 10 Z" fill="currentColor"/></svg></div>
    <div class="diagram-node">High-sensitivity troponin at 0 and 1 hour</div>
    <div class="diagram-arrow"><span>Raised</span><svg width="7" height="10" viewBox="0 0 7 10" aria-hidden="true"><path d="M0 0 L7 5 L0 10 Z" fill="currentColor"/></svg></div>
    <div class="diagram-node">NSTEMI: risk score and cardiology review</div>
    <div class="diagram-arrow"><span>Normal</span><svg width="7" height="10" viewBox="0 0 7 10" aria-hidden="true"><path d="M0 0 L7 5 L0 10 Z" fill="currentColor"/></svg></div>
    <div class="diagram-node is-end">Consider discharge with follow-up</div>
  </div>
</div>
<p>A normal first troponin does not rule out infarction if symptoms began less than <span class="pill-inline">3 hours</span> ago. Repeat it.</p>

## What You Might Want to Ask Next

- Which risk score should I use for a patient with NSTEMI?
- When is it safe to discharge after two normal troponin results?
`,
    sources: [],
    usagePct: 34,
  },
  /* A question that is not about health or medicine. The server sends its fixed reply as a normal answer. */
  {
    id: 9,
    hidden: true,
    title: 'Who is the prime minister of India',
    question: 'Who is the prime minister of India',
    answerMd: NON_MEDICAL_REPLY,
    sources: [],
    usagePct: 34,
  },
];

export function getChatById(id: number): ChatData | undefined {
  return CHATS.find((c) => c.id === id);
}
