"use client";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button, Input } from "./ui";
import { DEFAULT_I18N, t, type PublicI18n } from "./i18n";

interface ContactFormProps {
    buttonText: string;
    showSubject: boolean;
    i18n?: PublicI18n;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Contact form posting to the tenant-scoped public API, with a honeypot field. */
export const ContactForm = ({ buttonText, showSubject, i18n = DEFAULT_I18N }: ContactFormProps) => {
    const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
    const [website, setWebsite] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setNotice(null);

        if (!form.name.trim() || !form.message.trim()) {
            setError(t(i18n, "contactFillAll"));
            return;
        }
        if (!EMAIL_RE.test(form.email.trim())) {
            setError(t(i18n, "invalidEmail"));
            return;
        }

        setSubmitting(true);
        try {
            const res = await fetch("/api/public/contact", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ ...form, subject: showSubject ? form.subject : "", website }),
            });
            if (!res.ok) throw new Error("Failed to send message");
            setForm({ name: "", email: "", subject: "", message: "" });
            setNotice(t(i18n, "contactThanks"));
        } catch {
            setError(t(i18n, "contactError"));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} noValidate className="relative space-y-3 text-left">
            <div className="grid gap-3 sm:grid-cols-2">
                <Input
                    name="name"
                    autoComplete="name"
                    aria-label={t(i18n, "contactName")}
                    placeholder={t(i18n, "contactName")}
                    maxLength={255}
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
                <Input
                    type="email"
                    name="email"
                    autoComplete="email"
                    aria-label={t(i18n, "contactEmail")}
                    placeholder={t(i18n, "contactEmail")}
                    maxLength={254}
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                />
            </div>
            {showSubject && (
                <Input
                    name="subject"
                    aria-label={t(i18n, "contactSubject")}
                    placeholder={t(i18n, "contactSubject")}
                    maxLength={255}
                    value={form.subject}
                    onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                />
            )}
            <textarea
                name="message"
                aria-label={t(i18n, "contactMessage")}
                className="flex min-h-[140px] w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder={t(i18n, "contactMessage")}
                maxLength={5000}
                value={form.message}
                onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
            />
            {/* Honeypot: hidden from people and assistive tech, bots fill it in. */}
            <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
                <input
                    type="text"
                    name="website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                />
            </div>
            <div role="status" aria-live="polite" className="text-sm">
                {error && <p className="text-destructive">{error}</p>}
                {notice && <p className="text-green-600">{notice}</p>}
            </div>
            <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {buttonText}
            </Button>
            <p className="text-xs text-muted-foreground">{t(i18n, "contactConsent")}</p>
        </form>
    );
};
