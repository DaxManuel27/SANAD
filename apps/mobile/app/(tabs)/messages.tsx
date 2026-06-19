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
import { supabase } from "@/lib/supabase";
import { listMessages } from "@/lib/messages";
import { useT } from "@/lib/i18n";
import type { Message } from "@sanad/types";

export default function MessagesTab() {
  const { t } = useT();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchMessages = async () => {
    try {
      // Read through the gateway so encrypted content is decrypted.
      const data = await listMessages({ inbox: true, limit: 30 });
      setMessages(data as Message[]);
    } catch (e) {
      console.warn("fetchMessages error:", (e as Error)?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const markRead = async (messageId: string) => {
    await supabase.from("messages").update({ is_read: true }).eq("id", messageId);
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, is_read: true } : m))
    );
  };

  useEffect(() => { fetchMessages(); }, []);

  const onRefresh = () => { setRefreshing(true); fetchMessages(); };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1d4ed8" />
      </View>
    );
  }

  const unreadCount = messages.filter((m) => !m.is_read).length;

  return (
    <FlatList
      style={styles.list}
      contentContainerStyle={messages.length === 0 ? styles.emptyContainer : styles.listContent}
      data={messages}
      keyExtractor={(item) => item.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      ListHeaderComponent={
        unreadCount > 0 ? (
          <Text style={styles.unreadBanner}>
            {unreadCount === 1 ? t("inbox.unreadOne") : t("inbox.unreadMany", { count: unreadCount })}
          </Text>
        ) : null
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{t("inbox.empty")}</Text>
          <Text style={styles.emptyNote}>{t("inbox.emptyNote")}</Text>
        </View>
      }
      renderItem={({ item }) => (
        <TouchableOpacity
          style={[styles.card, !item.is_read && styles.cardUnread]}
          onPress={() => markRead(item.id)}
        >
          <View style={styles.cardHeader}>
            <Text style={styles.from}>{item.from_name}</Text>
            <Text style={styles.date}>
              {new Date(item.created_at).toLocaleDateString("en-AE", {
                day: "numeric",
                month: "short",
              })}
            </Text>
          </View>
          {item.subject && <Text style={styles.subject}>{item.subject}</Text>}
          <Text style={styles.content} numberOfLines={2}>{item.content}</Text>
          {item.is_urgent && (
            <View style={styles.urgentBadge}>
              <Text style={styles.urgentText}>{t("inbox.urgent")}</Text>
            </View>
          )}
          {!item.is_read && <View style={styles.unreadDot} />}
        </TouchableOpacity>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: "#f8fafc" },
  listContent: { padding: 16, gap: 10 },
  emptyContainer: { flex: 1, justifyContent: "center", padding: 24 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center" },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: "#64748b", marginBottom: 8 },
  emptyNote: { fontSize: 14, color: "#94a3b8", textAlign: "center" },
  unreadBanner: {
    fontSize: 13,
    color: "#1d4ed8",
    fontWeight: "600",
    backgroundColor: "#eff6ff",
    padding: 10,
    borderRadius: 8,
    marginBottom: 8,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  cardUnread: { borderColor: "#bfdbfe", backgroundColor: "#f0f9ff" },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  from: { fontSize: 14, fontWeight: "700", color: "#0f172a" },
  date: { fontSize: 12, color: "#94a3b8" },
  subject: { fontSize: 13, fontWeight: "600", color: "#1e293b", marginBottom: 4 },
  content: { fontSize: 13, color: "#64748b", lineHeight: 18 },
  urgentBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#fef2f2",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 6,
  },
  urgentText: { fontSize: 11, color: "#dc2626", fontWeight: "700" },
  unreadDot: {
    position: "absolute",
    top: 14,
    right: 14,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#1d4ed8",
  },
});
