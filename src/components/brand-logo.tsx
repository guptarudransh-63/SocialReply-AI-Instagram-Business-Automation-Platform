import React from "react";
import { cn } from "@/lib/utils";

export function BrandLogo({
  size = "md",
  showText = true,
  className,
}: {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  className?: string;
}) {
  const iconSizes = {
    sm: "h-7 w-7 rounded-lg",
    md: "h-9 w-9 rounded-xl",
    lg: "h-11 w-11 rounded-2xl",
  };
  const svgSizes = {
    sm: 16,
    md: 20,
    lg: 24,
  };

  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <div
        className={cn(
          "relative flex items-center justify-center bg-gradient-to-br from-indigo-600 via-purple-600 to-blue-600 text-white shadow-md shadow-indigo-500/20",
          iconSizes[size]
        )}
      >
        <svg
          width={svgSizes[size]}
          height={svgSizes[size]}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 11.5C4 7.36 7.58 4 12 4s8 3.36 8 7.5-3.58 7.5-8 7.5c-1.15 0-2.25-.22-3.24-.63L4.5 20l1.13-3.54A7.22 7.22 0 0 1 4 11.5Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12 7.8l.72 2.18L14.9 10.7l-2.18.72L12 13.6l-.72-2.18L9.1 10.7l2.18-.72L12 7.8Z"
            fill="currentColor"
          />
        </svg>
      </div>
      {showText && (
        <span
          className={cn(
            "font-bold tracking-tight text-foreground",
            size === "sm" ? "text-base" : size === "lg" ? "text-2xl" : "text-lg"
          )}
        >
          SocialReply{" "}
          <span className="gradient-text">AI</span>
        </span>
      )}
    </div>
  );
}
