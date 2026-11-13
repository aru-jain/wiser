import { Request, Response } from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import { User } from "../models/User";

const signToken = (userId: string) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET not configured");
  return jwt.sign({ userId }, secret, { expiresIn: "7d" });
};

export const signup = async (req: Request, res: Response) => {
  const { username, password } = req.body ?? {};
  if (typeof username !== "string" || typeof password !== "string" ||
      username.length < 3 || username.length > 30 || password.length < 6)
    return res.status(400).send("Username 3-30 chars and password of at least 6 chars required");

  if (await User.findOne({ username }))
    return res.status(409).send("User already exists");

  try {
    await new User({ username, password: await bcrypt.hash(password, 10) }).save();
  } catch (e: any) {
    if (e?.code === 11000) return res.status(409).send("User already exists");
    throw e;
  }
  res.send("Signup successful");
};

export const login = async (req: Request, res: Response) => {
  const { username, password } = req.body ?? {};
  if (typeof username !== "string" || typeof password !== "string")
    return res.status(400).send("Invalid login");

  const user = await User.findOne({ username });
  // Google-only accounts have no password, so they can't log in this way
  if (!user || !user.password || !(await bcrypt.compare(password, user.password)))
    return res.status(401).send("Invalid username or password");

  res.json({
    userId: user._id.toString(),
    username: user.username,
    token: signToken(user._id.toString()),
  });
};

// Tells the login page whether to show the Google button
export const authConfig = (_req: Request, res: Response) => {
  res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || null });
};

export const googleLogin = async (req: Request, res: Response) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) return res.status(500).send("Google sign-in is not configured");

  const credential = req.body?.credential;
  if (typeof credential !== "string" || credential.length > 4096)
    return res.status(400).send("Invalid request");

  // 1. verify the token with Google (signature, audience, expiry)
  let sub: string;
  let display: string;
  try {
    const ticket = await new OAuth2Client(clientId).verifyIdToken({
      idToken: credential,
      audience: clientId,
    });
    const p = ticket.getPayload();
    if (!p?.sub) throw new Error("no subject");
    sub = p.sub;
    display = p.given_name || p.name || "user";
  } catch {
    return res.status(401).send("Google sign-in failed");
  }

  // 2. find or create the Wiser account for this Google user
  let user: any = await User.findOne({ googleId: sub });
  if (!user) {
    let base = display.replace(/[^a-zA-Z0-9_]/g, "").slice(0, 20);
    if (base.length < 3) base = "user";

    for (let i = 0; i < 5 && !user; i++) {
      const candidate = i === 0 ? base : base + Math.floor(1000 + Math.random() * 9000);
      try {
        user = await User.create({ username: candidate, googleId: sub });
      } catch (e: any) {
        if (e?.code !== 11000) throw e;
        // either the username is taken (retry) or a parallel request just made this account
        user = await User.findOne({ googleId: sub });
      }
    }
    if (!user) return res.status(500).send("Could not create your account");
  }

  res.json({
    userId: user._id.toString(),
    username: user.username,
    token: signToken(user._id.toString()),
  });
};