import {SignJWT} from "jose";
import {randomUUID,createHash} from "node:crypto";
export async function createAccessToken(userId: string):Promise<string>{
    const secret=process.env.JWT_ACCESS_SECRET;
    if(!secret || secret ==="change_me"){
        throw new Error("JWT_ACCESS_SECRET must be configured.");
    }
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