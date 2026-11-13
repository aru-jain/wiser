import { Socket } from "socket.io";
import { emitToUser } from "./presence";

export function registerCallHandlers(socket: Socket) {
  const me: string = socket.data.userId;
  const myName: string = socket.data.username;

  socket.on("call:offer",  (p: any) => emitToUser(p?.to, "call:incoming", { from: me, fromName: myName, offer: p.offer, callType: p.callType }));
  socket.on("call:answer", (p: any) => emitToUser(p?.to, "call:answered", { from: me, answer: p.answer }));
  socket.on("call:ice",    (p: any) => emitToUser(p?.to, "call:ice", { candidate: p.candidate }));
  socket.on("call:end",    (p: any) => emitToUser(p?.to, "call:ended", { from: me }));
  socket.on("call:reject", (p: any) => emitToUser(p?.to, "call:rejected", { from: me }));
}