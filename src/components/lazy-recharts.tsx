"use client";

import dynamic from "next/dynamic";
import React from "react";

// Lazy-load Recharts pieces to reduce initial JS and speed up route switches
const dyn: any = dynamic as any;
export const ResponsiveContainer = dyn(() => import("recharts").then(m => m.ResponsiveContainer), { ssr: false }) as any;
export const BarChart = dyn(() => import("recharts").then(m => m.BarChart), { ssr: false }) as any;
export const Bar = dyn(() => import("recharts").then(m => m.Bar), { ssr: false }) as any;
export const XAxis = dyn(() => import("recharts").then(m => m.XAxis), { ssr: false }) as any;
export const YAxis = dyn(() => import("recharts").then(m => m.YAxis), { ssr: false }) as any;
export const CartesianGrid = dyn(() => import("recharts").then(m => m.CartesianGrid), { ssr: false }) as any;
export const PieChart = dyn(() => import("recharts").then(m => m.PieChart), { ssr: false }) as any;
export const Pie = dyn(() => import("recharts").then(m => m.Pie), { ssr: false }) as any;
export const Cell = dyn(() => import("recharts").then(m => m.Cell), { ssr: false }) as any;
