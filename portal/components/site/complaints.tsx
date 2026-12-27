"use client";

import {
  Building,
  Camera,
  Check,
  Construction,
  Droplet,
  GraduationCap,
  HeartPulse,
  ImagePlus,
  Landmark,
  Lightbulb,
  LocateFixed,
  type LucideIcon,
  MoreHorizontal,
  TrafficCone,
  Trash2,
  Trees,
  Waves,
  Zap,
} from "lucide-react";
import Image from "next/image";
import { type FormEvent, useEffect, useState, useSyncExternalStore } from "react";

import { MAX_IMAGE_UPLOAD_BYTES } from "@/constants/media";
import { type NamedOption, pick, type SiteData } from "@/modules/site/types";
import type { ComplaintStatus } from "@/types/domain";
import type { CitizenComplaint, TrackedComplaint } from "@/types/tracking";

import { callApi, problemOf, problemText, type Problem } from "./api";
import { MobileSignIn } from "./citizen";

const ICONS: Record<string, LucideIcon> = {
  roads: Construction,
  water: Droplet,
  electricity: Zap,
  streetlights: Lightbulb,
  garbage: Trash2,
  drainage_sewage: Waves,
  public_infrastructure: Building,
  parks_playgrounds: Trees,
  health: HeartPulse,
  education: GraduationCap,
  government_schemes: Landmark,
  traffic: TrafficCone,
};

const STATUS: Record<ComplaintStatus, [en: string, kn: string]> = {
  received: ["Received", "ಸ್ವೀಕರಿಸಲಾಗಿದೆ"],
  under_review: ["Under Review", "ಪರಿಶೀಲನೆಯಲ್ಲಿದೆ"],
  forwarded: ["Forwarded", "ರವಾನಿಸಲಾಗಿದೆ"],
  acknowledged: ["Acknowledged", "ಸ್ವೀಕೃತಿ ದೃಢಪಟ್ಟಿದೆ"],
  assigned: ["Officer Assigned", "ಅಧಿಕಾರಿ ನಿಯೋಜನೆ"],
  in_progress: ["Action in Progress", "ಕ್ರಮ ಪ್ರಗತಿಯಲ್ಲಿದೆ"],
  resolved: ["Resolved", "ಪರಿಹರಿಸಲಾಗಿದೆ"],
  closed: ["Closed", "ಮುಕ್ತಾಯ"],
  reopened: ["Reopened", "ಮರು ತೆರೆಯಲಾಗಿದೆ"],
};

const MOBILE = "[6-9][0-9]{9}";
const SESSION_MS = 15 * 60 * 1000;
const REFRESH_MS = 60 * 1000;

const subscribeToHash = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

const scrollToCase = () => document.getElementById("case")?.scrollIntoView();

function Field({
  name,
  label,
  value,
  onChange,
  kn,
  ...input
}: {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  kn: boolean;
} & Omit<React.ComponentProps<"input">, "name" | "value" | "onChange">) {
  const [invalid, setInvalid] = useState(false);
  return (
    <label>
      {label}
      <input
        required
        maxLength={200}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="next"
        {...input}
        name={name}
        value={value}
        aria-invalid={invalid}
        onInvalid={() => setInvalid(true)}
        onChange={(event) => {
          setInvalid(false);
          onChange(event.target.value);
        }}
      />
      {invalid && <span className="error">{kn ? "ಈ ವಿವರವನ್ನು ಪರಿಶೀಲಿಸಿ." : "Check this field."}</span>}
    </label>
  );
}

interface Props {
  kn: boolean;
  office: string;
  categories: SiteData["categories"];
  departments: NamedOption[];
  /** Temporary mode without OTP or SMS: an unverified number, and a private link to track. */
  guest: boolean;
}

export function Complaints({ kn, office, categories, departments, guest }: Props) {
  const view = useSyncExternalStore(
    subscribeToHash,
    () =>
      location.hash.startsWith("#track")
        ? "#track"
        : location.hash === "#mine" && !guest
          ? "#mine"
          : "#submit",
    () => "#submit",
  );
  const tracking = view === "#track";
  // The verified mobile number, kept by a server cookie. Empty until someone signs in.
  const [phone, setPhone] = useState("");
  useEffect(() => {
    if (guest) return;
    callApi<{ phone: string | null }>("/citizen").then(
      (me) => setPhone(me.phone ?? ""),
      () => {},
    );
  }, [guest]);
  const signOut = () =>
    callApi("/citizen/logout", {}).then(
      () => setPhone(""),
      () => {},
    );
  // The receipt hands its number to the tracking form. Changing `round` starts a fresh form.
  const [known, setKnown] = useState({ reference: "", phone: "" });
  const [round, setRound] = useState(0);

  return (
    <div id="case" className="case">
      <div className="toolbar">
        <a id="submit" className={`btn ${view === "#submit" ? "" : "outlineBtn"}`} href="#submit">
          {kn ? "ದೂರು ಸಲ್ಲಿಸಿ" : "Raise a Complaint"}
        </a>
        <a id="track" className={`btn ${tracking ? "" : "outlineBtn"}`} href="#track">
          {kn ? "ನನ್ನ ದೂರಿನ ಸ್ಥಿತಿ" : "Track My Complaint"}
        </a>
        {!guest && (
          <a className={`btn ${view === "#mine" ? "" : "outlineBtn"}`} href="#mine">
            {kn ? "ನನ್ನ ದೂರುಗಳು" : "My complaints"}
          </a>
        )}
      </div>
      {phone && (
        <p>
          {kn ? "ಪರಿಶೀಲಿಸಿದ ಮೊಬೈಲ್" : "Verified mobile"}: +91 {phone}{" "}
          <button type="button" className="link" onClick={signOut}>
            {kn ? "ಸೈನ್ ಔಟ್" : "Sign out"}
          </button>
        </p>
      )}
      {/* Both stay mounted, so looking at one does not lose what was typed in the other. */}
      <div hidden={view !== "#submit"}>
        <SubmitForm
          key={round}
          kn={kn}
          office={office}
          categories={categories}
          departments={departments}
          guest={guest}
          phone={phone}
          onVerified={setPhone}
          onSaved={setKnown}
          onRestart={() => setRound(round + 1)}
        />
      </div>
      <div hidden={!tracking}>
        <TrackForm key={known.reference} kn={kn} known={known} guest={guest} />
      </div>
      {view === "#mine" && <MyComplaints key={phone} kn={kn} phone={phone} onVerified={setPhone} />}
    </div>
  );
}

const EMPTY = {
  categoryId: "",
  departmentId: "",
  description: "",
  address: "",
  landmark: "",
  latitude: "",
  longitude: "",
  name: "",
  phone: "",
  website: "",
};

function SubmitForm({
  kn,
  office,
  categories,
  departments,
  guest,
  phone: verifiedPhone,
  onVerified,
  onSaved,
  onRestart,
}: Props & {
  phone: string;
  onVerified: (phone: string) => void;
  onSaved: (known: { reference: string; phone: string }) => void;
  onRestart: () => void;
}) {
  const t = (en: string, knText: string) => (kn ? knText : en);
  const [step, setStep] = useState(0);
  const [values, setValues] = useState(EMPTY);
  const [consent, setConsent] = useState(false);
  const [photo, setPhoto] = useState<{ file: File; url: string }>();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | "gps">();
  const [receipt, setReceipt] = useState<{
    reference: string;
    photoSaved: boolean;
    link: string;
  }>();
  const [linkCopied, setLinkCopied] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const set = (change: Partial<typeof EMPTY>) => setValues((old) => ({ ...old, ...change }));
  const field = (name: keyof typeof EMPTY) => ({
    name,
    kn,
    value: values[name],
    onChange: (value: string) => set({ [name]: value }),
  });
  const phone = guest ? values.phone : verifiedPhone;
  const category = categories.find((item) => item.id === values.categoryId);
  const department = departments.find((item) => item.id === values.departmentId);

  function go(next: number) {
    setProblem(undefined);
    setStep(next);
    scrollToCase();
  }

  function choosePhoto(file: File | undefined) {
    if (file && file.size > MAX_IMAGE_UPLOAD_BYTES) {
      setProblem("photo");
      return;
    }
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(file && { file, url: URL.createObjectURL(file) });
    setProblem(undefined);
  }

  function locate() {
    if (!navigator.geolocation) {
      setProblem("gps");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const latitude = coords.latitude.toFixed(6);
        const longitude = coords.longitude.toFixed(6);
        setProblem(undefined);
        setValues((old) => ({
          ...old,
          latitude,
          longitude,
          address: old.address || `${latitude}, ${longitude}`,
        }));
      },
      () => setProblem("gps"),
      { timeout: 10_000 },
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (step < 3) {
      go(step + 1);
      return;
    }
    if (busy) return;
    setBusy(true);
    setProblem(undefined);
    try {
      const form = new FormData();
      for (const [name, value] of Object.entries({ ...values, phone })) form.set(name, value);
      form.set("consent", String(consent));
      if (photo) form.set("file", photo.file);
      const saved = await callApi<{
        reference: string;
        photoSaved: boolean;
        trackingToken: string;
      }>("", form);
      setReceipt({
        ...saved,
        link: `${location.origin}${location.pathname}#track=${saved.trackingToken}`,
      });
      onSaved({ reference: saved.reference, phone });
      go(4);
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setBusy(false);
    }
  }

  const upload = (camera: boolean) => (
    <label className="btn outlineBtn cursor-pointer">
      {camera ? <Camera /> : <ImagePlus />}
      {camera ? t("Take photo", "ಫೋಟೋ ತೆಗೆಯಿರಿ") : t("Choose from gallery", "ಚಿತ್ರ ಆಯ್ಕೆಮಾಡಿ")}
      <input
        className="sr-only"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        capture={camera ? "environment" : undefined}
        onChange={(event) => {
          if (event.target.files?.[0]) choosePhoto(event.target.files[0]);
          event.target.value = "";
        }}
      />
    </label>
  );

  if (receipt && step === 4) {
    return (
      <div className="box grid gap-5" role="status">
        <h2>{t("Complaint received", "ದೂರು ಸ್ವೀಕರಿಸಲಾಗಿದೆ")}</h2>
        <Check />
        <p>
          {t(
            "Keep this office ID private. A department reference is issued separately.",
            "ಕಚೇರಿಯ ಈ ಸಂಖ್ಯೆಯನ್ನು ಗೌಪ್ಯವಾಗಿಡಿ. ಇಲಾಖೆಯ ಸಂಖ್ಯೆ ಪ್ರತ್ಯೇಕವಾಗಿದೆ.",
          )}
        </p>
        <strong className="break-all">{receipt.reference}</strong>
        {photo && !receipt.photoSaved && (
          <p className="notice">
            {t(
              "Your complaint is saved, but the photo could not be stored. Do not send the complaint again.",
              "ನಿಮ್ಮ ದೂರು ಉಳಿದಿದೆ, ಆದರೆ ಫೋಟೋ ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಿಲ್ಲ. ದೂರನ್ನು ಮತ್ತೆ ಕಳುಹಿಸಬೇಡಿ.",
            )}
          </p>
        )}
        <label>
          {t("Private tracking link", "ಖಾಸಗಿ ಟ್ರ್ಯಾಕಿಂಗ್ ಲಿಂಕ್")}
          <input readOnly value={receipt.link} onFocus={(event) => event.target.select()} />
        </label>
        <p className="notice">
          {t(
            "Save this link now. It is the only way to open your complaint without the office. Anyone who has it can see the complaint, so keep it private.",
            "ಈ ಲಿಂಕ್ ಅನ್ನು ಈಗಲೇ ಉಳಿಸಿ. ಕಚೇರಿಯ ಸಹಾಯವಿಲ್ಲದೆ ದೂರನ್ನು ತೆರೆಯುವ ಏಕೈಕ ಮಾರ್ಗ ಇದು. ಲಿಂಕ್ ಇರುವ ಯಾರಾದರೂ ದೂರನ್ನು ನೋಡಬಹುದು, ಆದ್ದರಿಂದ ಗೌಪ್ಯವಾಗಿಡಿ.",
          )}
        </p>
        <div role="alert" className="error">
          {copyFailed && t("Select the text and copy it manually.", "ಪಠ್ಯವನ್ನು ಆಯ್ಕೆ ಮಾಡಿ ನಕಲಿಸಿ.")}
        </div>
        <div className="toolbar">
          <button
            type="button"
            className="btn"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(receipt.link);
                setLinkCopied(true);
              } catch {
                setCopyFailed(true);
              }
            }}
          >
            {linkCopied ? t("Link copied", "ಲಿಂಕ್ ನಕಲಿಸಲಾಗಿದೆ") : t("Copy link", "ಲಿಂಕ್ ನಕಲಿಸಿ")}
          </button>
          <button
            type="button"
            className="btn outlineBtn"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(receipt.reference);
                setCopied(true);
              } catch {
                setCopyFailed(true);
              }
            }}
          >
            {copied ? t("Copied", "ನಕಲಿಸಲಾಗಿದೆ") : t("Copy ID", "ಸಂಖ್ಯೆ ನಕಲಿಸಿ")}
          </button>
          <a href={receipt.link.slice(receipt.link.indexOf("#"))} className="link">
            {t("Track My Complaint", "ನನ್ನ ದೂರಿನ ಸ್ಥಿತಿ")}
          </a>
          <button type="button" className="link" onClick={onRestart}>
            {t("Raise another complaint", "ಮತ್ತೊಂದು ದೂರು ಸಲ್ಲಿಸಿ")}
          </button>
        </div>
      </div>
    );
  }

  const titles = [
    t("Choose an issue", "ಸಮಸ್ಯೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ"),
    t("Description & location", "ವಿವರಣೆ ಮತ್ತು ಸ್ಥಳ"),
    t("Contact information", "ಸಂಪರ್ಕ ಮಾಹಿತಿ"),
    t("Review your complaint", "ದೂರನ್ನು ಪರಿಶೀಲಿಸಿ"),
  ];

  return (
    <form className="box grid gap-5" onSubmit={submit}>
      <small>{step + 1} / 4</small>
      <h2>{titles[step]}</h2>
      {step === 0 && (
        <div className="issueGrid">
          {categories.map((item) => {
            const Icon = ICONS[item.slug] ?? MoreHorizontal;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  set({ categoryId: item.id });
                  go(1);
                }}
              >
                <Icon />
                {pick(item.name, kn)}
              </button>
            );
          })}
        </div>
      )}
      {step === 1 && (
        <>
          <strong>{category && pick(category.name, kn)}</strong>
          <label>
            {t("Describe the issue", "ಸಮಸ್ಯೆಯನ್ನು ವಿವರಿಸಿ")}
            <textarea
              name="description"
              required
              minLength={5}
              maxLength={4000}
              value={values.description}
              onChange={(event) => set({ description: event.target.value })}
            />
          </label>
          {departments.length > 0 && (
            <label>
              {t("Department (optional)", "ಇಲಾಖೆ (ಐಚ್ಛಿಕ)")}
              <select
                name="departmentId"
                value={values.departmentId}
                onChange={(event) => set({ departmentId: event.target.value })}
              >
                <option value="">
                  {t("Not sure, the office will decide", "ಗೊತ್ತಿಲ್ಲ, ಕಚೇರಿ ನಿರ್ಧರಿಸುತ್ತದೆ")}
                </option>
                {departments.map((item) => (
                  <option key={item.id} value={item.id}>
                    {pick(item.name, kn)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Field {...field("address")} label={t("Location or ward", "ಸ್ಥಳ ಅಥವಾ ವಾರ್ಡ್")} />
          <button type="button" className="link" onClick={locate}>
            <LocateFixed />
            {t("Use my location", "ನನ್ನ ಸ್ಥಳ ಬಳಸಿ")}
          </button>
          {values.latitude && (
            <p>
              {t("Location added", "ಸ್ಥಳ ಸೇರಿಸಲಾಗಿದೆ")}: {values.latitude}, {values.longitude}{" "}
              <button
                type="button"
                className="link"
                onClick={() => set({ latitude: "", longitude: "" })}
              >
                {t("Remove", "ತೆಗೆದುಹಾಕಿ")}
              </button>
            </p>
          )}
          {problem === "gps" && (
            <p role="alert">{t("Enter a location manually.", "ಸ್ಥಳವನ್ನು ನೀವೇ ನಮೂದಿಸಿ.")}</p>
          )}
          <Field
            {...field("landmark")}
            required={false}
            label={t("Nearby landmark (optional)", "ಹತ್ತಿರದ ಗುರುತು (ಐಚ್ಛಿಕ)")}
          />
          <p>{t("Optional photo · up to 10 MB", "ಐಚ್ಛಿಕ ಫೋಟೋ · 10 MB ವರೆಗೆ")}</p>
          <div className="toolbar attachments">
            {upload(true)}
            {upload(false)}
          </div>
          {photo && (
            <>
              <Image
                className="max-h-56 w-auto justify-self-start"
                src={photo.url}
                alt={t("Attachment", "ಲಗತ್ತು")}
                width={300}
                height={224}
                unoptimized
              />
              <button type="button" onClick={() => choosePhoto(undefined)}>
                {t("Remove photo", "ಚಿತ್ರ ತೆಗೆದುಹಾಕಿ")}
              </button>
            </>
          )}
        </>
      )}
      {step === 2 && (
        <>
          <Field {...field("name")} autoComplete="name" label={t("Full name", "ಪೂರ್ಣ ಹೆಸರು")} />
          {guest ? (
            <Field
              {...field("phone")}
              autoComplete="tel-national"
              inputMode="numeric"
              maxLength={10}
              pattern={MOBILE}
              label={t("Mobile number · 10 digits", "ಮೊಬೈಲ್ ಸಂಖ್ಯೆ · 10 ಅಂಕೆಗಳು")}
            />
          ) : phone ? (
            <p>
              {t("Verified mobile", "ಪರಿಶೀಲಿಸಿದ ಮೊಬೈಲ್")}: +91 {phone}
            </p>
          ) : (
            <MobileSignIn kn={kn} onVerified={onVerified} />
          )}
          <div hidden>
            <input
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={values.website}
              onChange={(event) => set({ website: event.target.value })}
            />
          </div>
          <p>
            {office} ·{" "}
            {t(
              "The office will review this report and route it to the responsible department.",
              "ಕಚೇರಿ ಈ ದೂರನ್ನು ಪರಿಶೀಲಿಸಿ ಸಂಬಂಧಪಟ್ಟ ಇಲಾಖೆಗೆ ರವಾನಿಸುತ್ತದೆ.",
            )}
          </p>
          <label>
            <input
              type="checkbox"
              name="consent"
              required
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />{" "}
            {t(
              "I consent to the processing of my details for this complaint.",
              "ದೂರಿಗಾಗಿ ನನ್ನ ಮಾಹಿತಿಯನ್ನು ಬಳಸಲು ಒಪ್ಪುತ್ತೇನೆ.",
            )}
          </label>
        </>
      )}
      {step === 3 && (
        <>
          <strong>
            {category && pick(category.name, kn)}
            {department && ` · ${pick(department.name, kn)}`}
          </strong>
          <p className="whitespace-pre-line">{values.description}</p>
          <p>{[values.address, values.landmark].filter(Boolean).join(" · ")}</p>
          <p>
            {values.name} · {phone}
          </p>
          {photo && (
            <Image
              className="max-h-48 w-auto justify-self-start"
              src={photo.url}
              alt={t("Attachment", "ಲಗತ್ತು")}
              width={260}
              height={192}
              unoptimized
            />
          )}
        </>
      )}
      <div role="alert" className="error">
        {problem && problem !== "gps" && problemText(problem, kn)}
      </div>
      {step > 0 && (
        <div className="toolbar">
          <button type="button" className="btn outlineBtn" onClick={() => go(step - 1)}>
            {t("Back & edit", "ಹಿಂದೆ ಹೋಗಿ")}
          </button>
          <button type="submit" className="btn" disabled={busy || (!guest && step >= 2 && !phone)}>
            {busy
              ? "…"
              : step === 3
                ? t("Submit complaint", "ದೂರು ಸಲ್ಲಿಸಿ")
                : t("Continue", "ಮುಂದುವರಿಸಿ")}
          </button>
        </div>
      )}
    </form>
  );
}

/** The token inside a pasted tracking link, or the text itself. */
const linkToken = (value: string) => value.trim().split("#track=").at(-1) ?? "";

function TrackForm({
  kn,
  known,
  guest,
}: {
  kn: boolean;
  known: { reference: string; phone: string };
  guest: boolean;
}) {
  const t = (en: string, knText: string) => (kn ? knText : en);
  const [reference, setReference] = useState(known.reference);
  const [phone, setPhone] = useState(known.phone);
  const [challenge, setChallenge] = useState("");
  const [code, setCode] = useState("");
  const [complaint, setComplaint] = useState<TrackedComplaint>();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const [link, setLink] = useState("");
  const verified = !!complaint;

  // A private link opens its complaint, then leaves the address bar.
  useEffect(() => {
    const open = () => {
      if (!location.hash.startsWith("#track=")) return;
      const token = linkToken(location.hash);
      history.replaceState(null, "", "#track");
      callApi<TrackedComplaint>("/track/link", { token }).then(setComplaint, (error: unknown) =>
        setProblem(problemOf(error)),
      );
    };
    // Next.js starts to follow address changes after this effect. A change that it does not know
    // about would break the Back button.
    queueMicrotask(open);
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  // Follow the server's session: refresh the timeline, and clear the screen when access ends.
  useEffect(() => {
    if (!verified) return;
    const end = () => {
      setComplaint(undefined);
      setChallenge("");
      setCode("");
      setProblem("access");
    };
    const refresh = setInterval(() => {
      callApi<TrackedComplaint>("/track").then(setComplaint, (error: unknown) => {
        if (problemOf(error) === "access") end();
      });
    }, REFRESH_MS);
    const expiry = setTimeout(end, SESSION_MS);
    return () => {
      clearInterval(refresh);
      clearTimeout(expiry);
    };
  }, [verified]);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setProblem(undefined);
    try {
      await action();
      scrollToCase();
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      if (guest) {
        const token = linkToken(link);
        setComplaint(await callApi<TrackedComplaint>("/track/link", { token }));
      } else if (challenge) {
        setComplaint(await callApi<TrackedComplaint>("/track/verify", { challenge, code }));
      } else {
        const started = await callApi<{ challenge: string }>("/track", { reference, phone });
        setChallenge(started.challenge);
        setCode("");
      }
    });
  }

  const alert = (
    <div role="alert" className="error">
      {problem &&
        (guest && problem === "access"
          ? t(
              "This link is not valid, or access has ended. Paste your private tracking link again.",
              "ಈ ಲಿಂಕ್ ಮಾನ್ಯವಲ್ಲ ಅಥವಾ ಪ್ರವೇಶ ಮುಗಿದಿದೆ. ನಿಮ್ಮ ಖಾಸಗಿ ಲಿಂಕ್ ಅನ್ನು ಮತ್ತೆ ಅಂಟಿಸಿ.",
            )
          : problemText(problem, kn))}
    </div>
  );

  if (complaint) {
    return (
      <div className="box grid gap-5">
        <h2>{t("Complaint timeline", "ದೂರಿನ ಪ್ರಗತಿ")}</h2>
        <Timeline complaint={complaint} kn={kn} />
        {["resolved", "closed"].includes(complaint.status) && (
          <Respond
            kn={kn}
            canReopen={complaint.canReopen}
            busy={busy}
            onSend={(body) =>
              run(async () => setComplaint(await callApi<TrackedComplaint>("/track/respond", body)))
            }
          />
        )}
        {alert}
      </div>
    );
  }

  if (guest) {
    return (
      <form className="box grid gap-5" onSubmit={submit}>
        <h2>{t("Track My Complaint", "ನನ್ನ ದೂರಿನ ಸ್ಥಿತಿ")}</h2>
        <Field
          name="link"
          kn={kn}
          value={link}
          onChange={setLink}
          maxLength={500}
          enterKeyHint="done"
          label={t("Paste your private tracking link", "ನಿಮ್ಮ ಖಾಸಗಿ ಟ್ರ್ಯಾಕಿಂಗ್ ಲಿಂಕ್ ಅಂಟಿಸಿ")}
        />
        <p>
          {t(
            "Lost the link? Contact the office with your complaint ID.",
            "ಲಿಂಕ್ ಕಳೆದುಹೋಗಿದೆಯೇ? ನಿಮ್ಮ ದೂರು ಸಂಖ್ಯೆಯೊಂದಿಗೆ ಕಚೇರಿಯನ್ನು ಸಂಪರ್ಕಿಸಿ.",
          )}
        </p>
        {alert}
        <div className="toolbar">
          <button type="submit" className="btn" disabled={busy}>
            {busy ? "…" : t("Open complaint", "ದೂರು ತೆರೆಯಿರಿ")}
          </button>
        </div>
      </form>
    );
  }

  return (
    <form className="box grid gap-5" onSubmit={submit}>
      <h2>
        {challenge
          ? t("Verify your mobile", "ಮೊಬೈಲ್ ಪರಿಶೀಲಿಸಿ")
          : t("Track My Complaint", "ನನ್ನ ದೂರಿನ ಸ್ಥಿತಿ")}
      </h2>
      {challenge ? (
        <>
          <p>
            {t(
              "If the ID and mobile number match, a code has been sent by SMS.",
              "ಸಂಖ್ಯೆ ಮತ್ತು ಮೊಬೈಲ್ ಹೊಂದಿಕೆಯಾದರೆ, ಎಸ್‌ಎಂಎಸ್ ಮೂಲಕ ಕೋಡ್ ಕಳುಹಿಸಲಾಗಿದೆ.",
            )}
          </p>
          <Field
            key="code"
            name="code"
            kn={kn}
            value={code}
            onChange={setCode}
            autoComplete="one-time-code"
            enterKeyHint="done"
            inputMode="numeric"
            maxLength={6}
            pattern="[0-9]{6}"
            label={t("Six-digit code · valid for 5 minutes", "ಆರು ಅಂಕೆಯ ಕೋಡ್ · 5 ನಿಮಿಷ ಮಾನ್ಯ")}
          />
          <button
            type="button"
            onClick={() => {
              setChallenge("");
              setProblem(undefined);
            }}
          >
            {t("Change details or request another code", "ವಿವರ ಬದಲಿಸಿ ಅಥವಾ ಹೊಸ ಕೋಡ್ ಪಡೆಯಿರಿ")}
          </button>
        </>
      ) : (
        <>
          <Field
            key="reference"
            name="reference"
            kn={kn}
            value={reference}
            onChange={(value) => setReference(value.toUpperCase())}
            placeholder="RSM-2026-000001"
            pattern="RSM-[0-9]{4}-[0-9]{6,}"
            label={t("Office complaint ID", "ಕಚೇರಿ ದೂರು ಸಂಖ್ಯೆ")}
          />
          <Field
            key="phone"
            name="phone"
            kn={kn}
            value={phone}
            onChange={setPhone}
            autoComplete="tel-national"
            inputMode="numeric"
            maxLength={10}
            pattern={MOBILE}
            label={t("Registered mobile", "ನೋಂದಾಯಿತ ಮೊಬೈಲ್")}
          />
        </>
      )}
      {alert}
      <div className="toolbar">
        <button type="submit" className="btn" disabled={busy}>
          {busy ? "…" : challenge ? t("Verify", "ಪರಿಶೀಲಿಸಿ") : t("Send code", "ಕೋಡ್ ಕಳುಹಿಸಿ")}
        </button>
      </div>
    </form>
  );
}

function MyComplaints({
  kn,
  phone,
  onVerified,
}: {
  kn: boolean;
  phone: string;
  onVerified: (phone: string) => void;
}) {
  const t = (en: string, knText: string) => (kn ? knText : en);
  const [list, setList] = useState<CitizenComplaint[]>();
  const [open, setOpen] = useState<TrackedComplaint>();
  const [problem, setProblem] = useState<Problem>();

  useEffect(() => {
    if (!phone) return;
    callApi<{ complaints: CitizenComplaint[] }>("/citizen").then(
      (me) => setList(me.complaints),
      (error: unknown) => setProblem(problemOf(error)),
    );
  }, [phone]);

  const show = (reference: string) => {
    setProblem(undefined);
    callApi<TrackedComplaint>("/citizen/open", { reference }).then(setOpen, (error: unknown) =>
      setProblem(problemOf(error)),
    );
  };
  const respond = (body: object) =>
    callApi<TrackedComplaint>("/track/respond", body).then(setOpen, (error: unknown) =>
      setProblem(problemOf(error)),
    );

  if (!phone) {
    return (
      <div className="box grid gap-5">
        <h2>{t("My complaints", "ನನ್ನ ದೂರುಗಳು")}</h2>
        <MobileSignIn kn={kn} onVerified={onVerified} />
      </div>
    );
  }
  return (
    <div className="box grid gap-5">
      <h2>{t("My complaints", "ನನ್ನ ದೂರುಗಳು")}</h2>
      <div role="alert" className="error">
        {problem && problemText(problem, kn)}
      </div>
      {open ? (
        <>
          <button type="button" className="link" onClick={() => setOpen(undefined)}>
            ← {t("Back to list", "ಪಟ್ಟಿಗೆ ಹಿಂತಿರುಗಿ")}
          </button>
          <Timeline complaint={open} kn={kn} />
          {["resolved", "closed"].includes(open.status) && (
            <Respond kn={kn} canReopen={open.canReopen} busy={false} onSend={respond} />
          )}
        </>
      ) : list?.length === 0 ? (
        <p className="empty">
          {t("No complaints from this number yet.", "ಈ ಸಂಖ್ಯೆಯಿಂದ ಇನ್ನೂ ದೂರುಗಳಿಲ್ಲ.")}
        </p>
      ) : (
        list?.map((item) => (
          <button
            key={item.reference}
            type="button"
            className="link"
            onClick={() => show(item.reference)}
          >
            {item.reference} · {pick(item.category, kn)} · {STATUS[item.status][kn ? 1 : 0]}
          </button>
        ))
      )}
    </div>
  );
}

function Timeline({ complaint, kn }: { complaint: TrackedComplaint; kn: boolean }) {
  const t = (en: string, knText: string) => (kn ? knText : en);
  const status = (value: ComplaintStatus) => STATUS[value][kn ? 1 : 0];
  return (
    <>
      <p>
        {t("Office complaint ID", "ಕಚೇರಿ ದೂರು ಸಂಖ್ಯೆ")} ·{" "}
        <span className="break-all">{complaint.reference}</span>
      </p>
      <strong>
        {t("Current status", "ಪ್ರಸ್ತುತ ಸ್ಥಿತಿ")} · {status(complaint.status)}
      </strong>
      {complaint.department && (
        <p>
          {t("Department", "ಇಲಾಖೆ")}: {pick(complaint.department, kn)}
          {complaint.externalReference &&
            ` · ${t("Department ref.", "ಇಲಾಖೆ ಸಂಖ್ಯೆ")} ${complaint.externalReference}`}
        </p>
      )}
      <ol className="timeline">
        {[...complaint.timeline].reverse().map((entry) => (
          <li key={entry.at + entry.status}>
            <strong>{status(entry.status)}</strong> ·{" "}
            {new Date(entry.at).toLocaleDateString(kn ? "kn-IN" : "en-IN", {
              timeZone: "Asia/Kolkata",
              dateStyle: "medium",
            })}
            {(entry.remarks || entry.remarksKn) && (
              <p className="whitespace-pre-line" lang={kn && entry.remarksKn ? "kn" : undefined}>
                {pick({ en: entry.remarks ?? "", kn: entry.remarksKn ?? "" }, kn)}
              </p>
            )}
          </li>
        ))}
      </ol>
      {complaint.resolutionNotes && (
        <div>
          <h3>{t("Resolution", "ಪರಿಹಾರ")}</h3>
          <p className="whitespace-pre-line">{complaint.resolutionNotes}</p>
        </div>
      )}
      {complaint.resolutionPhotos.map((url, index) => (
        <Image
          key={url}
          className="max-h-80 w-auto justify-self-start"
          src={url}
          alt={`${status("resolved")} ${index + 1}`}
          width={480}
          height={320}
          unoptimized
        />
      ))}
      {complaint.feedback.map((item, index) => (
        <p key={index}>
          {item.rating} / 5 {item.feedback}
        </p>
      ))}
    </>
  );
}

function Respond({
  kn,
  canReopen,
  busy,
  onSend,
}: {
  kn: boolean;
  canReopen: boolean;
  busy: boolean;
  onSend: (body: object) => Promise<void>;
}) {
  const t = (en: string, knText: string) => (kn ? knText : en);
  const [note, setNote] = useState("");
  const [rating, setRating] = useState("");

  async function send(body: object) {
    await onSend({ ...body, note });
    setNote("");
    setRating("");
  }

  return (
    <>
      <label>
        {t("Rating", "ಮೌಲ್ಯಮಾಪನ")}
        <select name="rating" value={rating} onChange={(event) => setRating(event.target.value)}>
          <option value="">{t("Choose 1 to 5", "1 ರಿಂದ 5 ಆಯ್ಕೆಮಾಡಿ")}</option>
          {[5, 4, 3, 2, 1].map((value) => (
            <option key={value} value={value}>
              {value} / 5
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("Feedback or reason to reopen", "ಅಭಿಪ್ರಾಯ ಅಥವಾ ಮತ್ತೆ ತೆರೆಯಲು ಕಾರಣ")}
        <textarea
          name="note"
          maxLength={2000}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
      <div className="toolbar">
        <button
          type="button"
          className="btn outlineBtn"
          disabled={busy || !rating}
          onClick={() => send({ choice: "feedback", rating: Number(rating) })}
        >
          {t("Give feedback", "ಅಭಿಪ್ರಾಯ ನೀಡಿ")}
        </button>
        {canReopen && (
          <button
            type="button"
            className="btn outlineBtn"
            disabled={busy || !note.trim()}
            onClick={() => send({ choice: "reopen" })}
          >
            {t("Reopen issue", "ಮತ್ತೆ ತೆರೆಯಿರಿ")}
          </button>
        )}
      </div>
    </>
  );
}
