import { afterEach, describe, expect, it } from "vitest";
import {
  clearAuthReturnPath,
  getAuthReturnPath,
  saveAuthReturnPath,
} from "./auth-return";

describe("authentication return path", () => {
  afterEach(() => {
    clearAuthReturnPath();
  });

  it("prefers the requested customer page over a previously saved destination", () => {
    saveAuthReturnPath("/checkout");

    expect(getAuthReturnPath({ pathname: "/custom" })).toBe("/custom");
  });

  it("restores and clears the destination across account verification", () => {
    saveAuthReturnPath("/checkout");

    expect(getAuthReturnPath()).toBe("/checkout");
    clearAuthReturnPath();
    expect(getAuthReturnPath()).toBe("/account");
  });

  it("rejects destinations outside the customer account flow", () => {
    window.localStorage.setItem("sweet-serenity-auth-return-path", "//outside.example");

    expect(getAuthReturnPath({ pathname: "//outside.example" })).toBe("/account");
    expect(window.localStorage.getItem("sweet-serenity-auth-return-path")).toBeNull();
  });
});
