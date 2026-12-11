"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useToasts } from "./toast";

export function Toasts() {
  const items = useToasts();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 sm:bottom-6">
      <AnimatePresence initial={false}>
        {items.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 14, rotate: -1.4 }}
            animate={{ opacity: 1, y: 0, rotate: -0.6 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ type: "spring", stiffness: 460, damping: 30 }}
            className={`label max-w-[92vw] border px-4 py-2.5 shadow-[0_10px_30px_rgba(0,0,0,.5)] ${
              t.tone === "alert"
                ? "border-stamp bg-stamp text-paper"
                : "border-taupe/50 bg-paper text-ink"
            }`}
          >
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
