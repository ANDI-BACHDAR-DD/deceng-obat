"use client";

import dynamic from "next/dynamic";
import { Outline } from "@/components/care/loader";

export const CalculatorLoader = dynamic(() => import("./calculator").then((module) => module.Calculator), { ssr: false, loading: () => <Outline title="Takaran sirup anak" /> });
