"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { createClient } from "@/libs/supabase/client";
import { fileHref } from "@/libs/fileUrl";
import { postMessage, fetchMessages } from "@/libs/messages-client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Send,
  Paperclip,
  Loader2,
  X,
  FileText,
  ImageIcon,
  Mic,
  MicOff,
  Video,
  ShieldCheck,
} from "lucide-react";

interface Message {
  id: string;
  content: string;
  from_name: string;
  from_user_id: string;
  attachment_urls: string[];
  message_type: string;
  is_urgent: boolean;
  created_at: string;
}

interface CaseChatProps {
  caseId: string;
  userId: string;
  userName: string;
}

function formatTime(ts: string) {
  return new Date(ts).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function isImageUrl(url: string) {
  return /\.(png|jpg|jpeg|gif|webp)(\?|$)/i.test(url);
}

function isAudioUrl(url: string) {
  return /\.(webm|wav|ogg|mp3|m4a|aac)(\?|$)/i.test(url);
}

function isVideoUrl(url: string) {
  return /\.(mp4|mov|avi|mkv)(\?|$)/i.test(url) || (!isImageUrl(url) && !isAudioUrl(url) && url.includes("video"));
}

export default function CaseChat({ caseId, userId, userName }: CaseChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<{ name: string; url: string }[]>([]);
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const supabase = createClient();

  const initThread = useCallback(async () => {
    const { data: existing } = await supabase
      .from("message_threads")
      .select("id")
      .eq("case_id", caseId)
      .maybeSingle();

    if (existing) {
      setThreadId(existing.id);
      return existing.id;
    }

    const { data: created } = await supabase
      .from("message_threads")
      .insert({ case_id: caseId, participants: [userId] })
      .select("id")
      .single();

    if (created) {
      setThreadId(created.id);
      return created.id;
    }
    return null;
  }, [caseId, userId, supabase]);

  // Content is encrypted at rest, so messages are read through the server
  // gateway (which decrypts) rather than directly from Supabase.
  const loadMessages = useCallback(async (tid: string) => {
    try {
      const data = await fetchMessages({ threadId: tid });
      setMessages(data as unknown as Message[]);
    } catch (err) {
      console.error("loadMessages error:", err);
    }
  }, []);

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;

    initThread().then((tid) => {
      if (!tid) return;
      loadMessages(tid);

      channel = supabase
        .channel(`chat:${tid}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "messages", filter: `thread_id=eq.${tid}` },
          () => {
            // Realtime delivers ciphertext; re-fetch through the gateway to get
            // the decrypted thread.
            loadMessages(tid);
          }
        )
        .subscribe();
    });

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [caseId, initThread, loadMessages, supabase]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const uploadBlob = async (blob: Blob, fileName: string) => {
    const path = `${caseId}/${Date.now()}-${fileName}`;
    const { error } = await supabase.storage
      .from("chat-attachments")
      .upload(path, blob, { upsert: false });
    if (error) throw error;
    // Store the object PATH; the bucket is private and reads are signed on demand.
    return { name: fileName, url: path };
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    try {
      const uploaded: { name: string; url: string }[] = [];
      for (const file of files) {
        uploaded.push(await uploadBlob(file, file.name));
      }
      setPendingFiles((prev) => [...prev, ...uploaded]);
    } catch (err) {
      console.error("Upload error:", err);
    } finally {
      setUploading(false);
      if (e.target) e.target.value = "";
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setUploading(true);
        try {
          const uploaded = await uploadBlob(blob, `voice-${Date.now()}.webm`);
          setPendingFiles((prev) => [...prev, uploaded]);
        } finally {
          setUploading(false);
        }
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setRecording(true);
      setRecordingSeconds(0);
      timerRef.current = setInterval(() => setRecordingSeconds((s) => s + 1), 1000);
    } catch (err) {
      console.error("Mic access denied:", err);
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  const handleSend = async () => {
    if (!text.trim() && pendingFiles.length === 0) return;
    if (!threadId) return;
    setSending(true);
    try {
      const { data: caseRow } = await supabase
        .from("cases")
        .select("user_id")
        .eq("id", caseId)
        .single();

      const recipientId = caseRow?.user_id === userId ? null : caseRow?.user_id;

      // Send through the server gateway so the body is encrypted at rest.
      await postMessage({
        thread_id: threadId,
        case_id: caseId,
        related_case_id: caseId,
        user_id: recipientId || userId,
        from_name: userName,
        subject: "Case chat",
        content: text.trim() || (pendingFiles.length > 0 ? `Shared ${pendingFiles.length} file(s)` : ""),
        attachment_urls: pendingFiles.map((f) => f.url),
        message_type: pendingFiles.length > 0 && !text.trim() ? "file" : "text",
        is_read: false,
        is_urgent: false,
      });

      setText("");
      setPendingFiles([]);
    } catch (err) {
      console.error("Send error:", err);
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-[520px] rounded-xl border border-slate-200 bg-white overflow-hidden">
      {/* Privacy notice header */}
      <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border-b border-slate-100">
        <ShieldCheck className="w-3 h-3 text-slate-400 flex-shrink-0" />
        <span className="text-[10px] text-slate-400">Messages are encrypted in transit (TLS) and stored securely.</span>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 && (
          <div className="flex items-center justify-center h-full">
            <p className="text-sm text-slate-400">No messages yet — start the conversation</p>
          </div>
        )}
        {messages.map((m) => {
          const isMine = m.from_user_id === userId;
          return (
            <div key={m.id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
              <div className="max-w-[75%] space-y-1">
                {!isMine && (
                  <p className="text-[10px] font-semibold text-slate-500 px-1">{m.from_name}</p>
                )}
                <div
                  className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    isMine
                      ? "bg-blue-600 text-white rounded-br-sm"
                      : "bg-slate-100 text-slate-800 rounded-bl-sm"
                  }`}
                >
                  {m.content && <p className="whitespace-pre-wrap">{m.content}</p>}
                  {m.attachment_urls?.length > 0 && (
                    <div className="mt-2 space-y-2">
                      {m.attachment_urls.map((url, i) => {
                        const src = fileHref("chat-attachments", url);
                        return isImageUrl(url) ? (
                          <a key={i} href={src} target="_blank" rel="noopener noreferrer">
                            <img src={src} alt="attachment" className="rounded-lg max-w-[200px] mt-1" />
                          </a>
                        ) : isAudioUrl(url) ? (
                          <audio key={i} controls src={src} className="max-w-[220px] mt-1" />
                        ) : isVideoUrl(url) ? (
                          <video key={i} controls src={src} className="rounded-lg max-w-[240px] mt-1" />
                        ) : (
                          <a
                            key={i}
                            href={src}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`flex items-center gap-1.5 text-xs underline ${isMine ? "text-blue-200" : "text-blue-600"}`}
                          >
                            <FileText className="w-3.5 h-3.5" />
                            {url.split("/").pop()}
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>
                <p className={`text-[10px] text-slate-400 px-1 ${isMine ? "text-right" : ""}`}>
                  {formatTime(m.created_at)}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Pending file previews */}
      {pendingFiles.length > 0 && (
        <div className="px-4 py-2 border-t border-slate-100 flex flex-wrap gap-2">
          {pendingFiles.map((f, i) => (
            <div key={i} className="flex items-center gap-1.5 bg-slate-100 rounded-full px-3 py-1 text-xs text-slate-700">
              {isImageUrl(f.url) ? <ImageIcon className="w-3 h-3" /> :
               isAudioUrl(f.url) ? <Mic className="w-3 h-3" /> :
               isVideoUrl(f.url) ? <Video className="w-3 h-3" /> :
               <FileText className="w-3 h-3" />}
              {f.name}
              <button onClick={() => setPendingFiles((p) => p.filter((_, j) => j !== i))} className="ml-1">
                <X className="w-3 h-3 text-slate-400 hover:text-slate-600" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Recording indicator */}
      {recording && (
        <div className="px-4 py-1.5 bg-red-50 border-t border-red-100 flex items-center gap-2 text-xs text-red-600">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          Recording {recordingSeconds}s — click stop when done
        </div>
      )}

      {/* Input area */}
      <div className="border-t border-slate-200 p-3 flex items-end gap-2">
        {/* File attach */}
        <input
          ref={fileRef}
          type="file"
          multiple
          className="hidden"
          onChange={handleFileChange}
          accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
        />
        {/* Video attach */}
        <input
          ref={videoRef}
          type="file"
          className="hidden"
          onChange={handleFileChange}
          accept="video/*"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading || recording}
          className="flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors disabled:opacity-50"
          title="Attach file"
        >
          {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Paperclip className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => videoRef.current?.click()}
          disabled={uploading || recording}
          className="flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors disabled:opacity-50"
          title="Attach video"
        >
          <Video className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={recording ? stopRecording : startRecording}
          disabled={uploading}
          className={`flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition-colors disabled:opacity-50 ${
            recording
              ? "bg-red-100 text-red-600 hover:bg-red-200"
              : "text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          }`}
          title={recording ? "Stop recording" : "Record voice message"}
        >
          {recording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>
        <Textarea
          placeholder="Type a message… (Enter to send)"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          disabled={recording}
          className="flex-1 min-h-[38px] max-h-32 resize-none rounded-full px-4 py-2 text-sm border-slate-200 focus:ring-1 focus:ring-blue-500"
        />
        <Button
          onClick={handleSend}
          disabled={sending || uploading || recording || (!text.trim() && pendingFiles.length === 0)}
          className="flex-shrink-0 w-9 h-9 rounded-full p-0 bg-blue-600 hover:bg-blue-700"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </Button>
      </div>
    </div>
  );
}
