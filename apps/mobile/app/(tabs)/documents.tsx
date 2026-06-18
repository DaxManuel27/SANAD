import { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Linking,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { Camera, FileText, ImageIcon, Upload } from "lucide-react-native";
import { supabase, signedUrl } from "@/lib/supabase";
import { useT } from "@/lib/i18n";

// Mirrors app/api/documents/upload/route.ts (web): same bucket, path scheme,
// size cap and allowed types. Mobile uploads directly via the Supabase client
// because the web API route is cookie-authenticated.
const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
];

type Doc = {
  id: string;
  file_name: string | null;
  file_type: string | null;
  file_url: string;
  document_type: string | null;
  created_at: string;
};

export default function DocumentsTab() {
  const { t } = useT();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState(false);

  const fetchDocs = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase
      .from("documents")
      .select("id, file_name, file_type, file_url, document_type, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    setDocs((data as Doc[]) || []);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { fetchDocs(); }, [fetchDocs]);

  const uploadAsset = async (uri: string, name: string, mimeType: string) => {
    if (!ALLOWED_TYPES.includes(mimeType)) {
      Alert.alert(t("documents.notSupported"), t("documents.notSupportedNote"));
      return;
    }
    setUploading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Please log in again.");

      const res = await fetch(uri);
      const arrayBuffer = await res.arrayBuffer();
      if (arrayBuffer.byteLength > MAX_SIZE_BYTES) {
        throw new Error("File exceeds the 10 MB limit.");
      }

      const ext = name.split(".").pop() || "bin";
      const storagePath = `${user.id}/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2)}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("documents")
        .upload(storagePath, arrayBuffer, { contentType: mimeType, upsert: false });
      if (uploadError) throw uploadError;

      // Store the object PATH; bucket is private, links are signed on demand.
      const { error: dbError } = await supabase.from("documents").insert({
        user_id: user.id,
        file_url: storagePath,
        file_name: name,
        file_type: mimeType,
        file_size: arrayBuffer.byteLength,
        document_type: mimeType === "application/pdf" ? "medical_report" : "diagnostic_image",
      });
      if (dbError) throw dbError;

      fetchDocs();
    } catch (err: any) {
      Alert.alert(t("documents.uploadFailed"), err.message || t("common.retry"));
    } finally {
      setUploading(false);
    }
  };

  const pickFromCamera = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(t("chat.permissionNeeded"), t("chat.cameraPermission"));
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    const asset = result.assets?.[0];
    if (!result.canceled && asset) {
      await uploadAsset(asset.uri, asset.fileName || `photo-${Date.now()}.jpg`, asset.mimeType || "image/jpeg");
    }
  };

  const pickFromLibrary = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
    const asset = result.assets?.[0];
    if (!result.canceled && asset) {
      await uploadAsset(asset.uri, asset.fileName || `image-${Date.now()}.jpg`, asset.mimeType || "image/jpeg");
    }
  };

  const pickDocument = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ALLOWED_TYPES,
      copyToCacheDirectory: true,
    });
    const asset = result.assets?.[0];
    if (!result.canceled && asset) {
      await uploadAsset(asset.uri, asset.name, asset.mimeType || "application/pdf");
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1d4ed8" />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.actions}>
        <TouchableOpacity style={styles.actionBtn} onPress={pickFromCamera} disabled={uploading}>
          <Camera color="#1d4ed8" size={20} />
          <Text style={styles.actionText}>{t("documents.camera")}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={pickFromLibrary} disabled={uploading}>
          <ImageIcon color="#1d4ed8" size={20} />
          <Text style={styles.actionText}>{t("documents.photos")}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={pickDocument} disabled={uploading}>
          <Upload color="#1d4ed8" size={20} />
          <Text style={styles.actionText}>{t("documents.pdfFile")}</Text>
        </TouchableOpacity>
      </View>

      {uploading && (
        <View style={styles.uploadingBanner}>
          <ActivityIndicator size="small" color="#1d4ed8" />
          <Text style={styles.uploadingText}>{t("documents.uploading")}</Text>
        </View>
      )}

      <FlatList
        style={styles.list}
        contentContainerStyle={docs.length === 0 ? styles.emptyContainer : styles.listContent}
        data={docs}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); fetchDocs(); }}
          />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <FileText color="#cbd5e1" size={40} />
            <Text style={styles.emptyTitle}>{t("documents.empty")}</Text>
            <Text style={styles.emptyNote}>{t("documents.emptyNote")}</Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={async () => {
              const url = await signedUrl("documents", item.file_url);
              if (url) Linking.openURL(url);
            }}
          >
            <FileText color="#1d4ed8" size={22} />
            <View style={styles.cardBody}>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {item.file_name || "Document"}
              </Text>
              <Text style={styles.cardMeta}>
                {(item.document_type || "document").replace(/_/g, " ")} ·{" "}
                {new Date(item.created_at).toLocaleDateString("en-AE", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f8fafc" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  actions: { flexDirection: "row", gap: 10, padding: 16, paddingBottom: 8 },
  actionBtn: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    paddingVertical: 12,
  },
  actionText: { fontSize: 12, fontWeight: "600", color: "#1d4ed8" },
  uploadingBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 4,
    backgroundColor: "#eff6ff",
    borderRadius: 8,
    padding: 10,
  },
  uploadingText: { fontSize: 13, color: "#1d4ed8", fontWeight: "600" },
  list: { flex: 1 },
  listContent: { padding: 16, gap: 10 },
  emptyContainer: { flex: 1, justifyContent: "center", padding: 24 },
  empty: { alignItems: "center", gap: 8 },
  emptyTitle: { fontSize: 17, fontWeight: "700", color: "#64748b" },
  emptyNote: { fontSize: 13, color: "#94a3b8", textAlign: "center" },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  cardBody: { flex: 1, minWidth: 0 },
  cardTitle: { fontSize: 14, fontWeight: "600", color: "#0f172a" },
  cardMeta: { fontSize: 12, color: "#94a3b8", marginTop: 2, textTransform: "capitalize" },
});
