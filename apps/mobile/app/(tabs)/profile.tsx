import { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
  TextInput,
} from "react-native";
import { useRouter } from "expo-router";
import { Check, Pencil } from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { unregisterPush } from "@/lib/push";
import { useT, type Locale } from "@/lib/i18n";
import type { Profile } from "@sanad/types";

const LANGUAGES: { value: Locale; label: string }[] = [
  { value: "en", label: "English" },
  { value: "ar", label: "العربية" },
];

export default function ProfileTab() {
  const router = useRouter();
  const { t, locale, setLocale } = useT();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);

  // Edit state
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  const fetchProfile = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();
    setProfile(data);
    setFullName(data?.full_name || "");
    setPhone(data?.phone || "");
    setLoading(false);
  };

  useEffect(() => { fetchProfile(); }, []);

  const saveProfile = async () => {
    if (!profile) return;
    if (!fullName.trim()) {
      Alert.alert(t("profile.nameRequired"), t("profile.nameRequiredNote"));
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: fullName.trim(), phone: phone.trim(), updated_at: new Date().toISOString() })
      .eq("id", profile.id);
    setSaving(false);
    if (error) {
      Alert.alert(t("profile.couldNotSave"), error.message);
      return;
    }
    setProfile({ ...profile, full_name: fullName.trim(), phone: phone.trim() });
    setEditing(false);
  };

  const setLanguage = async (lang: Locale) => {
    if (lang === locale) return;
    await setLocale(lang); // switches app strings + RTL
    if (profile) {
      setProfile({ ...profile, preferred_language: lang });
      await supabase.from("profiles").update({ preferred_language: lang }).eq("id", profile.id);
    }
  };

  const handleSignOut = () => {
    Alert.alert(t("profile.signOut"), t("profile.signOutConfirm"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("profile.signOut"),
        style: "destructive",
        onPress: async () => {
          setSigningOut(true);
          await unregisterPush();
          await supabase.auth.signOut();
          router.replace("/(auth)/login");
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1d4ed8" />
      </View>
    );
  }

  const initials = profile?.full_name
    ? profile.full_name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()
    : "?";

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <View style={styles.avatarContainer}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <Text style={styles.name}>{profile?.full_name || "Patient"}</Text>
        <View style={styles.rolePill}>
          <Text style={styles.roleText}>{profile?.role || "patient"}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{t("profile.accountInfo")}</Text>
          {!editing && (
            <TouchableOpacity style={styles.editBtn} onPress={() => setEditing(true)}>
              <Pencil color="#1d4ed8" size={14} />
              <Text style={styles.editBtnText}>{t("profile.edit")}</Text>
            </TouchableOpacity>
          )}
        </View>

        {editing ? (
          <>
            <Text style={styles.fieldLabel}>{t("profile.fullName")}</Text>
            <TextInput
              style={styles.input}
              value={fullName}
              onChangeText={setFullName}
              placeholderTextColor="#94a3b8"
            />
            <Text style={styles.fieldLabel}>{t("profile.phone")}</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="+971 50 123 4567"
              placeholderTextColor="#94a3b8"
              keyboardType="phone-pad"
            />
            <View style={styles.editActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => {
                  setFullName(profile?.full_name || "");
                  setPhone(profile?.phone || "");
                  setEditing(false);
                }}
                disabled={saving}
              >
                <Text style={styles.cancelText}>{t("common.cancel")}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={saveProfile} disabled={saving}>
                {saving ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.saveText}>{t("common.save")}</Text>
                )}
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <>
            <InfoRow label={t("profile.phone")} value={profile?.phone} />
            <InfoRow label={t("profile.emirate")} value={profile?.emirate} />
            <InfoRow label={t("profile.cityArea")} value={profile?.city_area} />
            <InfoRow label={t("profile.nationality")} value={profile?.nationality} />
          </>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t("profile.language")}</Text>
        <View style={styles.langRow}>
          {LANGUAGES.map((l) => {
            const active = locale === l.value;
            return (
              <TouchableOpacity
                key={l.value}
                style={[styles.langChip, active && styles.langChipActive]}
                onPress={() => setLanguage(l.value)}
              >
                {active && <Check color="#fff" size={14} />}
                <Text style={[styles.langText, active && styles.langTextActive]}>{l.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t("profile.about")}</Text>
        <Text style={styles.aboutText}>{t("profile.aboutText")}</Text>
        <Text style={styles.aboutNote}>{t("profile.aboutNote")}</Text>
      </View>

      <TouchableOpacity
        style={[styles.signOutBtn, signingOut && styles.signOutDisabled]}
        onPress={handleSignOut}
        disabled={signingOut}
      >
        <Text style={styles.signOutText}>
          {signingOut ? t("profile.signingOut") : t("profile.signOut")}
        </Text>
      </TouchableOpacity>

      <Text style={styles.version}>SANAD v1.0 · health.sanad.app</Text>
    </ScrollView>
  );
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: "#f8fafc" },
  content: { padding: 24, gap: 20 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  avatarContainer: { alignItems: "center", paddingVertical: 8, gap: 8 },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#1d4ed8",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 30, fontWeight: "800", color: "#fff" },
  name: { fontSize: 22, fontWeight: "800", color: "#0f172a" },
  rolePill: {
    backgroundColor: "#eff6ff",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  roleText: { fontSize: 13, fontWeight: "700", color: "#1d4ed8", textTransform: "capitalize" },
  section: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 12,
  },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#64748b",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  editBtn: { flexDirection: "row", alignItems: "center", gap: 4 },
  editBtnText: { fontSize: 13, fontWeight: "700", color: "#1d4ed8" },
  fieldLabel: { fontSize: 13, fontWeight: "600", color: "#475569" },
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
  editActions: { flexDirection: "row", gap: 10, marginTop: 4 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
  },
  cancelText: { fontSize: 15, fontWeight: "700", color: "#64748b" },
  saveBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: "#1d4ed8",
    alignItems: "center",
  },
  saveText: { fontSize: 15, fontWeight: "700", color: "#fff" },
  langRow: { flexDirection: "row", gap: 10 },
  langChip: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  langChipActive: { backgroundColor: "#1d4ed8", borderColor: "#1d4ed8" },
  langText: { fontSize: 15, fontWeight: "600", color: "#475569" },
  langTextActive: { color: "#fff" },
  infoRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  infoLabel: { fontSize: 14, color: "#64748b" },
  infoValue: { fontSize: 14, fontWeight: "600", color: "#0f172a" },
  aboutText: { fontSize: 14, color: "#475569", lineHeight: 21 },
  aboutNote: { fontSize: 13, color: "#94a3b8", lineHeight: 19 },
  signOutBtn: {
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fca5a5",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  signOutDisabled: { opacity: 0.6 },
  signOutText: { fontSize: 15, fontWeight: "700", color: "#dc2626" },
  version: { fontSize: 12, color: "#94a3b8", textAlign: "center", paddingBottom: 8 },
});
