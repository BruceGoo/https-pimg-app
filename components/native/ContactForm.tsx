"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { withBasePath } from "../../lib/base-path";

// The contact form: the site's contact-form capability surface. The message
// is trimmed in the browser and posted to the site's contact handler; every
// state (idle, working, success, retry, error, empty-field validation) is announced
// on the status line the entry-point checks read.
type SendState = "idle" | "working" | "success" | "retry" | "error";

export function ContactForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sendState, setSendState] = useState<SendState>("idle");
  const [note, setNote] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; message?: string }>({});

  async function handleSubmit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();
    const errors: { email?: string; message?: string } = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = "Enter an email address we can reply to";
    }
    if (trimmedMessage.length < 10) {
      errors.message = "Tell us a little more so we can help";
    }
    setFieldErrors(errors);
    if (errors.email || errors.message) {
      setSendState("error");
      setNote("Check the marked fields and send again.");
      return;
    }
    setSendState("working");
    setNote("Sending your message…");
    try {
      const response = await fetch(withBasePath("/api/_site/contact"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail, message: trimmedMessage }),
      });
      if (!response.ok) throw new Error("contact-post-failed");
      const result = (await response.json().catch(() => null)) as
        { ok?: unknown; stored?: unknown; note?: unknown } | null;
      if (result?.ok !== true) throw new Error("contact-post-rejected");
      setSendState("success");
      if (result.stored === false) {
        // The site accepted the message but is not storing it yet (no
        // database): still a success for the visitor, with an honest note.
        setNote(
          typeof result.note === "string" && result.note
            ? result.note
            : "Your message reached the site's server, but this site is not storing messages yet, so no one can read or reply to it from here. Please try again later."
        );
      } else {
        setNote("Your message was sent — every one is read and answered personally.");
        setEmail("");
        setMessage("");
      }
    } catch {
      // The backend could not be reached (no worker, offline environment, or a
      // 5xx from a missing database binding). Stay honest: nothing was sent,
      // the message stays in the form so one click retries it, and the page
      // never blocks or spins on the failure.
      setSendState("retry");
      setNote(
        "We couldn't send your message just now — the message service isn't answering. Nothing was lost: your message is still in the form below. Try again in a moment."
      );
    }
  }

  return (
    <form
      className="card form-grid"
      data-shipsite-contact="contact-form"
      data-capability="contact-form"
      data-operation="text-transform"
      data-state={sendState}
      onSubmit={(event) => void handleSubmit(event)}
      noValidate
    >
      <h2>Send a message</h2>
      <div>
        <label htmlFor="contact-email">Your email</label>
        <input
          id="contact-email"
          name="email"
          type="email"
          className="field"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={fieldErrors.email ? true : undefined}
          aria-describedby={fieldErrors.email ? "contact-email-error" : undefined}
        />
        {fieldErrors.email ? (
          <p className="field-error" id="contact-email-error">{fieldErrors.email}</p>
        ) : null}
      </div>
      <div>
        <label htmlFor="contact-message">Message</label>
        <textarea
          id="contact-message"
          name="message"
          className="field"
          rows={6}
          required
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          aria-invalid={fieldErrors.message ? true : undefined}
          aria-describedby={fieldErrors.message ? "contact-message-error" : undefined}
        />
        {fieldErrors.message ? (
          <p className="field-error" id="contact-message-error">{fieldErrors.message}</p>
        ) : null}
      </div>
      <div className="tool-actions">
        <button type="submit" className="button-primary" disabled={sendState === "working"} data-jtbd-action="contact-form">
          Send message
        </button>
        {sendState === "retry" ? (
          <button type="button" className="button-secondary" onClick={() => void handleSubmit()}>
            Try again
          </button>
        ) : null}
      </div>
      <p
        className="status-line"
        data-capability-output
        data-tool-output
        data-shipsite-status={sendState}
        data-state={sendState}
        role="status"
        aria-live="polite"
      >
        {note}
      </p>
    </form>
  );
}
