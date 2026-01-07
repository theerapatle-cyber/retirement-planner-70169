import React from "react";

export const SmallStepButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ children, ...props }) => (
    <button
        {...props}
        type="button"
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground transition-all shadow-sm"
    >
        {children}
    </button>
);

export const RoundStepButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ children, ...props }) => (
    <button
        {...props}
        type="button"
        className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-base text-muted-foreground hover:bg-secondary hover:text-foreground transition-all shadow-sm"
    >
        {children}
    </button>
);
