"use client";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button, Input } from "./ui";
import { DEFAULT_I18N, t, type PublicI18n } from "./i18n";

interface NewsletterFormProps {
    placeholder: string;
    buttonText: string;
    i18n?: PublicI18n;
    /** Colour for the consent line; defaults to the theme's on-primary colour. */
    textColor?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Newsletter sign-up form. Posts to the same-origin public API (tenant is
 * resolved from the host). Includes a hidden honeypot field and shows the same
 * confirmation whether or not the address was already subscribed.
 */
export const NewsletterForm = ({ placeholder, buttonText, i18n = DEFAULT_I18N, textColor }: NewsletterFormProps) => {
    const [email, setEmail] = useState("");
    const [website, setWebsite] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setNotice(null);

        if (!EMAIL_RE.test(email.trim())) {
            setError(t(i18n, "invalidEmail"));
            return;
        }

        setSubmitting(true);
        try {
            const res = await fetch("/api/public/newsletter", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ email: email.trim(), website, source: window.location.pathname }),
            });
            if (res.status === 400) {
                setError(t(i18n, "invalidEmail"));
                return;
            }
            if (!res.ok) throw new Error("Failed to subscribe");
            setEmail("");
            setNotice(t(i18n, "newsletterThanks"));
        } catch {
            setError(t(i18n, "newsletterError"));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} noValidate className="relative max-w-md mx-auto">
            <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                    type="email"
                    name="email"
                    autoComplete="email"
                    aria-label={placeholder}
                    placeholder={placeholder}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="flex-1"
                    style={{ backgroundColor: "hsl(var(--background))" }}
                />
                <Button
                    type="submit"
                    disabled={submitting}
                    style={{ backgroundColor: "hsl(var(--secondary))", color: "hsl(var(--secondary-foreground, var(--foreground)))" }}
                >
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    {buttonText}
                </Button>
            </div>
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
            <div role="status" aria-live="polite" className="mt-3 text-sm">
                {error && <p className="rounded-md bg-background px-3 py-2 text-destructive">{error}</p>}
                {notice && <p className="rounded-md bg-background px-3 py-2 text-green-700">{notice}</p>}
            </div>
            <p className="mt-2 text-xs opacity-70" style={{ color: textColor ?? "hsl(var(--primary-foreground, var(--background)))" }}>
                {t(i18n, "newsletterConsent")}
            </p>
        </form>
    );
};
