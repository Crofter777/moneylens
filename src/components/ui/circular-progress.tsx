
"use client";

import React from 'react';
import { cn } from "@/lib/utils";

interface CircularProgressProps extends React.SVGProps<SVGSVGElement> {
  value: number; // Progress value (0-100)
  size?: number; // Diameter of the circle
  strokeWidth?: number; // Thickness of the progress ring
  className?: string;
  children?: React.ReactNode; // To display content inside (like the score text)
}

export const CircularProgress: React.FC<CircularProgressProps> = ({
  value,
  size = 100,
  strokeWidth = 10,
  className,
  children,
  ...props
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;

  return (
    <div className={cn("relative inline-flex items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} {...props}>
        {/* Background Circle */}
        <circle
          className="text-secondary" // Use secondary color for background track
          strokeWidth={strokeWidth}
          stroke="currentColor"
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
        {/* Progress Circle */}
        <circle
          className="text-primary" // Use primary color for progress
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          stroke="currentColor"
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
          style={{
            transform: 'rotate(-90deg)',
            transformOrigin: '50% 50%',
            transition: 'stroke-dashoffset 0.3s ease-out',
          }}
        />
      </svg>
      {/* Content Inside */}
      {children && (
        <div className="absolute flex items-center justify-center inset-0">
          {children}
        </div>
      )}
    </div>
  );
};

CircularProgress.displayName = "CircularProgress";

