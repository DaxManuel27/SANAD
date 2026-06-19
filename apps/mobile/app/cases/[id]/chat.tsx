import { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Image,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Audio, Video, ResizeMode } from "expo-av";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import {
  ArrowLeft,
  Send,
  Paperclip,
  Camera,
  Mic,
  Square,
  X,
  FileText,
  Play,
  Pause,
  ShieldCheck,
} from "lucide-react-native";
import { supabase, signedUrl } from "@/lib/supabase";
import { sendMessage, listMessages } from "@/lib/messages";
import { useT } from "@/lib/i18n";

type ChatMessage = {
  id: string;
  content: string;
  from_name: string;
  from_user_id: string;
  attachment_urls: string[];
  message_type: string;
  created_at: string;
};

type Pending = { name: string; url: string };

const isImage = (u: string) => /\.(png|jpg|jpeg|gif|webp|heic)(\?|$)/i.test(u);
const isAudio = (u: string) => /\.(m4a|caf|wav|ogg|mp3|aac|webm)(\?|$)/i.test(u);
const isVideo = (u: string) => /\.(mp4|mov|avi|mkv|m4v)(\?|$)/i.test(u);

export default function CaseChatScreen() {
  const router = useRouter();
  const { t } = useT();
  const { id: caseId } = useLocalSearchParams<{ id: string }>();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string>("");
  const [userName, setUserName] = useState<string>("You");
  const [text, setText] = useState("");
  const [pending, setPending] = useState<Pending[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);

  const listRef = useRef<FlatList<ChatMessage>>(null);

  // Upload a file URI to chat-attachments and return its object path.
  // Bucket is private; the stored path is signed on demand when rendered.
  const uploadUri = async (uri: string, name: string, mime: string): Promise<Pending> => {
    const res = await fetch(uri);
    const arrayBuffer = await res.arrayBuffer();
    const path = `${caseId}/${Date.now()}-${name}`;
    const { error } = await supabase.storage
      .from("chat-attachments")
      .upload(path, arrayBuffer, { contentType: mime, upsert: false });
    if (error) throw error;
    return { name, url: path };
  };

  const initThread = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.replace("/(auth)/login"); return null; }
    setUserId(user.id);

    const { data: profile } = await supabase
      .from("profiles").select("full_name").eq("id", user.id).single();
    if (profile?.full_name) setUserName(profile.full_name);

    const { data: existing } = await supabase
      .from("message_threads").select("id").eq("case_id", caseId).maybeSingle();
    if (existing) { setThreadId(existing.id); return existing.id; }

    const { data: created } = await supabase
      .from("message_threads")
      .insert({ case_id: caseId, participants: [user.id] })
      .select("id").single();
    if (created) { setThreadId(created.id); return created.id; }
    return null;
  }, [caseId, router]);

  // Content is encrypted at rest; read through the gateway (which decrypts).
  const loadMessages = useCallback(async (tid: string) => {
    try {
      const data = await listMessages({
        threadId: tid,
        select: "id, content, from_name, from_user_id, attachment_urls, message_type, created_at",
      });
      setMessages(data as ChatMessage[]);
    } catch (e) {
      console.warn("loadMessages error:", (e as Error)?.message);
    }
  }, []);

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    initThread().then((tid) => {
      if (!tid) { setLoading(false); return; }
      loadMessages(tid).then(() => setLoading(false));
      channel = supabase
        .channel(`chat:${tid}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "messages", filter: `thread_id=eq.${tid}` },
          () => {
            // Realtime delivers ciphertext; re-fetch decrypted via the gateway.
            loadMessages(tid);
          }
        )
        .subscribe();
    });
    return () => { if (channel) supabase.removeChannel(channel); };
  }, [caseId, initThread, loadMessages]);

  useEffect(() => {
    if (messages.length) setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
  }, [messages]);

  const addAttachment = async (fn: () => Promise<Pending | null>) => {
    setUploading(true);
    try {
      const a = await fn();
      if (a) setPending((p) => [...p, a]);
    } catch (e: any) {
      Alert.alert(t("chat.uploadFailed"), e.message || t("common.retry"));
    } finally {
      setUploading(false);
    }
  };

  const pickMedia = () =>
    addAttachment(async () => {
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All,
        quality: 0.8,
      });
      const a = r.assets?.[0];
      if (r.canceled || !a) return null;
      const name = a.fileName || `${a.type || "image"}-${Date.now()}.${a.uri.split(".").pop() || "jpg"}`;
      return uploadUri(a.uri, name, a.mimeType || (a.type === "video" ? "video/mp4" : "image/jpeg"));
    });

  const captureMedia = () =>
    addAttachment(async () => {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") { Alert.alert(t("chat.permissionNeeded"), t("chat.cameraPermission")); return null; }
      const r = await ImagePicker.launchCameraAsync({ quality: 0.8 });
      const a = r.assets?.[0];
      if (r.canceled || !a) return null;
      return uploadUri(a.uri, a.fileName || `photo-${Date.now()}.jpg`, a.mimeType || "image/jpeg");
    });

  const pickFile = () =>
    addAttachment(async () => {
      const r = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      const a = r.assets?.[0];
      if (r.canceled || !a) return null;
      return uploadUri(a.uri, a.name, a.mimeType || "application/octet-stream");
    });

  const startRecording = async () => {
    try {
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) { Alert.alert(t("chat.permissionNeeded"), t("chat.micPermission")); return; }
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording: rec } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(rec);
    } catch (e: any) {
      Alert.alert("Recording failed", e.message || "Please try again.");
    }
  };

  const stopRecording = async () => {
    if (!recording) return;
    setRecording(null);
    await recording.stopAndUnloadAsync();
    await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
    const uri = recording.getURI();
    if (uri) await addAttachment(() => uploadUri(uri, `voice-${Date.now()}.m4a`, "audio/m4a"));
  };

  const send = async () => {
    if ((!text.trim() && pending.length === 0) || !threadId) return;
    setSending(true);
    try {
      await sendMessage({
        thread_id: threadId,
        case_id: caseId,
        related_case_id: caseId,
        user_id: userId,
        from_user_id: userId,
        from_name: userName,
        subject: "Case chat",
        content: text.trim() || (pending.length ? t("chat.sharedFiles") : ""),
        attachment_urls: pending.map((p) => p.url),
        message_type: pending.length && !text.trim() ? "file" : "text",
        is_read: false,
        is_urgent: false,
      });
      setText("");
      setPending([]);
    } catch (e: any) {
      Alert.alert(t("chat.sendFailed"), e.message || t("common.retry"));
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft color="#0f172a" size={22} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t("chat.title")}</Text>
      </View>

      <View style={styles.privacyBar}>
        <ShieldCheck color="#94a3b8" size={12} />
        <Text style={styles.privacyText}>{t("chat.privacy")}</Text>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#1d4ed8" /></View>
      ) : (
        <FlatList
          ref={listRef}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          data={messages}
          keyExtractor={(m) => m.id}
          ListEmptyComponent={
            <Text style={styles.empty}>{t("chat.empty")}</Text>
          }
          renderItem={({ item }) => {
            const mine = item.from_user_id === userId;
            return (
              <View style={[styles.bubbleRow, mine ? styles.rowMine : styles.rowTheirs]}>
                <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                  {!mine && <Text style={styles.sender}>{item.from_name}</Text>}
                  {!!item.content && (
                    <Text style={[styles.msgText, mine && styles.msgTextMine]}>{item.content}</Text>
                  )}
                  {item.attachment_urls?.map((url, i) => (
                    <Attachment key={i} url={url} />
                  ))}
                  <Text style={[styles.time, mine && styles.timeMine]}>
                    {new Date(item.created_at).toLocaleTimeString("en-AE", {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </Text>
                </View>
              </View>
            );
          }}
        />
      )}

      {pending.length > 0 && (
        <View style={styles.pendingRow}>
          {pending.map((p, i) => (
            <View key={i} style={styles.pendingChip}>
              <Text style={styles.pendingText} numberOfLines={1}>{p.name}</Text>
              <TouchableOpacity onPress={() => setPending((x) => x.filter((_, j) => j !== i))}>
                <X color="#64748b" size={14} />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      <View style={styles.composer}>
        <TouchableOpacity style={styles.iconBtn} onPress={pickMedia} disabled={uploading || sending}>
          <Paperclip color="#64748b" size={20} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.iconBtn} onPress={captureMedia} disabled={uploading || sending}>
          <Camera color="#64748b" size={20} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.iconBtn} onPress={pickFile} disabled={uploading || sending}>
          <FileText color="#64748b" size={20} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={recording ? stopRecording : startRecording}
          disabled={uploading || sending}
        >
          {recording ? <Square color="#dc2626" size={20} /> : <Mic color="#64748b" size={20} />}
        </TouchableOpacity>

        <TextInput
          style={styles.input}
          placeholder={recording ? t("chat.recording") : t("chat.message")}
          placeholderTextColor="#94a3b8"
          value={text}
          onChangeText={setText}
          multiline
          editable={!recording}
        />

        <TouchableOpacity
          style={[styles.sendBtn, (sending || uploading) && styles.sendBtnDisabled]}
          onPress={send}
          disabled={sending || uploading || (!text.trim() && pending.length === 0)}
        >
          {sending || uploading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Send color="#fff" size={18} />
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

// `url` is a stored object path (private bucket); resolve a signed URL to render.
function Attachment({ url }: { url: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    signedUrl("chat-attachments", url).then((u) => { if (active) setSrc(u); });
    return () => { active = false; };
  }, [url]);

  if (isImage(url)) {
    return src ? (
      <Image source={{ uri: src }} style={styles.attachImage} resizeMode="cover" />
    ) : (
      <View style={styles.attachImage} />
    );
  }
  if (isVideo(url)) {
    return src ? (
      <Video
        source={{ uri: src }}
        style={styles.attachVideo}
        useNativeControls
        resizeMode={ResizeMode.CONTAIN}
      />
    ) : (
      <View style={styles.attachVideo} />
    );
  }
  if (isAudio(url)) {
    return src ? <AudioPlayer url={src} /> : null;
  }
  return (
    <Text style={styles.fileLink} numberOfLines={1}>📎 {url.split("/").pop()}</Text>
  );
}

function AudioPlayer({ url }: { url: string }) {
  const { t } = useT();
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => () => { sound?.unloadAsync(); }, [sound]);

  const toggle = async () => {
    if (!sound) {
      const { sound: s } = await Audio.Sound.createAsync({ uri: url });
      setSound(s);
      s.setOnPlaybackStatusUpdate((st) => {
        if (st.isLoaded && st.didJustFinish) { setPlaying(false); s.setPositionAsync(0); }
      });
      await s.playAsync();
      setPlaying(true);
      return;
    }
    if (playing) { await sound.pauseAsync(); setPlaying(false); }
    else { await sound.playAsync(); setPlaying(true); }
  };

  return (
    <TouchableOpacity style={styles.audioRow} onPress={toggle}>
      {playing ? <Pause color="#1d4ed8" size={18} /> : <Play color="#1d4ed8" size={18} />}
      <Text style={styles.audioLabel}>{t("chat.voiceMessage")}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f8fafc" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 17, fontWeight: "700", color: "#0f172a" },
  privacyBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "#f1f5f9",
  },
  privacyText: { fontSize: 11, color: "#94a3b8" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  list: { flex: 1 },
  listContent: { padding: 14, gap: 8 },
  empty: { textAlign: "center", color: "#94a3b8", marginTop: 40, fontSize: 14 },
  bubbleRow: { flexDirection: "row" },
  rowMine: { justifyContent: "flex-end" },
  rowTheirs: { justifyContent: "flex-start" },
  bubble: { maxWidth: "78%", borderRadius: 16, padding: 10, gap: 4 },
  bubbleMine: { backgroundColor: "#2563eb", borderBottomRightRadius: 4 },
  bubbleTheirs: { backgroundColor: "#fff", borderWidth: 1, borderColor: "#e2e8f0", borderBottomLeftRadius: 4 },
  sender: { fontSize: 11, fontWeight: "700", color: "#64748b" },
  msgText: { fontSize: 14, color: "#1e293b", lineHeight: 19 },
  msgTextMine: { color: "#fff" },
  time: { fontSize: 10, color: "#94a3b8", alignSelf: "flex-end" },
  timeMine: { color: "#bfdbfe" },
  attachImage: { width: 180, height: 180, borderRadius: 10, marginTop: 4 },
  attachVideo: { width: 200, height: 150, borderRadius: 10, marginTop: 4, backgroundColor: "#000" },
  audioRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#eff6ff",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 4,
  },
  audioLabel: { fontSize: 13, color: "#1d4ed8", fontWeight: "600" },
  fileLink: { fontSize: 13, color: "#2563eb", marginTop: 4 },
  pendingRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingHorizontal: 12, paddingVertical: 6 },
  pendingChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    maxWidth: 160,
    backgroundColor: "#e2e8f0",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pendingText: { fontSize: 12, color: "#334155", flexShrink: 1 },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
  },
  iconBtn: { padding: 8 },
  input: {
    flex: 1,
    maxHeight: 100,
    minHeight: 40,
    backgroundColor: "#f1f5f9",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 15,
    color: "#0f172a",
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#2563eb",
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: { opacity: 0.5 },
});
