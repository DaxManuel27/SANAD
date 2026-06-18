// Shared constants for SANAD web and mobile

// ICD-11 top-level categories (SANADEE 25 design doc — all 22 categories)
export const ICD11_CATEGORIES = [
  { code: "01", label: "Certain infectious or parasitic diseases" },
  { code: "02", label: "Neoplasms" },
  { code: "03", label: "Diseases of the blood or blood-forming organs" },
  { code: "04", label: "Diseases of the immune system" },
  { code: "05", label: "Endocrine, nutritional or metabolic diseases" },
  { code: "06", label: "Mental, behavioural or neurodevelopmental disorders" },
  { code: "07", label: "Sleep-wake disorders" },
  { code: "08", label: "Diseases of the nervous system" },
  { code: "09", label: "Diseases of the visual system" },
  { code: "10", label: "Diseases of the ear or mastoid process" },
  { code: "11", label: "Diseases of the circulatory system" },
  { code: "12", label: "Diseases of the respiratory system" },
  { code: "13", label: "Diseases of the digestive system" },
  { code: "14", label: "Diseases of the skin" },
  { code: "15", label: "Diseases of the musculoskeletal system or connective tissue" },
  { code: "16", label: "Diseases of the genitourinary system" },
  { code: "17", label: "Conditions related to sexual health" },
  { code: "18", label: "Pregnancy, childbirth or the puerperium" },
  { code: "19", label: "Certain conditions originating in the perinatal period" },
  { code: "20", label: "Developmental anomalies" },
  { code: "21", label: "Symptoms, signs or clinical findings" },
  { code: "22", label: "Injury, poisoning or other consequences of external causes" },
] as const;

export const EMIRATES = [
  { value: "dubai", label: "Dubai" },
  { value: "abu-dhabi", label: "Abu Dhabi" },
  { value: "sharjah", label: "Sharjah" },
  { value: "ajman", label: "Ajman" },
  { value: "ras-al-khaimah", label: "Ras Al Khaimah" },
  { value: "fujairah", label: "Fujairah" },
  { value: "umm-al-quwain", label: "Umm Al Quwain" },
] as const;

// Cold = elective, routes through the SANADEE workflow.
// ER = emergency/acute, flagged only (ambulatory service is future scope).
export const CASE_CATEGORIES = [
  { value: "cold", label: "Cold Case" },
  { value: "er", label: "ER Case" },
] as const;
