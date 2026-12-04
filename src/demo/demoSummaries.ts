// Stand-in for "Summarise this chat". The real server writes the summary from
// the conversation; the sample server returns fixed text.
import type { DoctorsSummary } from '@/types/medaskDoctors'

const SUMMARY_MD: string = `### Antihypertensive management in a 65-year-old with T2DM and CKD

In a 65-year-old with type 2 diabetes and chronic kidney disease, first-line antihypertensive therapy is an ACE inhibitor (enalapril, ramipril) or an angiotensin receptor blocker (losartan, telmisartan). Both reduce proteinuria, slow CKD progression and lower cardiovascular events independently of blood pressure lowering. The target is below 130/80 mmHg.

An SGLT2 inhibitor (empagliflozin, dapagliflozin) should be added early. An ACE inhibitor and an ARB should never be combined. A thiazide diuretic may be added if blood pressure stays above target; switch to a loop diuretic if the eGFR is below 30. Amlodipine is a strong third-line addition with no renal dose adjustment.

Monitoring: check creatinine, eGFR and potassium before starting, then again at 1 to 2 weeks. A creatinine rise of up to 30% is expected and acceptable. Watch for hyperkalaemia if the eGFR is below 45 or the patient also takes spironolactone or an NSAID. Hold RAAS blockade during acute illness, volume depletion, or before iodinated contrast. Avoid in pregnancy.

*Sample summary for the click-through.*`

let sequence: number = 0

export function demoSummary(): DoctorsSummary {
  sequence += 1
  return {
    id: `summary-${sequence}`,
    content_md: SUMMARY_MD,
    word_count: SUMMARY_MD.split(/\s+/).filter(Boolean).length,
  }
}
