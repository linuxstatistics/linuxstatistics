import { useState } from "react";
import { useEmailSignup } from "../api";

export function EmailCapture({
  source = "footer",
  inputId = "email-capture-input",
  label = "Email for the State of Linux Distros report",
}: {
  /** Where the form sits; stored with the signup so placements can be compared. */
  source?: string;
  /** Must be unique on the page when there is more than one form. */
  inputId?: string;
  /** Accessible name of the email field. */
  label?: string;
} = {}) {
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [invalid, setInvalid] = useState(false);
  const signup = useEmailSignup();
  const msgId = `${inputId}-msg`;

  if (signup.isSuccess) {
    return (
      <div className="email-capture-done" role="status">
        <span className="email-capture-check" aria-hidden="true">
          <svg viewBox="0 0 16 16"><path d="M3.5 8.5L6.5 11.5L12.5 4.5" /></svg>
        </span>
        <span className="email-capture-done-text">
          <strong>Check your inbox to confirm.</strong>
          <span>We sent a link to {email}. Nothing arrives until you click it. Not there? Check spam.</span>
        </span>
      </div>
    );
  }

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/.+@.+\..+/.test(email)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    signup.mutate({ email, source, ...(website ? { website } : {}) });
  };

  return (
    <form className="email-capture" onSubmit={onSubmit} noValidate>
      <label htmlFor={inputId} className="visually-hidden">{label}</label>
      <div className="email-capture-row">
        <input
          id={inputId}
          type="email"
          placeholder="you@example.com"
          value={email}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid || signup.isError ? msgId : undefined}
          onChange={(e) => { setEmail(e.target.value); setInvalid(false); }}
        />
        <button type="submit" disabled={signup.isPending}>Subscribe</button>
      </div>
      <label className="hp" aria-hidden="true">
        Website <input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </label>
      {(invalid || signup.isError) && (
        <p id={msgId} className="email-capture-error" role="alert">
          <span className="email-capture-error-icon" aria-hidden="true">!</span>
          {invalid ? "That doesn't look like an email address. Check it and try again." : "Something went wrong on our side. Try again in a moment."}
        </p>
      )}
    </form>
  );
}
