import { randomBytes } from "node:crypto";
import type { FastifyRequest } from "fastify";
import { z } from "zod";
import { createRemoteJWKSet, jwtVerify } from "jose";
import {Role} from "../../generated/prisma/index.js";



const googlePublicKeys = createRemoteJWKSet(
    new URL("https://www.googleapis.com/oauth2/v3/certs"),
);

const googleIdentitySchema = z.object({
    sub: z.string().min(1).max(255),
    email: z.email(),
    email_verified: z.literal(true),
    nonce: z.string().min(1),
    name: z.string().trim().min(1).optional(),
});

export function getGoogleConfig(){
    const clientId=process.env.GOOGLE_CLIENT_ID;
    const clientSecret=process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri=process.env.GOOGLE_REDIRECT_URI;

    if(!clientId || !clientSecret || !redirectUri){
        throw new Error("Google Oauth environment variables must be configured.");
    }
    return {clientId,clientSecret,redirectUri};
}

export function buildGoogleAuthorizationUrl(state:string,nonce:string){
    const config=getGoogleConfig();
    const url=new URL("https://accounts.google.com/o/oauth2/v2/auth");

    url.searchParams.set("client_id",config.clientId);
    url.searchParams.set("redirect_uri",config.redirectUri);
    url.searchParams.set("response_type","code");
    url.searchParams.set("scope","openid email profile");
    url.searchParams.set("state",state);
    url.searchParams.set("nonce",nonce);

    return url.toString();
}

export function createGoogleLoginAttempt(){
    const state=randomBytes(32).toString("base64url");
    const nonce=randomBytes(32).toString("base64url");
    return {state,nonce};
}
export function readGoogleLoginAttempt(request: FastifyRequest,returnedState: string) {
    const stateCookie = request.cookies.googleState;
    const nonceCookie = request.cookies.googleNonce;

    if (!stateCookie || !nonceCookie) {
        return null;
    }

    const state = request.unsignCookie(stateCookie);
    const nonce = request.unsignCookie(nonceCookie);

    if (!state.valid || !nonce.valid) {
        return null;
    }

    if (!state.value || !nonce.value) {
        return null;
    }
    if (state.value !== returnedState) {
    return null;
}
    return {
        state: state.value,
        nonce: nonce.value,
    };
}
const googleTokenResponseSchema = z.object({
    id_token: z.string().min(1),
});

export async function exchangeGoogleCode(code: string) {
    const config = getGoogleConfig();

    const body = new URLSearchParams({
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: config.redirectUri,
        grant_type: "authorization_code",
    });

    const response = await fetch(
        "https://oauth2.googleapis.com/token",
        {
            method: "POST",
            body,
            signal: AbortSignal.timeout(10_000),
        },
    );

    if (!response.ok) {
        throw new Error("Google authorization code exchange failed.");
    }

    const data: unknown = await response.json();
    const result = googleTokenResponseSchema.safeParse(data);

    if (!result.success) {
        throw new Error("Google returned an invalid token response.");
    }

    return result.data.id_token;
}
export async function verifyGoogleIdToken(
    idToken: string,
    expectedNonce: string,
) {
    const config = getGoogleConfig();

    const { payload } = await jwtVerify(idToken, googlePublicKeys, {
        algorithms: ["RS256"],
        issuer: ["https://accounts.google.com", "accounts.google.com"],
        audience: config.clientId,
        requiredClaims: ["sub", "exp", "iat", "nonce"],
    });

    if (
        payload.azp !== undefined &&
        payload.azp !== config.clientId
    ) {
        throw new Error("Google token has an invalid authorized party.");
    }

    if (Array.isArray(payload.aud) && payload.azp !== config.clientId) {
        throw new Error("Google token requires a valid authorized party.");
    }

    const identity = googleIdentitySchema.parse(payload);

    if (identity.nonce !== expectedNonce) {
        throw new Error("Google token nonce does not match.");
    }

    return identity;
}
export async function authenticateGoogleCallback(
    request: FastifyRequest,
    code: string,
    returnedState: string,
) {
    const attempt = readGoogleLoginAttempt(
        request,
        returnedState,
    );

    if (!attempt) {
        return null;
    }

    const idToken = await exchangeGoogleCode(code);

    return verifyGoogleIdToken(
        idToken,
        attempt.nonce,
    );
}


//verifies the cookie’s signature, parses its JSON, validates the role, and checks its connection to the login attempt.
const googleRoleCookieSchema=z.strictObject({
    state:z.string().min(1),
    role:z.enum([Role.customer,Role.provider]),
});
export function readGoogleRequestRole(
    request:FastifyRequest,
    expectedState:string,
){
    const cookie=request.cookies.googleRole;
    if(!cookie){
        return null;
    }
    const unsigned=request.unsignCookie(cookie);
    if(!unsigned.valid || !unsigned.value)
        return null;
    let data:unknown;
    try{
        data=JSON.parse(unsigned.value);
    }catch{
        return null;
    }
    const result =googleRoleCookieSchema.safeParse(data);
    if(!result.success)
        return null;
    if(result.data.state !== expectedState)
        return null;
    return result.data.role;
}