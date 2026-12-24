"use client";

import { ArrowRight } from "lucide-react";
import { type FormEvent, useState } from "react";

import { pick, type SiteData } from "@/modules/site/types";

import { callApi, problemOf, problemText, type Problem } from "./api";

/** The short form on the contact page. It registers a complaint like the full form does. */
export function ContactForm({
  kn,
  categories,
}: {
  kn: boolean;
  categories: SiteData["categories"];
}) {
  const t = (en: string, knText: string) => (kn ? knText : en);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const [receipt, setReceipt] = useState<{ reference: string; photoLost: boolean }>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const file = form.get("file");
    const hasPhoto = file instanceof File && file.size > 0;
    if (!hasPhoto) form.delete("file");
    setBusy(true);
    setProblem(undefined);
    setReceipt(undefined);
    try {
      const saved = await callApi<{ reference: string; photoSaved: boolean }>("", form);
      setReceipt({ reference: saved.reference, photoLost: hasPhoto && !saved.photoSaved });
      element.reset();
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="box grid gap-4" onSubmit={submit}>
      <label>
        {t("Full name", "ಪೂರ್ಣ ಹೆಸರು")}
        <input name="name" autoComplete="name" required maxLength={200} />
      </label>
      <label>
        {t("Mobile number (10 digits)", "ಮೊಬೈಲ್ ಸಂಖ್ಯೆ (10 ಅಂಕೆಗಳು)")}
        <input
          name="phone"
          autoComplete="tel-national"
          inputMode="numeric"
          maxLength={10}
          pattern="[6-9][0-9]{9}"
          required
        />
      </label>
      <label>
        {t("Village or ward", "ಗ್ರಾಮ ಅಥವಾ ವಾರ್ಡ್")}
        <input name="address" required maxLength={200} />
      </label>
      <label>
        {t("Category", "ವರ್ಗ")}
        <select
          name="categoryId"
          defaultValue={categories.find((item) => item.slug === "other")?.id}
        >
          {categories.map((item) => (
            <option key={item.id} value={item.id}>
              {pick(item.name, kn)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("Describe your request", "ಮನವಿಯ ವಿವರ")}
        <textarea required name="description" minLength={5} maxLength={4000} />
      </label>
      <label>
        {t("Supporting photo (optional, up to 10 MB)", "ಫೋಟೋ (ಐಚ್ಛಿಕ, 10 MB ವರೆಗೆ)")}
        <input type="file" accept="image/jpeg,image/webp,image/png" name="file" />
      </label>
      <div hidden>
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      </div>
      <label>
        <input type="checkbox" name="consent" value="true" required />{" "}
        {t(
          "I consent to the office using my details to respond to this request.",
          "ಈ ಮನವಿಗೆ ಪ್ರತಿಕ್ರಿಯಿಸಲು ಕಚೇರಿ ನನ್ನ ವಿವರಗಳನ್ನು ಬಳಸಲು ಒಪ್ಪುತ್ತೇನೆ.",
        )}
      </label>
      <button className="btn" disabled={busy}>
        {busy ? "…" : t("Submit", "ಸಲ್ಲಿಸಿ")} <ArrowRight />
      </button>
      <div role="alert" className="error">
        {problem && problemText(problem, kn)}
      </div>
      <strong role="status" className="break-all">
        {receipt &&
          `${t("Keep this private reference number", "ಈ ಖಾಸಗಿ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆಯನ್ನು ಉಳಿಸಿ")} • ${receipt.reference}`}
        {receipt?.photoLost && ` · ${t("The photo could not be stored.", "ಫೋಟೋ ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಿಲ್ಲ.")}`}
      </strong>
    </form>
  );
}
