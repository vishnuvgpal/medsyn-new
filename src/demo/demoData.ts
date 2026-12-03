// Sample people and content. Invented for review; no real patient or doctor.
import type { DoctorAccessGrant, DoctorIdentity, DoctorsStarterPrompt } from '@/types/medaskDoctors'

export const DEMO_DOCTOR: DoctorIdentity = {
  id: 'doctor-demo',
  email: 'priya.sharma@apollohospitals.com',
  full_name: 'Dr. Priya Sharma',
  first_name: 'Priya',
  country_code: 'IN',
  primary_specialty_code: 'Cardiology',
  phone_number: '+91 98765 43210',
  years_in_practice_bucket: '5-10',
  practice_setting: 'Private hospital',
  medical_registration_number: 'MH-2019-00456',
  profile_completed: true,
  access_granted: true,
}

export const DEMO_ACCESS_GRANT: DoctorAccessGrant = {
  id: 'grant-1',
  grant_type: 'code_redemption',
  sponsor_name: 'Sun Pharma',
  status: 'active',
  valid_until: '2027-11-06T00:00:00Z',
}

export const DEMO_STARTER_PROMPTS: DoctorsStarterPrompt[] = []
