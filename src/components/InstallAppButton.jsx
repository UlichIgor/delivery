import { useEffect, useState } from "react";

const buttonStyle = {
  position: "fixed",
  right: "18px",
  bottom: "22px",
  zIndex: 1035,
  border: "0",
  borderRadius: "999px",
  padding: "13px 19px",
  background: "#e5a13a",
  color: "#171411",
  fontWeight: 800,
  fontSize: "14px",
  boxShadow: "0 6px 22px rgba(0,0,0,.28)",
  cursor: "pointer",
};

const overlayStyle = {
  position: "fixed",
  inset: 0,
  zIndex: 10001,
  background: "rgba(0,0,0,.68)",
  display: "grid",
  placeItems: "center",
  padding: "20px",
};

const panelStyle = {
  width: "min(100%, 420px)",
  background: "#201e1a",
  color: "#fff",
  border: "1px solid rgba(229,161,58,.45)",
  borderRadius: "18px",
  padding: "24px",
  boxShadow: "0 18px 60px rgba(0,0,0,.4)",
  lineHeight: 1.55,
};

export default function InstallAppButton() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [platform, setPlatform] = useState("other");

  useEffect(() => {
    const ua = window.navigator.userAgent || "";
    const isIOS = /iPad|iPhone|iPod/.test(ua) ||
      (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
    setPlatform(isIOS ? "ios" : /Android/i.test(ua) ? "android" : "other");

    const onBeforeInstall = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      setHelpOpen(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    if (window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone) {
      setInstalled(true);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = async () => {
    if (installed) return;
    if (!installPrompt) {
      setHelpOpen(true);
      return;
    }
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  if (installed) return null;

  return (
    <>
      <button type="button" className="install-app-button" style={buttonStyle} onClick={install} aria-label="Встановити Feast Sushi">
        ⬇ Встановити застосунок
      </button>
      {helpOpen && (
        <div style={overlayStyle} role="presentation" onClick={() => setHelpOpen(false)}>
          <section
            style={panelStyle}
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-app-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="install-app-title" style={{ marginTop: 0, color: "#e5a13a" }}>
              Встановлення Feast Sushi
            </h2>
            {platform === "ios" ? (
              <p>Відкрийте сайт у Safari, натисніть <strong>«Поділитися»</strong>, а потім <strong>«На Початковий екран»</strong> і підтвердьте додавання.</p>
            ) : platform === "android" ? (
              <p>У меню браузера натисніть <strong>«Встановити програму»</strong> або <strong>«Додати на головний екран»</strong>.</p>
            ) : (
              <p>У Microsoft Edge відкрийте меню <strong>⋯ → Програми → Встановити цей сайт як програму</strong>. У Chrome скористайтеся кнопкою встановлення біля адресного рядка або меню браузера.</p>
            )}
            <button type="button" onClick={() => setHelpOpen(false)} style={{ ...buttonStyle, position: "static", marginTop: "8px" }}>
              Зрозуміло
            </button>
          </section>
        </div>
      )}
    </>
  );
}
