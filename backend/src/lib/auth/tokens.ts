import {SignJWT,jwtVerify,errors} from "jose";
import {randomUUID,createHash} from "node:crypto";
export async function createAccessToken(userId: string):Promise<string>{
    const secret=process.env.JWT_ACCESS_SECRET;
    if(!secret || secret ==="change_me"){
        throw new Error("JWT_ACCESS_SECRET must be configured.");
    }
    //converts secret string into bytes so the jose library can use it to sign  JWT.
    const key = new TextEncoder().encode(secret);

    if(key.byteLength < 32){
        throw new Error("JWT_ACCESS_SECRET must contain at least 32 bytes.");
    }
    return new SignJWT({tokenType:"access"})
    .setProtectedHeader({alg:"HS256",typ:"JWT"})
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(process.env.ACCESS_TOKEN_TTL ?? "15m")
    .sign(key);
}

export async function createRefreshToken(userId:string):Promise<string>{
    const secret = process.env.JWT_REFRESH_SECRET;

    if(!secret || secret === "change_me")
    {
        throw new Error("JWT_REFRESH_SECRET must be configured.");
    }
    const key = new TextEncoder().encode(secret);
    if(key.byteLength < 32){
        throw new Error("JWT_REFRESH_SECRET must contain at least 32 bytes.");
    }
    return new SignJWT({tokenType:"refresh"})
    .setProtectedHeader({alg:"HS256",typ:"JWT"})
    .setSubject(userId)
    .setJti(randomUUID())
    .setIssuedAt()
    .setExpirationTime(process.env.REFRESH_TOKEN_TTL ?? "30d")
    .sign(key);
}

export function hashRefreshToken(token:string):string{
    return createHash("sha256")
        .update(token,"utf8")
        .digest("hex");
}

export async function verifyAccessToken(token: string):Promise<string>{
    const verified = await verifyAccessTokenDetails(token);
    return verified.userId;
}

export async function verifyAccessTokenDetails(token: string):Promise<{ userId: string; expiresAt: number }>{
    const secret= process.env.JWT_ACCESS_SECRET;

    if(!secret || secret === "change_me"){
        throw new Error("JWT_ACCESS_SECRET must be configured.");
    }

    const key = new TextEncoder().encode(secret);

    if(key.byteLength<32){
        throw new Error("JWT_ACCESS_SECRET must contain at least 32 bytes.");
    }
    const verified = await jwtVerify(token,key,{
        algorithms:["HS256"],
        requiredClaims:["sub","exp"],
    });
    const userId = verified.payload.sub;
    const expiry = verified.payload.exp;
    if(verified.payload.tokenType !== "access" || typeof userId !== "string" || userId.length ===0
        || typeof expiry !== "number" || !Number.isFinite(expiry * 1000)){
        throw new errors.JWTClaimValidationFailed(
            "Invalid access token payload.",
            verified.payload,
        );
    }
    // JWT NumericDate values use seconds; JavaScript timers use milliseconds.
    return { userId, expiresAt: expiry * 1000 };
}
export async function verifyRefreshToken(token:string):Promise<string>{
    const secret=process.env.JWT_REFRESH_SECRET;
    if(!secret || secret === "change_me"){
        throw new Error("JWT_REFRESH_SECRET must be configured.");
    }
    //converts the secret from a string into UTF-8 bytes, stored in a Uint8Array. JWT library uses those bytes as the signing or verification key.
    const key=new TextEncoder().encode(secret);
    if(key.byteLength <32){
        throw new Error("JWT_REFRESH_SECRET must contain at least 32 bytes.");
    }
    //from jose libarry i call it to verify the jwt before i trust the jwt
    const verified = await jwtVerify(token,key,{
        algorithms:["HS256"],
        requiredClaims:["sub","exp"],
    });
    const userId = verified.payload.sub;
    if(verified.payload.tokenType !== "refresh" || typeof userId !== "string" || userId.length ===0){
        throw new errors.JWTClaimValidationFailed(
            "Invalid refresh token payload.",
            verified.payload,
        );
    }
    return userId;
}
