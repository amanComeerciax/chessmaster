import { captureSignupSource, readSignupSource, trackSignUp } from "@/lib/signupSource";

function clear() {
  document.cookie = "ci_src=; max-age=0; path=/";
}
function setReferrer(v: string) {
  Object.defineProperty(document, "referrer", { value: v, configurable: true });
}
function setUrl(u: string) {
  window.history.pushState({}, "", u);
}

beforeEach(() => {
  clear();
  setReferrer("");
  setUrl("/");
});

describe("signupSource", () => {
  it("captures external referrer, utm and landing path only", () => {
    setReferrer("https://www.google.com/search?q=x");
    setUrl("/learn/x?utm_source=reddit&utm_medium=social&foo=1");
    captureSignupSource();
    expect(readSignupSource()).toEqual({
      ref: "www.google.com",
      utm_source: "reddit",
      utm_medium: "social",
      landing: "/learn/x",
    });
  });

  it("omits ref for own host", () => {
    setReferrer("https://chessmaster.cyou/foo");
    captureSignupSource();
    expect(readSignupSource()).toEqual({ landing: "/" });
    clear();
    setReferrer(`${window.location.origin}/a`);
    captureSignupSource();
    expect(readSignupSource()?.ref).toBeUndefined();
  });

  it("never overwrites first touch", () => {
    setUrl("/first?utm_source=a");
    captureSignupSource();
    setUrl("/second?utm_source=b");
    captureSignupSource();
    expect(readSignupSource()).toEqual({ utm_source: "a", landing: "/first" });
  });

  it("truncates values", () => {
    setUrl(`/${"p".repeat(300)}?utm_campaign=${"c".repeat(300)}`);
    captureSignupSource();
    const s = readSignupSource()!;
    expect(s.utm_campaign).toHaveLength(100);
    expect(s.landing).toHaveLength(200);
  });

  it("bad cookie returns null", () => {
    document.cookie = "ci_src=%7Bnotjson; path=/";
    expect(readSignupSource()).toBeNull();
    document.cookie = "ci_src=123; path=/";
    expect(readSignupSource()).toBeNull();
  });

  it("no cookie returns null", () => {
    expect(readSignupSource()).toBeNull();
  });
});

describe("trackSignUp", () => {
  afterEach(() => {
    delete (window as unknown as { gtag?: unknown }).gtag;
  });

  it("fires a GA4 sign_up event when gtag exists", () => {
    const gtag = jest.fn();
    (window as unknown as { gtag: unknown }).gtag = gtag;
    trackSignUp();
    expect(gtag).toHaveBeenCalledWith("event", "sign_up", { method: "email" });
  });

  it("is a no-op without gtag", () => {
    expect(() => trackSignUp()).not.toThrow();
  });
});
