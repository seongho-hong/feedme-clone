import { describe, expect, it } from "vitest";

import { isBlockedHostname, isPrivateAddress } from "@/lib/net-guard";
import { parseHttpUrl } from "@/lib/url";

describe("parseHttpUrl (수용 기준 3)", () => {
  it.each(["https://example.com/a", "http://example.com", "  https://a.io  "])(
    "%s 는 올바른 주소다",
    (v) => expect(parseHttpUrl(v)).not.toBeNull()
  );
  it.each(["", "example.com", "ftp://example.com", "https://", "javascript:alert(1)", "http:// a b"])(
    "%j 는 올바르지 않다",
    (v) => expect(parseHttpUrl(v)).toBeNull()
  );
});

describe("내부망 차단", () => {
  it.each(["localhost", "app.localhost", "127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.0.5", "169.254.169.254", "0.0.0.0", "[::1]", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "nas.local"])(
    "%s 는 막는다",
    (h) => expect(isBlockedHostname(h)).toBe(true)
  );
  it.each(["example.com", "8.8.8.8", "172.32.0.1", "2606:4700::1111"])(
    "%s 는 허용한다",
    (h) => expect(isBlockedHostname(h)).toBe(false)
  );
  it("IP 리터럴만 isPrivateAddress가 판정한다", () => {
    expect(isPrivateAddress("10.0.0.1")).toBe(true);
    expect(isPrivateAddress("example.com")).toBe(false);
  });
});
