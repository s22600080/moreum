import { Platform, Share } from "react-native";

export async function copyToClipboard(text: string): Promise<boolean> {
  if (Platform.OS === "web" && typeof navigator !== "undefined") {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fall through to execCommand fallback
    }
    try {
      if (typeof document !== "undefined") {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(ta);
        return ok;
      }
    } catch {
      return false;
    }
  }

  // On native (without extra clipboard native module), Share sheet lets user copy or send immediately
  try {
    await Share.share({ message: text });
    return true;
  } catch {
    return false;
  }
}

export async function shareText(
  text: string,
  title = "모름도 괜찮아 — 나 설명서",
): Promise<boolean> {
  if (Platform.OS === "web") {
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title, text });
        return true;
      }
    } catch {
      // Fallback to clipboard copy on desktop web
    }
    return copyToClipboard(text);
  }
  try {
    await Share.share({ title, message: text });
    return true;
  } catch {
    return false;
  }
}
