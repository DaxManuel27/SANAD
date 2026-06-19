import { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { listMessages } from "@/lib/messages";
import { useT } from "@/lib/i18n";

type CaseData = {
  id: string;
  title: string;
  status: string;
  medical_condition?: string;
  detailed_description?: string;
  case_type?: string;
  urgency_level?: string;
  payment_type?: string;
  progress?: number;
  next_step?: string;
  assigned_doctor_name?: string;
  is_chronic?: boolean;
  created_at: string;
  updated_at?: string;
};

type Review = {
  review_type: string;
  notes?: string;
  created_at: string;
};

type Message = {
  from_name: string;
  subject?: string;
  content: string;
  created_at: string;
};

const STATUS_COLORS: Record<string, string> = {
  pending: "#f59e0b",
  under_review: "#3b82f6",
  external_review: "#8b5cf6",
  active: "#10b981",
  completed: "#64748b",
  cancelled: "#ef4444",
};

export default function CaseDetailScreen() {
  const router = useRouter();
  const { t } = useT();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [caseData, setCaseData] = useState<CaseData | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const fetchAll = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.replace("/(auth)/login"); return; }

    const { data: caseRow } = await supabase
      .from("cases")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (!caseRow) { setNotFound(true); setLoading(false); return; }
    setCaseData(caseRow);

    const [{ data: reviewRows }, msgRows] = await Promise.all([
      supabase
        .from("case_reviews")
        .select("review_type, notes, created_at")
        .eq("case_id", id)
        .order("created_at", { ascending: true }),
      // Read through the gateway so encrypted content is decrypted.
      listMessages({
        caseId: id,
        limit: 10,
        select: "from_name, subject, content, created_at",
      }),
    ]);

    setReviews(reviewRows || []);
    setMessages(msgRows || []);
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => { fetchAll(); }, [id]);

  const onRefresh = () => { setRefreshing(true); fetchAll(); };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1d4ed8" />
      </View>
    );
  }

  if (notFound || !caseData) {
    return (
      <View style={styles.center}>
        <Text style={styles.notFoundTitle}>{t("caseDetail.notFound")}</Text>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.backLink}>← {t("common.back")}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const statusColor = STATUS_COLORS[caseData.status] ?? "#64748b";
  const statusLabel = t(`cases.status.${caseData.status}`);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Header */}
      <View style={styles.headerCard}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Text style={styles.backBtnText}>← {t("caseDetail.backToCases")}</Text>
          </TouchableOpacity>
          <View style={[styles.statusPill, { backgroundColor: statusColor + "20" }]}>
            <Text style={[styles.statusPillText, { color: statusColor }]}>{statusLabel}</Text>
          </View>
        </View>
        <Text style={styles.caseTitle}>{caseData.title}</Text>
        <Text style={styles.caseId}>#{caseData.id.slice(0, 8).toUpperCase()}</Text>

        {caseData.is_chronic && (
          <View style={styles.chronicBadge}>
            <Text style={styles.chronicText}>{t("caseDetail.chronicActive")}</Text>
          </View>
        )}
      </View>

      {/* Progress */}
      {caseData.progress != null && (
        <View style={styles.card}>
          <SectionTitle>{t("caseDetail.treatmentProgress")}</SectionTitle>
          <View style={styles.progressRow}>
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, { width: `${caseData.progress}%` as any }]} />
            </View>
            <Text style={styles.progressPct}>{caseData.progress}%</Text>
          </View>
          {caseData.next_step && (
            <Text style={styles.nextStep}>{t("caseDetail.next")}: {caseData.next_step}</Text>
          )}
        </View>
      )}

      {/* Case Overview */}
      <View style={styles.card}>
        <SectionTitle>{t("caseDetail.caseOverview")}</SectionTitle>
        <InfoGrid>
          <InfoRow label={t("caseDetail.submitted")} value={new Date(caseData.created_at).toLocaleDateString("en-AE")} />
          <InfoRow label={t("caseDetail.lastUpdate")} value={new Date(caseData.updated_at ?? caseData.created_at).toLocaleDateString("en-AE")} />
          <InfoRow label={t("caseDetail.assignedDoctor")} value={caseData.assigned_doctor_name || t("caseDetail.pendingAssignment")} />
          <InfoRow label={t("caseDetail.urgency")} value={caseData.urgency_level || "-"} />
          {caseData.medical_condition && <InfoRow label={t("caseDetail.condition")} value={caseData.medical_condition} />}
          {caseData.case_type && <InfoRow label={t("caseDetail.caseType")} value={caseData.case_type} />}
          {caseData.payment_type && <InfoRow label={t("caseDetail.payment")} value={caseData.payment_type.replace(/_/g, " ")} />}
        </InfoGrid>
        {caseData.detailed_description && (
          <View style={styles.descriptionBox}>
            <Text style={styles.descriptionLabel}>{t("caseDetail.description")}</Text>
            <Text style={styles.descriptionText}>{caseData.detailed_description}</Text>
          </View>
        )}
      </View>

      {/* Timeline */}
      <View style={styles.card}>
        <SectionTitle>{t("caseDetail.timeline")}</SectionTitle>
        {reviews.length === 0 && (
          <Text style={styles.emptyNote}>{t("caseDetail.awaitingReview")}</Text>
        )}

        {/* Case submitted row */}
        <TimelineRow
          label={t("caseDetail.caseSubmitted")}
          date={new Date(caseData.created_at).toLocaleDateString("en-AE")}
          isLast={reviews.length === 0}
        />

        {reviews.map((review, i) => (
          <TimelineRow
            key={i}
            label={t(`caseDetail.reviewTypes.${review.review_type}`)}
            note={review.notes}
            date={new Date(review.created_at).toLocaleDateString("en-AE")}
            isLast={i === reviews.length - 1}
          />
        ))}
      </View>

      {/* Messages */}
      <View style={styles.card}>
        <SectionTitle>{t("caseDetail.communications")}</SectionTitle>
        <TouchableOpacity
          style={styles.chatBtn}
          onPress={() => router.push(`/cases/${id}/chat` as any)}
        >
          <Text style={styles.chatBtnText}>💬  {t("caseDetail.messageCareTeam")}</Text>
        </TouchableOpacity>
        {messages.length === 0 ? (
          <Text style={styles.emptyNote}>{t("caseDetail.noMessages")}</Text>
        ) : (
          messages.map((msg, i) => (
            <View key={i} style={styles.messageItem}>
              <View style={styles.messageHeader}>
                <Text style={styles.messageSender}>{msg.from_name}</Text>
                <Text style={styles.messageDate}>
                  {new Date(msg.created_at).toLocaleDateString("en-AE", { day: "numeric", month: "short" })}
                </Text>
              </View>
              {msg.subject && <Text style={styles.messageSubject}>{msg.subject}</Text>}
              <Text style={styles.messageContent}>{msg.content}</Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

function SectionTitle({ children }: { children: string }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

function InfoGrid({ children }: { children: React.ReactNode }) {
  return <View style={styles.infoGrid}>{children}</View>;
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function TimelineRow({
  label, note, date, isLast,
}: {
  label: string;
  note?: string;
  date: string;
  isLast: boolean;
}) {
  return (
    <View style={styles.timelineRow}>
      <View style={styles.timelineLeft}>
        <View style={styles.timelineDot} />
        {!isLast && <View style={styles.timelineLine} />}
      </View>
      <View style={styles.timelineContent}>
        <Text style={styles.timelineLabel}>{label}</Text>
        {note && <Text style={styles.timelineNote}>{note}</Text>}
        <Text style={styles.timelineDate}>{date}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: "#f8fafc" },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  notFoundTitle: { fontSize: 18, fontWeight: "700", color: "#64748b", marginBottom: 12 },
  backLink: { fontSize: 15, color: "#1d4ed8", fontWeight: "600" },

  headerCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 6,
  },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  backBtn: { paddingVertical: 4 },
  backBtnText: { fontSize: 14, color: "#1d4ed8", fontWeight: "600" },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  statusPillText: { fontSize: 12, fontWeight: "700" },
  caseTitle: { fontSize: 20, fontWeight: "800", color: "#0f172a" },
  caseId: { fontSize: 12, color: "#94a3b8", fontFamily: "monospace" },
  chronicBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#fff7ed",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 4,
  },
  chronicText: { fontSize: 12, color: "#c2410c", fontWeight: "700" },

  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 12,
  },
  apptCard: { borderColor: "#bfdbfe", backgroundColor: "#f0f9ff" },

  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#64748b",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  emptyNote: { fontSize: 13, color: "#94a3b8" },

  progressRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  progressBar: { flex: 1, height: 8, backgroundColor: "#e2e8f0", borderRadius: 4 },
  progressFill: { height: 8, backgroundColor: "#3b82f6", borderRadius: 4 },
  progressPct: { fontSize: 14, fontWeight: "700", color: "#3b82f6", width: 36, textAlign: "right" },
  nextStep: { fontSize: 13, color: "#64748b" },

  infoGrid: { gap: 8 },
  infoRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  infoLabel: { fontSize: 13, color: "#64748b", flex: 1 },
  infoValue: { fontSize: 13, fontWeight: "600", color: "#0f172a", flex: 1, textAlign: "right" },
  descriptionBox: { gap: 4, paddingTop: 4, borderTopWidth: 1, borderTopColor: "#f1f5f9" },
  descriptionLabel: { fontSize: 12, color: "#64748b", fontWeight: "600" },
  descriptionText: { fontSize: 14, color: "#334155", lineHeight: 20 },

  apptRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  apptDateBlock: {
    alignItems: "center",
    backgroundColor: "#eff6ff",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minWidth: 56,
  },
  apptDay: { fontSize: 24, fontWeight: "800", color: "#1d4ed8" },
  apptMonth: { fontSize: 12, color: "#3b82f6", fontWeight: "700", textTransform: "uppercase" },
  apptDetails: { flex: 1, gap: 3 },
  apptTime: { fontSize: 17, fontWeight: "700", color: "#0f172a" },
  apptType: { fontSize: 13, color: "#64748b", textTransform: "capitalize" },
  apptStatus: { fontSize: 12, color: "#94a3b8", textTransform: "capitalize" },

  timelineRow: { flexDirection: "row", gap: 12 },
  timelineLeft: { alignItems: "center", width: 16 },
  timelineDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: "#10b981", marginTop: 3 },
  timelineLine: { flex: 1, width: 2, backgroundColor: "#e2e8f0", marginTop: 4 },
  timelineContent: { flex: 1, paddingBottom: 16, gap: 2 },
  timelineLabel: { fontSize: 14, fontWeight: "700", color: "#0f172a" },
  timelineNote: { fontSize: 13, color: "#64748b", lineHeight: 18 },
  timelineDate: { fontSize: 12, color: "#94a3b8" },

  chatBtn: {
    backgroundColor: "#2563eb",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  chatBtnText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  messageItem: {
    padding: 12,
    backgroundColor: "#f8fafc",
    borderRadius: 10,
    gap: 4,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  messageHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  messageSender: { fontSize: 13, fontWeight: "700", color: "#0f172a" },
  messageDate: { fontSize: 11, color: "#94a3b8" },
  messageSubject: { fontSize: 12, fontWeight: "600", color: "#475569" },
  messageContent: { fontSize: 13, color: "#64748b", lineHeight: 18 },
});
