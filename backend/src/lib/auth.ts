import { tenantService } from "@/services/tenantService";
import NextAuth from "next-auth"
import GoogleProvider from "next-auth/providers/google"
import { env } from './config'
import { logger } from './logger'
export const {
    handlers: { GET, POST },
    signIn,
    signOut,
    auth
} = NextAuth({
    useSecureCookies: process.env.NODE_ENV === "production",
    providers: [GoogleProvider({
        clientId: env.AUTH_GOOGLE_ID!,
        clientSecret: env.AUTH_GOOGLE_SECRET!,
    })],
    session: {
        strategy: "jwt",
        maxAge: 30 * 24 * 60 * 60, // 30 days
    },
    cookies: {
        sessionToken: {
            options: {
                sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
                secure: process.env.NODE_ENV === "production",
                httpOnly: true,
                path: "/",
            },
        },
        callbackUrl: {
            options: {
                sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
                secure: process.env.NODE_ENV === "production",
            },
        },
    },
    //trustHost: true, // Required when behind a proxy (Vercel)
    callbacks: {
        async signIn({ user }) {
            const spaUrl = env.PUBLIC_URL || 'http://localhost:8080';
            if (!user.email) {
                logger.warn({ reason: "missing_email" }, "Sign-in denied");
                return false;
            }
            logger.info({ email: user.email }, "Sign-in attempt");

            try {
                const { isValid, clientGuid } = await tenantService.validateTenantAccess(user.email);

                if (isValid && clientGuid) {
                    logger.info({ email: user.email, clientGuid }, "Tenant access granted");
                    user.clientGuid = clientGuid;
                    return true;
                }

                logger.warn({ email: user.email }, "Tenant access denied");
                return spaUrl;
            } catch (err) {
                logger.error({ err }, "Error validating tenant access");
                return spaUrl;
            }
        },

        async jwt({ token, user }) {
            if (user?.clientGuid) {
                token.clientGuid = user.clientGuid;
                logger.debug({ userId: token.sub, clientGuid: user.clientGuid }, "JWT updated");
            }
            return token;
        },

        async session({ session, token }) {
            if (session.user && token.clientGuid) {
                session.user.clientGuid = token.clientGuid;
                session.user.id = token.sub || "";
                logger.debug({ userId: session.user.id, clientGuid: token.clientGuid }, "Session enriched");
            }
            return session;
        },
        async redirect({ url, baseUrl }) {
            const spaUrl = env.PUBLIC_URL || 'http://localhost:8080';
            const resolvedUrl = url.startsWith('/') ? `${baseUrl}${url}` : url;

            if (resolvedUrl.startsWith(spaUrl)) {
                return resolvedUrl;
            }
            if (resolvedUrl.startsWith(baseUrl)) {
                return resolvedUrl;
            }
            return spaUrl;
        }

    },
    secret: env.AUTH_SECRET
})