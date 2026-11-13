import { Socket } from "socket.io";
import jwt from "jsonwebtoken";
import { User } from "../models/User";

export async function socketAuth(socket: Socket, next: (err?: any) => void) {
  try {
    const secret = process.env.JWT_SECRET;
    const token  = socket.handshake.auth?.token;
    if (!secret || typeof token !== "string") return next(new Error("unauthorized"));

    const payload = jwt.verify(token, secret) as jwt.JwtPayload;
    const user: any = await User.findById(String(payload.userId)).select("username").lean();
    if (!user) return next(new Error("unauthorized"));

    socket.data.userId   = user._id.toString();
    socket.data.username = user.username;
    next();
  } catch {
    next(new Error("unauthorized"));
  }
}