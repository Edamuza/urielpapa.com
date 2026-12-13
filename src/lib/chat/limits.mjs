import { isIPv6 } from "node:net";

// Bucket rotating host addresses together, but keep IPv4-mapped clients distinct.
export function ipBucket(ip) {
  if (!isIPv6(ip)) return ip;
  const canonical = new URL(`http://[${ip.split("%")[0]}]/`).hostname.slice(
    1,
    -1
  );
  const mapped = /^::ffff:([a-f0-9]+):([a-f0-9]+)$/.exec(canonical);
  if (mapped)
    return mapped
      .slice(1)
      .flatMap(hex => [parseInt(hex, 16) >> 8, parseInt(hex, 16) & 255])
      .join(".");
  const [head, tail] = canonical.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  return (
    [...left, ...Array(8 - left.length - right.length).fill("0"), ...right]
      .slice(0, 4)
      .join(":") + "::/64"
  );
}

/** Never silently accept a failed write or a counter without an expiry. */
export function results(commands, reply) {
  if (!Array.isArray(reply) || reply.length !== commands.length)
    throw new Error("store reply");
  return commands.map(([op], i) => {
    const item = reply[i];
    if (!item || item.error) throw new Error("store command");
    const value = item.result;
    if (
      op === "EXPIRE"
        ? value !== 1
        : op === "LTRIM"
          ? value !== "OK"
          : op === "LRANGE"
            ? !Array.isArray(value) || !value.every(v => typeof v === "string")
            : !Number.isSafeInteger(value)
    )
      throw new Error("store result");
    return value;
  });
}
