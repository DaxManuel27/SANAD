import { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { ArrowLeft, CheckCircle2 } from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useT } from "@/lib/i18n";
import { ICD11_CATEGORIES, EMIRATES } from "@sanad/types";

const URGENCY_VALUES = ["low", "medium", "high", "emergency"];
const PAYMENT_VALUES = ["self_pay", "insured", "co_pay", "charity_needed"];
const AFFORDABILITY_VALUES = ["full", "partial", "none"];

export default function NewCaseScreen() {
  const router = useRouter();
  const { t } = useT();
  const [title, setTitle] = useState("");
  const [icdCode, setIcdCode] = useState("");
  const [caseCategory, setCaseCategory] = useState<"cold" | "er">("cold");
  const [urgency, setUrgency] = useState("medium");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [paymentType, setPaymentType] = useState("self_pay");
  const [affordability, setAffordability] = useState("full");
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [icdOpen, setIcdOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);

  const selectedIcd = ICD11_CATEGORIES.find((c) => c.code === icdCode);
  const selectedEmirate = EMIRATES.find((e) => e.value === location);
  const needsAffordability = paymentType === "co_pay" || paymentType === "charity_needed";

  const submit = async () => {
    if (!title.trim() || !icdCode || !description.trim()) {
      Alert.alert(t("newCase.missingTitle"), t("newCase.missingFields"));
      return;
    }
    if (!location) {
      Alert.alert(t("newCase.missingTitle"), t("newCase.missingEmirate"));
      return;
    }
    if (!consent) {
      Alert.alert(t("newCase.consentRequired"), t("newCase.consentRequiredNote"));
      return;
    }
    setSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Please log in again.");

      // Mirrors the web CaseCreation insert payload
      const { data: caseRow, error } = await supabase
        .from("cases")
        .insert({
          user_id: user.id,
          title: title.trim(),
          medical_condition: selectedIcd?.label || title.trim(),
          icd_category: selectedIcd?.label || null,
          icd_code: icdCode || null,
          case_category: caseCategory,
          detailed_description: description.trim(),
          urgency_level: urgency,
          location_preference: location,
          payment_type: paymentType,
          affordability_level: needsAffordability ? affordability : "full",
          needs_charity_matching:
            paymentType === "charity_needed" || (needsAffordability && affordability !== "full"),
          status: "pending",
          progress: 10,
          next_step: "Awaiting SANAD review",
        })
        .select()
        .single();

      if (error) throw error;

      await supabase.from("activity_log").insert({
        user_id: user.id,
        activity_type: "case_submitted",
        title: "New Case Submitted",
        description: title.trim(),
        related_case_id: caseRow.id,
      });

      setSuccess(true);
      setTimeout(() => router.replace(`/cases/${caseRow.id}` as any), 1500);
    } catch (err: any) {
      Alert.alert(t("chat.sendFailed"), err.message || t("common.retry"));
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <View style={styles.center}>
        <CheckCircle2 color="#10b981" size={56} />
        <Text style={styles.successTitle}>{t("newCase.successTitle")}</Text>
        <Text style={styles.successNote}>{t("newCase.successNote")}</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft color="#0f172a" size={22} />
        </TouchableOpacity>
        <Text style={styles.heading}>{t("newCase.heading")}</Text>
      </View>

      <Text style={styles.label}>{t("newCase.title")}</Text>
      <TextInput
        style={styles.input}
        placeholder={t("newCase.titlePlaceholder")}
        value={title}
        onChangeText={setTitle}
      />

      <Text style={styles.label}>{t("newCase.icdLabel")}</Text>
      <TouchableOpacity
        style={styles.input}
        onPress={() => setIcdOpen((v) => !v)}
      >
        <Text style={selectedIcd ? styles.inputText : styles.placeholder}>
          {selectedIcd ? selectedIcd.label : t("newCase.icdPlaceholder")}
        </Text>
      </TouchableOpacity>
      {icdOpen && (
        <View style={styles.icdList}>
          {ICD11_CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat.code}
              style={[styles.icdRow, icdCode === cat.code && styles.icdRowActive]}
              onPress={() => {
                setIcdCode(cat.code);
                setIcdOpen(false);
              }}
            >
              <Text
                style={[
                  styles.icdRowText,
                  icdCode === cat.code && styles.icdRowTextActive,
                ]}
              >
                {cat.code} · {cat.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <Text style={styles.label}>{t("newCase.caseTypeLabel")}</Text>
      <View style={styles.chipRow}>
        <TouchableOpacity
          style={[styles.chip, caseCategory === "cold" && styles.chipActive]}
          onPress={() => setCaseCategory("cold")}
        >
          <Text style={[styles.chipText, caseCategory === "cold" && styles.chipTextActive]}>
            {t("newCase.cold")}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.chip, caseCategory === "er" && styles.chipActive]}
          onPress={() => setCaseCategory("er")}
        >
          <Text style={[styles.chipText, caseCategory === "er" && styles.chipTextActive]}>
            {t("newCase.emergency")}
          </Text>
        </TouchableOpacity>
      </View>
      {caseCategory === "er" && (
        <Text style={styles.erWarning}>{t("newCase.erWarning")}</Text>
      )}

      <Text style={styles.label}>{t("newCase.urgencyLabel")}</Text>
      <View style={styles.chipRow}>
        {URGENCY_VALUES.map((val) => (
          <TouchableOpacity
            key={val}
            style={[styles.chip, urgency === val && styles.chipActive]}
            onPress={() => setUrgency(val)}
          >
            <Text style={[styles.chipText, urgency === val && styles.chipTextActive]}>
              {t(`newCase.urgency.${val}`)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>{t("newCase.describe")}</Text>
      <TextInput
        style={[styles.input, styles.textarea]}
        placeholder={t("newCase.describePlaceholder")}
        value={description}
        onChangeText={setDescription}
        multiline
        numberOfLines={5}
        textAlignVertical="top"
      />

      <Text style={styles.label}>{t("newCase.emirate")}</Text>
      <TouchableOpacity style={styles.input} onPress={() => setLocationOpen((v) => !v)}>
        <Text style={selectedEmirate ? styles.inputText : styles.placeholder}>
          {selectedEmirate ? selectedEmirate.label : t("newCase.emiratePlaceholder")}
        </Text>
      </TouchableOpacity>
      {locationOpen && (
        <View style={styles.icdList}>
          {EMIRATES.map((e) => (
            <TouchableOpacity
              key={e.value}
              style={[styles.icdRow, location === e.value && styles.icdRowActive]}
              onPress={() => {
                setLocation(e.value);
                setLocationOpen(false);
              }}
            >
              <Text style={[styles.icdRowText, location === e.value && styles.icdRowTextActive]}>
                {e.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <Text style={styles.label}>{t("newCase.paymentLabel")}</Text>
      <View style={styles.chipRow}>
        {PAYMENT_VALUES.map((val) => (
          <TouchableOpacity
            key={val}
            style={[styles.chip, paymentType === val && styles.chipActive]}
            onPress={() => setPaymentType(val)}
          >
            <Text style={[styles.chipText, paymentType === val && styles.chipTextActive]}>
              {t(`newCase.payment.${val}`)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {needsAffordability && (
        <>
          <Text style={styles.label}>{t("newCase.financial")}</Text>
          {AFFORDABILITY_VALUES.map((val) => (
            <TouchableOpacity
              key={val}
              style={[styles.radioRow, affordability === val && styles.radioRowActive]}
              onPress={() => setAffordability(val)}
            >
              <View style={[styles.radioDot, affordability === val && styles.radioDotActive]} />
              <Text style={styles.radioText}>{t(`newCase.affordability.${val}`)}</Text>
            </TouchableOpacity>
          ))}
          {affordability !== "full" && (
            <Text style={styles.charityNote}>{t("newCase.charityNote")}</Text>
          )}
        </>
      )}

      <TouchableOpacity
        style={styles.consentRow}
        onPress={() => setConsent((v) => !v)}
        activeOpacity={0.7}
      >
        <View style={[styles.checkbox, consent && styles.checkboxChecked]}>
          {consent && <Text style={styles.checkboxTick}>✓</Text>}
        </View>
        <Text style={styles.consentText}>{t("newCase.consent")}</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
        onPress={submit}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.submitText}>{t("newCase.submit")}</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f8fafc" },
  content: { padding: 16, paddingBottom: 48 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: "#f8fafc" },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 16 },
  backBtn: { padding: 4 },
  heading: { fontSize: 20, fontWeight: "700", color: "#0f172a" },
  label: { fontSize: 13, fontWeight: "600", color: "#475569", marginTop: 16, marginBottom: 6 },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: "#0f172a",
  },
  inputText: { fontSize: 15, color: "#0f172a" },
  placeholder: { fontSize: 15, color: "#94a3b8" },
  textarea: { minHeight: 110 },
  icdList: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 10,
    marginTop: 6,
    overflow: "hidden",
  },
  icdRow: { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#f1f5f9" },
  icdRowActive: { backgroundColor: "#eff6ff" },
  icdRowText: { fontSize: 13, color: "#334155" },
  icdRowTextActive: { color: "#1d4ed8", fontWeight: "600" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#fff",
  },
  chipActive: { backgroundColor: "#1d4ed8", borderColor: "#1d4ed8" },
  chipText: { fontSize: 13, fontWeight: "600", color: "#475569" },
  chipTextActive: { color: "#fff" },
  erWarning: {
    marginTop: 8,
    fontSize: 12,
    color: "#b91c1c",
    backgroundColor: "#fef2f2",
    borderRadius: 8,
    padding: 10,
  },
  radioRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 8,
  },
  radioRowActive: { borderColor: "#1d4ed8", backgroundColor: "#eff6ff" },
  radioDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: "#cbd5e1" },
  radioDotActive: { borderColor: "#1d4ed8", backgroundColor: "#1d4ed8" },
  radioText: { fontSize: 14, color: "#334155", flex: 1 },
  charityNote: {
    fontSize: 12,
    color: "#9d174d",
    backgroundColor: "#fdf2f8",
    borderRadius: 8,
    padding: 10,
    marginBottom: 4,
  },
  consentRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginTop: 20,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#cbd5e1",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkboxChecked: { backgroundColor: "#1d4ed8", borderColor: "#1d4ed8" },
  checkboxTick: { color: "#fff", fontSize: 14, fontWeight: "800", lineHeight: 16 },
  consentText: { flex: 1, fontSize: 13, color: "#475569", lineHeight: 19 },
  submitBtn: {
    backgroundColor: "#1d4ed8",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 24,
  },
  submitBtnDisabled: { opacity: 0.6 },
  submitText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  successTitle: { fontSize: 20, fontWeight: "700", color: "#0f172a", marginTop: 16 },
  successNote: { fontSize: 14, color: "#64748b", marginTop: 6, textAlign: "center" },
});
