"use client";

import { DEMO } from "@/lib/api";
import { resetDemoData } from "@/lib/demoApi";

/** Shown only in demo mode, so nobody mistakes sample data for a real salon. */
export function DemoBanner() {
  if (!DEMO) return null;
  return (
    <div className="bg-gold-500 px-5 py-2 text-center text-sm text-plum-950">
      Demo with sample data, saved only in this browser.{" "}
      <button
        className="font-semibold underline underline-offset-2"
        onClick={() => {
          resetDemoData();
          window.location.reload();
        }}
      >
        Reset demo
      </button>
    </div>
  );
}
