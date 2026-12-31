import { Alerts, ArrowRight, CaseStatus, Progress, Report, Submission } from "./icons";
import { SiteLink } from "./site-link";

/** Home page entry to the complaint form and complaint tracking. */
export function CitizenServices({ kn, href }: { kn: boolean; href: string }) {
  const t = (en: string, knText: string) => (kn ? knText : en);
  const steps = [
    [Submission, t("Submit", "ಸಲ್ಲಿಸಿ")],
    [Progress, t("Track", "ಪರಿಶೀಲಿಸಿ")],
    [Alerts, t("Get updates", "ಮಾಹಿತಿ ಪಡೆಯಿರಿ")],
  ] as const;

  return (
    <div className="citizen">
      <Soudha />
      <div className="citizenHead">
        <span className="citizenEyebrow">{t("Citizen Services", "ನಾಗರಿಕ ಸೇವೆಗಳು")}</span>
        <h2>{t("Public Grievances", "ಸಾರ್ವಜನಿಕ ಕುಂದುಕೊರತೆಗಳು")}</h2>
        <p>
          {t(
            "Report local issues and stay informed about their progress.",
            "ಸ್ಥಳೀಯ ಸಮಸ್ಯೆಗಳನ್ನು ತಿಳಿಸಿ ಮತ್ತು ಅವುಗಳ ಪರಿಹಾರದ ಪ್ರಗತಿಯನ್ನು ಗಮನಿಸಿ.",
          )}
        </p>
      </div>
      <div className="citizenCards">
        <SiteLink className="serviceCard raise" href={`${href}#submit`}>
          <span className="serviceIcon">
            <Report size={28} aria-hidden />
          </span>
          <strong>{t("Raise a Complaint", "ದೂರು ಸಲ್ಲಿಸಿ")}</strong>
          <span>
            {t(
              "Report a local issue with details, photographs and location.",
              "ಸ್ಥಳೀಯ ಸಮಸ್ಯೆಯ ವಿವರ, ಛಾಯಾಚಿತ್ರ ಮತ್ತು ಸ್ಥಳದ ಮಾಹಿತಿಯನ್ನು ಸಲ್ಲಿಸಿ.",
            )}
          </span>
          <i className="serviceArrow" aria-hidden>
            <ArrowRight size={20} />
          </i>
        </SiteLink>
        <SiteLink className="serviceCard track" href={`${href}#track`}>
          <span className="serviceIcon">
            <CaseStatus size={28} aria-hidden />
          </span>
          <strong>{t("Track My Complaint", "ದೂರಿನ ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ")}</strong>
          <span>{t("Check your complaint status.", "ನಿಮ್ಮ ದೂರಿನ ಪ್ರಸ್ತುತ ಸ್ಥಿತಿಯನ್ನು ತಿಳಿಯಿರಿ.")}</span>
          <i className="serviceArrow" aria-hidden>
            <ArrowRight size={20} />
          </i>
        </SiteLink>
      </div>
      <div className="serviceFlow">
        <p>{t("How it works:", "ಕಾರ್ಯವಿಧಾನ:")}</p>
        <ol>
          {steps.map(([Icon, label], index) => (
            <li key={label}>
              <Icon size={26} />
              {label}
              {index < steps.length - 1 && <ArrowRight className="flowArrow" size={16} />}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/** Line drawing of the Vidhana Soudha, decoration only. */
export function Soudha({ className = "soudha" }: { className?: string }) {
  const columns = [30, 44, 58, 72, 148, 162, 176, 190];
  return (
    <svg className={className} viewBox="0 0 220 130" aria-hidden focusable="false">
      <path d="M2 128h216M10 128v-8h200v8M18 120V74h68M134 74h68v46M14 74h72M134 74h72M18 82h68M134 82h68" />
      {columns.map((x) => (
        <path key={x} d={`M${x - 4} 120V86M${x + 3} 120V86`} />
      ))}
      <path d="M82 120V56h56v64M76 56h68M88 66h44M94 120V72M103 120V72M117 120V72M126 120V72" />
      <path d="M90 56V44h40v12M93 44c0-30 34-30 34 0M110 21V8M105 13h10" />
      <path d="M26 74v-8h22v8M28 66c0-14 18-14 18 0M37 55v-7M172 74v-8h22v8M174 66c0-14 18-14 18 0M183 55v-7" />
    </svg>
  );
}
