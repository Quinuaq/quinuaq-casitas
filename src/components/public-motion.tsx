import { useEffect } from "react";
import { useLocation } from "@tanstack/react-router";

export function PublicMotion() {
  const { pathname } = useLocation();
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (preference.matches) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target as HTMLElement;
          el.classList.add("is-revealed");
          observer.unobserve(el);
        });
      },
      { threshold: 0.12 },
    );
    document
      .querySelectorAll(".qq-public [data-reveal]")
      .forEach((element) => observer.observe(element));
    const reduce = () => {
      if (preference.matches) {
        observer.disconnect();
      }
    };
    preference.addEventListener("change", reduce);
    return () => {
      observer.disconnect();
      preference.removeEventListener("change", reduce);
    };
  }, [pathname]);
  return null;
}
