import { useEffect } from "react";
import { useI18n } from "../context/LanguageContext.jsx";

export default function Modal({ title, onClose, children }) {
  const { t } = useI18n();
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div className="modal" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box" role="dialog" aria-modal="true">
        <button className="modal-close" onClick={onClose} aria-label={t("common.close")}>×</button>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}
