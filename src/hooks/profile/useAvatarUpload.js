"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useSendNotification, NotificationTemplates } from "@/hooks/useSendNotification";
import { fetchWithSession } from "@/lib/supabase/session-fetch";

const TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Avatar upload for the redesigned Profile page (PROFILE-001): the same
 * checks and request as src/components/AvatarUpload.jsx (POST
 * /api/upload-avatar with the session), without its UI. Pick a file to see a
 * preview, then upload or cancel. The old component stays until the
 * redesign clean-up.
 */
export function useAvatarUpload(onUploaded) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const { refreshUser } = useAuth();
  const { sendFromTemplate } = useSendNotification();

  const choose = () => inputRef.current?.click();

  const onChange = (event) => {
    const picked = event.target.files?.[0];
    if (!picked) return;
    if (!TYPES.includes(picked.type)) {
      toast.error("Invalid file type", { description: "Please upload a JPEG, PNG, GIF, or WebP image." });
      return;
    }
    if (picked.size > MAX_BYTES) {
      toast.error("File too large", { description: "Please upload an image smaller than 5MB." });
      return;
    }
    setFile(picked);
    const reader = new FileReader();
    reader.onloadend = () => setPreview(reader.result);
    reader.readAsDataURL(picked);
  };

  const cancel = () => {
    setFile(null);
    setPreview(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const upload = async () => {
    if (!file) return;
    setUploading(true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);
    try {
      const body = new FormData();
      body.append("avatar", file);
      const response = await fetchWithSession("/api/upload-avatar", { method: "POST", body, signal: controller.signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Upload failed");
      toast.success("Photo updated", { description: "Your profile picture has been updated." });
      cancel();
      onUploaded?.(data.avatar_url);
      refreshUser().catch(() => {});
      sendFromTemplate(null, NotificationTemplates.avatarUpdated()).catch(() => {});
    } catch (error) {
      if (error.name === "AbortError") {
        toast.error("Upload timed out", { description: "Please try again with a smaller image." });
      } else {
        toast.error("Upload failed", { description: error.message || "Please try again." });
      }
    } finally {
      clearTimeout(timeout);
      setUploading(false);
    }
  };

  return { inputRef, choose, onChange, preview, uploading, upload, cancel, accept: TYPES.join(",") };
}
