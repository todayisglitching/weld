// Plain TypeScript with native Garry's Mod APIs; no Weld runtime needed.
print("__NAME__ ready")
concommand.Add("__NAME__", () => print("Hello from __NAME__!"))
// For realm separation, use files named *.server.ts or *.client.ts.
