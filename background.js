const BADGE_CLEAR_DELAY_MS = 1800;
const DEFAULT_TITLE = "Color Pi";

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id) {
    return;
  }

  try {
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: async () => {
        const showToast = (message, ok = true) => {
          const toast = document.createElement("div");
          toast.textContent = message;
          toast.style.position = "fixed";
          toast.style.left = "50%";
          toast.style.bottom = "24px";
          toast.style.transform = "translateX(-50%)";
          toast.style.padding = "10px 14px";
          toast.style.borderRadius = "10px";
          toast.style.fontFamily = "system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
          toast.style.fontSize = "13px";
          toast.style.lineHeight = "1.2";
          toast.style.color = "#fff";
          toast.style.background = ok ? "rgba(20, 20, 20, 0.88)" : "rgba(176, 0, 32, 0.9)";
          toast.style.zIndex = "2147483647";
          toast.style.pointerEvents = "none";

          const root = document.body || document.documentElement;
          if (!root) return;

          root.appendChild(toast);
          setTimeout(() => toast.remove(), 1300);
        };

        const copyHex = async (hex) => {
          try {
            await navigator.clipboard.writeText(hex);
            return true;
          } catch {
            try {
              const textarea = document.createElement("textarea");
              textarea.value = hex;
              textarea.setAttribute("readonly", "");
              textarea.style.position = "fixed";
              textarea.style.top = "-9999px";
              textarea.style.left = "-9999px";
              const root = document.body || document.documentElement;
              if (!root) return false;
              root.appendChild(textarea);
              textarea.select();
              const copied = document.execCommand("copy");
              textarea.remove();
              return copied;
            } catch {
              return false;
            }
          }
        };

        if (!("EyeDropper" in window)) {
          showToast("EyeDropper API is not supported", false);
          return { ok: false, error: "EyeDropper API is not available on this page." };
        }

        try {
          const eyeDropper = new window.EyeDropper();
          const { sRGBHex } = await eyeDropper.open();
          const hex = (sRGBHex || "").toUpperCase();
          const copied = await copyHex(hex);

          if (!copied) {
            showToast(`Color ${hex}, but copy failed`, false);
            return { ok: false, hex, error: "Could not copy HEX color to clipboard." };
          }

          showToast(`Copied: ${hex}`);
          return { ok: true, hex };
        } catch (error) {
          if (error && error.name === "AbortError") {
            return { ok: false, cancelled: true };
          }

          showToast("Could not pick a color", false);
          return {
            ok: false,
            error: error && error.message ? error.message : String(error)
          };
        }
      }
    });

    const result = injection?.result;

    if (!result || result.cancelled) {
      await clearBadge(tab.id);
      return;
    }

    if (result.ok) {
      await chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: result.hex || "#222222" });
      await chrome.action.setBadgeText({ tabId: tab.id, text: "OK" });
      await chrome.action.setTitle({ tabId: tab.id, title: `${DEFAULT_TITLE}: ${result.hex} copied` });
    } else {
      await chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: "#B00020" });
      await chrome.action.setBadgeText({ tabId: tab.id, text: "ERR" });
      await chrome.action.setTitle({
        tabId: tab.id,
        title: result.error ? `${DEFAULT_TITLE}: ${result.error}` : `${DEFAULT_TITLE}: error`
      });
    }
  } catch (error) {
    await chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: "#B00020" });
    await chrome.action.setBadgeText({ tabId: tab.id, text: "ERR" });
    await chrome.action.setTitle({ tabId: tab.id, title: `${DEFAULT_TITLE}: ${error.message || "error"}` });
  }

  setTimeout(() => {
    clearBadge(tab.id).catch(() => {});
  }, BADGE_CLEAR_DELAY_MS);
});

async function clearBadge(tabId) {
  await chrome.action.setBadgeText({ tabId, text: "" });
  await chrome.action.setTitle({ tabId, title: DEFAULT_TITLE });
}
