"use client";

// The contact page: what to write, the limits, and the working contact form.
// The form trims the message through the site's contact-form capability
// contract, then hands it to the site's own /api/contact route, which stores
// it in the site's database. The status line reports idle, working, success,
// error and the empty-field state.
import { useCallback, useState } from "react";
import type { PageContent } from "../../lib/content";
import { capabilityById, capabilityRunners } from "../../lib/capabilities";
import type { Route, SiteConfig } from "../../lib/site-config";
import { CtaLinks, PageHero, PageSectionBlock, Prose, SiteFooter, SiteHeader, SkipLink } from "./SiteChrome";

type Props = { route: Route; content: PageContent; config: SiteConfig };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ContactPage({ content, config }: Props) {
  const contract = capabilityById("contact-form");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [state, setState] = useState<"idle" | "working" | "success" | "error" | "empty">("idle");
  const [statusText, setStatusText] = useState("Write your message and press Send.");
  const [invalid, setInvalid] = useState<{ email?: boolean; message?: boolean }>({});

  const submit = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (honeypot) {
        // A bot filled the hidden field; pretend success and store nothing.
        setState("success");
        setStatusText("Thanks — your message is in.");
        return;
      }
      const trimmedEmail = email.trim();
      const trimmedMessage = message.trim();
      if (!trimmedEmail || !trimmedMessage) {
        setInvalid({
          email: !trimmedEmail,
          message: !trimmedMessage,
        });
        setState("empty");
        setStatusText("Fill in both fields — your email and the message.");
        return;
      }
      if (!EMAIL_PATTERN.test(trimmedEmail)) {
        setInvalid({ email: true, message: false });
        setState("error");
        setStatusText(
          contract?.validation.find((rule) => rule.id === "email-format")?.message ?? "Enter an email address we can reply to.",
        );
        return;
      }
      setInvalid({});
      setState("working");
      setStatusText("Sending…");
      try {
        let trimmed = trimmedMessage;
        if (contract) {
          const outcome = await capabilityRunners["contact-form"]({ email: trimmedEmail, message: trimmedMessage }, { params: contract.params });
          if (outcome.status === "success" && typeof outcome.text === "string") trimmed = outcome.text;
          if (outcome.status === "error") {
            setState("error");
            setStatusText("The message could not be sent — please try again.");
            return;
          }
        }
        const minLength = Number(
          contract?.validation.find((rule) => rule.id === "message-length")?.rule.match(/\d+/)?.[0] ?? 10,
        );
        if (trimmed.length < minLength) {
          setState("error");
          setStatusText(
            contract?.validation.find((rule) => rule.id === "message-length")?.message ?? "Tell us a little more so we can help.",
          );
          return;
        }
        const response = await fetch("/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: trimmedEmail, message: trimmed }),
        });
        if (response.ok) {
          setState("success");
          setStatusText("Thanks — your message is in.");
          setMessage("");
        } else {
          const body = (await response.json().catch(() => null)) as { error?: string } | null;
          setState("error");
          setStatusText(body?.error ?? "The message could not be sent — please try again.");
        }
      } catch {
        setState("error");
        setStatusText("The message could not be sent — please try again.");
      }
    },
    [contract, email, honeypot, message],
  );

  const statusClass =
    state === "error" || state === "empty" ? "status-line is-error" : state === "success" ? "status-line is-success" : "status-line";

  return (
    <>
      <SkipLink />
      <SiteHeader config={config} />
      <main id="main">
        <div className="container">
          <section className="contact-grid">
            <div>
              <PageHero content={content}>
                <CtaLinks content={content} className="cta-row" />
              </PageHero>
              {content.sections
                .filter((section) => section.id !== "form")
                .map((section) => (
                  <PageSectionBlock key={section.id} section={section} />
                ))}
            </div>
            <div className="form-panel">
              <h2>Send a message</h2>
              <form className="contact-form" data-shipsite-contact data-capability="contact-form" data-operation="text-transform" onSubmit={submit} noValidate>
                <label htmlFor="contact-email">
                  Your email
                  <input
                    id="contact-email"
                    className="field"
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    value={email}
                    aria-invalid={invalid.email ? "true" : undefined}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </label>
                <label htmlFor="contact-message">
                  Message
                  <textarea
                    id="contact-message"
                    className="field"
                    name="message"
                    required
                    minLength={10}
                    value={message}
                    aria-invalid={invalid.message ? "true" : undefined}
                    onChange={(event) => setMessage(event.target.value)}
                  />
                </label>
                <div className="hp-field">
                  <label htmlFor="contact-website">Website</label>
                  <input
                    id="contact-website"
                    className="field"
                    type="text"
                    name="website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(event) => setHoneypot(event.target.value)}
                  />
                </div>
                <button type="submit" className="button-primary" aria-busy={state === "working"}>
                  Send message
                </button>
                <p className={statusClass} data-shipsite-status role="status" aria-live="polite">
                  {statusText}
                </p>
              </form>
              {contract?.privacyNote ? <Prose text={contract.privacyNote} className="plan-note" /> : null}
            </div>
          </section>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
