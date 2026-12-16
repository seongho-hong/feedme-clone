import { isIP } from "node:net";

// 서버 전용: 내부망 접근 차단 규칙. 클라이언트 번들에 들어가면 안 된다.
function ipv4ToParts(ip: string): number[] | null {
  const parts = ip.split(".").map(Number);
  return parts.length === 4 && parts.every((n) => n >= 0 && n <= 255)
    ? parts
    : null;
}

function isPrivateIPv4(ip: string): boolean {
  const p = ipv4ToParts(ip);
  if (!p) return false;
  const [a, b] = p;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && p[2] === 0) ||
    a >= 224
  );
}

function isPrivateIPv6(ip: string): boolean {
  const lower = ip.toLowerCase().replace(/^\[|\]$/g, "");
  if (lower === "::" || lower === "::1") return true;
  const mapped = lower.match(/^::ffff:(.+)$/);
  if (mapped) {
    const rest = mapped[1];
    if (rest.includes(".")) return isPrivateIPv4(rest);
    const hex = rest.split(":").map((h) => parseInt(h, 16));
    if (hex.length === 2 && hex.every((n) => !Number.isNaN(n))) {
      return isPrivateIPv4(
        [hex[0] >> 8, hex[0] & 255, hex[1] >> 8, hex[1] & 255].join(".")
      );
    }
    return true;
  }
  const first = parseInt(lower.split(":")[0] || "0", 16);
  return (first & 0xfe00) === 0xfc00 || (first & 0xffc0) === 0xfe80;
}

/** 루프백·사설망·링크 로컬 주소(IP 리터럴)인지 검사한다. */
export function isPrivateAddress(address: string): boolean {
  const bare = address.replace(/^\[|\]$/g, "");
  const kind = isIP(bare);
  if (kind === 4) return isPrivateIPv4(bare);
  if (kind === 6) return isPrivateIPv6(bare);
  return false;
}

/** DNS 조회 전에 호스트 이름만으로 막을 수 있는 대상인지 검사한다. */
export function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host.endsWith(".local") || host.endsWith(".internal")) return true;
  return isPrivateAddress(host);
}
