import { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  SectionList,
  TouchableOpacity,
  Linking,
} from "react-native";
import { supabase } from "@/lib/supabase";
import { useT } from "@/lib/i18n";
import type { Prescription, LabSchedule } from "@sanad/types";

type Section = {
  title: string;
  data: (Prescription | LabSchedule)[];
  type: "prescriptions" | "labs";
};

const DELIVERY_BG: Record<string, string> = {
  pending: "#f1f5f9",
  dispatched: "#dbeafe",
  delivered: "#dcfce7",
  failed: "#fee2e2",
};
const DELIVERY_FG: Record<string, string> = {
  pending: "#475569",
  dispatched: "#1d4ed8",
  delivered: "#15803d",
  failed: "#dc2626",
};

type DeliveryStatus = "pending" | "dispatched" | "delivered" | "failed";

export default function MedicationsTab() {
  const { t } = useT();
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [labs, setLabs] = useState<LabSchedule[]>([]);
  const [deliveries, setDeliveries] = useState<Record<string, DeliveryStatus>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Get all patient case IDs first
    const { data: cases } = await supabase
      .from("cases")
      .select("id")
      .eq("user_id", user.id)
      .eq("is_chronic", true);

    const caseIds = (cases || []).map((c) => c.id);

    if (caseIds.length > 0) {
      const [{ data: rxData }, { data: labData }] = await Promise.all([
        supabase
          .from("prescriptions")
          .select("*")
          .in("case_id", caseIds)
          .eq("is_active", true)
          .order("next_due_at", { ascending: true }),
        supabase
          .from("lab_schedules")
          .select("*")
          .in("case_id", caseIds)
          .neq("status", "cancelled")
          .order("due_date", { ascending: true }),
      ]);
      setPrescriptions(rxData || []);
      setLabs(labData || []);

      // Latest home-delivery status per prescription (C.6).
      const rxIds = (rxData || []).map((r) => r.id);
      if (rxIds.length > 0) {
        const { data: delData } = await supabase
          .from("prescription_deliveries")
          .select("prescription_id, status, created_at")
          .in("prescription_id", rxIds)
          .order("created_at", { ascending: false });
        const map: Record<string, DeliveryStatus> = {};
        for (const d of delData || []) {
          if (!map[d.prescription_id]) map[d.prescription_id] = d.status as DeliveryStatus;
        }
        setDeliveries(map);
      } else {
        setDeliveries({});
      }
    } else {
      setPrescriptions([]);
      setLabs([]);
      setDeliveries({});
    }

    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => { fetchData(); }, []);

  const onRefresh = () => { setRefreshing(true); fetchData(); };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1d4ed8" />
      </View>
    );
  }

  if (prescriptions.length === 0 && labs.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>{t("meds.empty")}</Text>
        <Text style={styles.emptyNote}>{t("meds.emptyNote")}</Text>
      </View>
    );
  }

  const sections: Section[] = [];
  if (prescriptions.length > 0) {
    sections.push({ title: t("meds.medications"), data: prescriptions, type: "prescriptions" });
  }
  if (labs.length > 0) {
    sections.push({ title: t("meds.labTests"), data: labs, type: "labs" });
  }

  return (
    <SectionList
      style={styles.list}
      contentContainerStyle={styles.listContent}
      sections={sections}
      keyExtractor={(item) => item.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      renderSectionHeader={({ section }) => (
        <Text style={styles.sectionHeader}>{section.title}</Text>
      )}
      renderItem={({ item, section }) => {
        if ((section as Section).type === "prescriptions") {
          const rx = item as Prescription;
          const nextDue = rx.next_due_at ? new Date(rx.next_due_at) : null;
          const daysLeft = nextDue
            ? Math.ceil((nextDue.getTime() - Date.now()) / 86400000)
            : null;
          const urgencyColor =
            daysLeft == null ? "#64748b"
            : daysLeft <= 0 ? "#dc2626"
            : daysLeft <= 3 ? "#d97706"
            : "#16a34a";
          const bgColor =
            daysLeft == null ? "#f8fafc"
            : daysLeft <= 0 ? "#fef2f2"
            : daysLeft <= 3 ? "#fffbeb"
            : "#f0fdf4";

          return (
            <View style={[styles.card, { backgroundColor: bgColor }]}>
              <View style={styles.cardRow}>
                <View style={styles.cardLeft}>
                  <Text style={styles.cardTitle}>{rx.medication}</Text>
                  <Text style={styles.cardSub}>{rx.dosage}</Text>
                  {rx.instructions && <Text style={styles.cardNote}>{rx.instructions}</Text>}
                  <Text style={styles.refillInterval}>{t("meds.everyDays", { days: rx.refill_frequency_days })}</Text>
                  {deliveries[rx.id] && (
                    <View style={[styles.deliveryPill, { backgroundColor: DELIVERY_BG[deliveries[rx.id]] }]}>
                      <Text style={[styles.deliveryText, { color: DELIVERY_FG[deliveries[rx.id]] }]}>
                        {t(`meds.delivery.${deliveries[rx.id]}`)}
                      </Text>
                    </View>
                  )}
                </View>
                <View style={styles.cardRight}>
                  {daysLeft != null && (
                    <Text style={[styles.dueText, { color: urgencyColor }]}>
                      {daysLeft <= 0 ? t("meds.overdue") : daysLeft === 1 ? t("meds.tomorrow") : `${daysLeft}d`}
                    </Text>
                  )}
                  <Text style={[styles.dueLabel, { color: urgencyColor }]}>
                    {daysLeft != null && daysLeft > 0 ? t("meds.untilRefill") : t("meds.refill")}
                  </Text>
                </View>
              </View>
            </View>
          );
        }

        const lab = item as LabSchedule;
        const isPast = new Date(lab.due_date) < new Date();
        const bgColor =
          lab.status === "completed" ? "#f0fdf4"
          : lab.status === "overdue" || isPast ? "#fef2f2"
          : "#f0f9ff";

        return (
          <View style={[styles.card, { backgroundColor: bgColor }]}>
            <View style={styles.cardRow}>
              <View style={styles.cardLeft}>
                <Text style={styles.cardTitle}>{lab.test_type}</Text>
                {lab.notes && <Text style={styles.cardNote}>{lab.notes}</Text>}
                {lab.results_url && (
                  <TouchableOpacity onPress={() => Linking.openURL(lab.results_url!)}>
                    <Text style={styles.resultsLink}>{t("meds.viewResults")}</Text>
                  </TouchableOpacity>
                )}
              </View>
              <View style={styles.cardRight}>
                <Text style={styles.dueDate}>{lab.due_date}</Text>
                <View style={[
                  styles.statusPill,
                  { backgroundColor:
                    lab.status === "completed" ? "#dcfce7"
                    : lab.status === "overdue" ? "#fee2e2"
                    : "#dbeafe" }
                ]}>
                  <Text style={[
                    styles.statusPillText,
                    { color:
                      lab.status === "completed" ? "#15803d"
                      : lab.status === "overdue" ? "#dc2626"
                      : "#1d4ed8" }
                  ]}>
                    {lab.status}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: "#f8fafc" },
  listContent: { padding: 16, gap: 10 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { flex: 1, justifyContent: "center", alignItems: "center", padding: 32 },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: "#64748b", marginBottom: 8, textAlign: "center" },
  emptyNote: { fontSize: 14, color: "#94a3b8", textAlign: "center", lineHeight: 20 },
  sectionHeader: {
    fontSize: 13,
    fontWeight: "700",
    color: "#64748b",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginTop: 8,
    marginBottom: 4,
  },
  card: {
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  cardRow: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  cardLeft: { flex: 1, gap: 3 },
  cardRight: { alignItems: "flex-end", gap: 2 },
  cardTitle: { fontSize: 15, fontWeight: "700", color: "#0f172a" },
  cardSub: { fontSize: 13, color: "#475569" },
  cardNote: { fontSize: 12, color: "#94a3b8" },
  refillInterval: { fontSize: 11, color: "#64748b", marginTop: 2 },
  deliveryPill: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginTop: 6,
  },
  deliveryText: { fontSize: 11, fontWeight: "700" },
  dueText: { fontSize: 22, fontWeight: "800" },
  dueLabel: { fontSize: 11, fontWeight: "500" },
  dueDate: { fontSize: 13, color: "#475569", fontWeight: "600" },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, marginTop: 4 },
  statusPillText: { fontSize: 11, fontWeight: "700", textTransform: "capitalize" },
  resultsLink: { fontSize: 13, color: "#1d4ed8", fontWeight: "600", marginTop: 4 },
});
