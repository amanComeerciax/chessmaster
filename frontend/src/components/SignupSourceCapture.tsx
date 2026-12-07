"use client";

import { useEffect } from "react";
import { captureSignupSource } from "@/lib/signupSource";

export default function SignupSourceCapture() {
  useEffect(() => {
    captureSignupSource();
  }, []);
  return null;
}
