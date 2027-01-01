import { parseLinks, safeLinkUrl } from "@/lib/recipe-format";

/** Recipe text with "[words](https://…)" and bare addresses as safe links. Never HTML. */
export const RecipeText = ({ text }: { text: string }) => (
    <>
        {parseLinks(text).map((part, i) => {
            const href = part.href ? safeLinkUrl(part.href) : "";
            return href ? (
                <a
                    key={i}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="underline break-words"
                    style={{ color: "hsl(var(--primary))" }}
                >
                    {part.text}
                </a>
            ) : (
                <span key={i}>{part.text}</span>
            );
        })}
    </>
);
