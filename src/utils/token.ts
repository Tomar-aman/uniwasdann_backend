import jwt from "jsonwebtoken";
import { env } from "../config/env";

export interface TokenPayload { sub: string; role: string }

export const signToken = (p: TokenPayload) =>
  jwt.sign(p, env.jwtSecret, { expiresIn: env.jwtExpiresIn as jwt.SignOptions["expiresIn"] });

export const verifyToken = (t: string) => jwt.verify(t, env.jwtSecret) as TokenPayload & { iat: number };
