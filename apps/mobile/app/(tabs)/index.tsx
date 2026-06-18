import { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useT } from "@/lib/i18n";
import type { Case } from "@sanad/types";

const STATUS_COLORS: Record<string, string> = {
  pending: "#f59e0b",
  under_review: "#3b82f6",
  external_review: "#8b5cf6",
  active: "#10b981",
  completed: "#64748b",
  cancelled: "#ef4444",
};

export default function CasesTab() {
  const router = useRouter();
  const { t } = useT();
  const [cases, setCases] = useState<Case[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchCases = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from("cases")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    setCases(data || []);
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => { fetchCases(); }, []);

  const onRefresh = () => { setRefreshing(true); fetchCases(); };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1d4ed8" />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <TouchableOpacity
        style={styles.newCaseBtn}
        onPress={() => router.push("/cases/new" as any)}
      >
        <Text style={styles.newCaseText}>+ {t("cases.newCase")}</Text>
      </TouchableOpacity>
      <FlatList
      style={styles.list}
      contentContainerStyle={cases.length === 0 ? styles.emptyContainer : styles.listContent}
      data={cases}
      keyExtractor={(item) => item.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{t("cases.empty")}</Text>
          <Text style={styles.emptyNote}>{t("cases.emptyNote")}</Text>
        </View>
      }
      renderItem={({ item }) => (
        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push(`/cases/${item.id}` as any)}
        >
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
            <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[item.status] + "20" }]}>
              <Text style={[styles.statusText, { color: STATUS_COLORS[item.status] }]}>
                {t(`cases.status.${item.status}`)}
              </Text>
            </View>
          </View>
          {item.medical_condition && (
            <Text style={styles.condition}>{item.medical_condition}</Text>
          )}
          <View style={styles.cardFooter}>
            <Text style={styles.date}>
              {new Date(item.created_at).toLocaleDateString("en-AE", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </Text>
            {item.is_chronic && (
              <View style={styles.chronicBadge}>
                <Text style={styles.chronicText}>{t("caseDetail.chronicActive")}</Text>
              </View>
            )}
            {item.progress != null && (
              <Text style={styles.progress}>{item.progress}%</Text>
            )}
          </View>
          {item.progress != null && (
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, { width: `${item.progress}%` }]} />
            </View>
          )}
        </TouchableOpacity>
      )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f8fafc" },
  newCaseBtn: {
    margin: 16,
    marginBottom: 0,
    backgroundColor: "#1d4ed8",
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
  },
  newCaseText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  list: { flex: 1, backgroundColor: "#f8fafc" },
  listContent: { padding: 16, gap: 12 },
  emptyContainer: { flex: 1, justifyContent: "center", padding: 24 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center" },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: "#64748b", marginBottom: 8 },
  emptyNote: { fontSize: 14, color: "#94a3b8", textAlign: "center" },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 6 },
  cardTitle: { flex: 1, fontSize: 16, fontWeight: "700", color: "#0f172a" },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, flexShrink: 0 },
  statusText: { fontSize: 11, fontWeight: "700" },
  condition: { fontSize: 13, color: "#64748b", marginBottom: 8 },
  cardFooter: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  date: { fontSize: 12, color: "#94a3b8" },
  chronicBadge: { backgroundColor: "#fff7ed", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  chronicText: { fontSize: 11, color: "#c2410c", fontWeight: "600" },
  progress: { fontSize: 12, color: "#3b82f6", marginLeft: "auto" },
  progressBar: { height: 4, backgroundColor: "#e2e8f0", borderRadius: 2, marginTop: 8 },
  progressFill: { height: 4, backgroundColor: "#3b82f6", borderRadius: 2 },
});
