"use client";

import { type KeyboardEvent, useState } from "react";

import { callApi, problemOf, problemText, type Problem } from "./api";

/** Proves a mobile number by SMS code. Safe to place inside another form. */
export function MobileSignIn({
  kn,
  onVerified,
}: {
  kn: boolean;
  onVerified: (phone: string) => void;
}) {
  const t = (en: string, knText: string) => (kn ? knText : en);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [challenge, setChallenge] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const validPhone = /^[6-9][0-9]{9}$/.test(phone);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setProblem(undefined);
    try {
      await action();
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setBusy(false);
    }
  }
  const send = () =>
    run(async () => {
      const started = await callApi<{ challenge: string }>("/citizen", { phone });
      setChallenge(started.challenge);
      setCode("");
    });
  const verify = () =>
    run(async () => {
      await callApi("/citizen/verify", { phone, code, challenge });
      onVerified(phone);
    });
  // Enter must not submit the surrounding complaint form.
  const onEnter = (action: () => void) => (event: KeyboardEvent) => {
    if (event.key === "Enter") {
      event.preventDefault();
      action();
    }
  };

  return (
    <div className="grid gap-3">
      <label>
        {t("Mobile number · 10 digits (+91)", "ಮೊಬೈಲ್ ಸಂಖ್ಯೆ · 10 ಅಂಕೆಗಳು (+91)")}
        <input
          name="mobile"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={10}
          value={phone}
          onKeyDown={onEnter(() => validPhone && send())}
          onChange={(event) => {
            setPhone(event.target.value.replace(/\D/g, ""));
            setChallenge("");
          }}
        />
      </label>
      {challenge && (
        <label>
          {t("6-digit code from SMS", "ಎಸ್‌ಎಂಎಸ್‌ನ 6 ಅಂಕಿಯ ಕೋಡ್")}
          <input
            name="otp"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onKeyDown={onEnter(() => code.length === 6 && verify())}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
          />
        </label>
      )}
      <div role="alert" className="error">
        {problem && problemText(problem, kn)}
      </div>
      <div className="toolbar">
        {challenge && (
          <button
            type="button"
            className="btn"
            disabled={busy || code.length !== 6}
            onClick={verify}
          >
            {t("Verify", "ಪರಿಶೀಲಿಸಿ")}
          </button>
        )}
        <button
          type="button"
          className={challenge ? "btn outlineBtn" : "btn"}
          disabled={busy || !validPhone}
          onClick={send}
        >
          {challenge ? t("Send code again", "ಕೋಡ್ ಮತ್ತೆ ಕಳುಹಿಸಿ") : t("Send code", "ಕೋಡ್ ಕಳುಹಿಸಿ")}
        </button>
      </div>
    </div>
  );
}
