import React, { useEffect, useRef } from "react";
import "./EditTransactionModal.css";

// Keep the form inside the visible area when the mobile keyboard opens.
export default function TransactionModalFrame({ children, className = "" }) {
  const viewportRef = useRef(null);
  const contentRef = useRef(null);

  useEffect(() => {
    const viewport = window.visualViewport;
    const frame = viewportRef.current;
    const content = contentRef.current;
    let animationFrame;

    const update = () => {
      frame.style.height = `${viewport?.height ?? window.innerHeight}px`;
      frame.style.top = `${viewport?.offsetTop ?? 0}px`;

      const active = document.activeElement;
      if (!content.contains(active) || !active.matches("input, select, textarea")) {
        return;
      }

      // Scroll only this form, leaving the page behind the dialog in place.
      const bounds = content.getBoundingClientRect();
      const field = active.getBoundingClientRect();
      const padding = 16;
      if (field.bottom > bounds.bottom - padding) {
        content.scrollTop += field.bottom - bounds.bottom + padding;
      } else if (field.top < bounds.top + padding) {
        content.scrollTop += field.top - bounds.top - padding;
      }
    };
    const scheduleUpdate = () => {
      cancelAnimationFrame(animationFrame);
      animationFrame = requestAnimationFrame(update);
    };

    update();
    viewport?.addEventListener("resize", scheduleUpdate);
    viewport?.addEventListener("scroll", scheduleUpdate);
    window.addEventListener("resize", scheduleUpdate);
    content.addEventListener("focusin", scheduleUpdate);

    return () => {
      cancelAnimationFrame(animationFrame);
      viewport?.removeEventListener("resize", scheduleUpdate);
      viewport?.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      content.removeEventListener("focusin", scheduleUpdate);
    };
  }, []);

  return (
    <div className={`modal-overlay ${className}`}>
      <div className="transaction-modal-viewport" ref={viewportRef}>
        <div className="modal-content" ref={contentRef}>
          {children}
        </div>
      </div>
    </div>
  );
}
