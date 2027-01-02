// Tests for the cookie that remembers a sign-in.
import { expect, it } from "vitest";
import { readAttempt, writeAttempt } from "./sign-in-attempt";

const ATTEMPT = { state: "s", nonce: "n", codeVerifier: "v", returnTo: "/deck" };

it("reads back what it wrote", () => {
  expect(readAttempt(writeAttempt(ATTEMPT))).toEqual(ATTEMPT);
});

it.each([undefined, "", "not json", Buffer.from('{"state":"s"}').toString("base64url"), Buffer.from("null").toString("base64url")])(
  "refuses %j", (value) => {
    expect(readAttempt(value)).toBeNull();
  },
);
