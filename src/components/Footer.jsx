import { useTranslation } from "react-i18next";

export default function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="bg-crema text-tinta/50 py-8 text-center border-t border-tinta/10 text-xs uppercase tracking-[0.2em]">
      <p>&copy; {new Date().getFullYear()} Raúl Santiago Prieto</p>
      <p className="mt-2 px-4 normal-case tracking-normal">{t("privacy.security")}</p>
    </footer>
  );
}
