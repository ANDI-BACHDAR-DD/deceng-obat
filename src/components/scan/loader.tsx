"use client";

import dynamic from "next/dynamic";
import { Outline } from "@/components/care/loader";

export const ScannerLoader = dynamic(() => import("./scanner").then((module) => module.Scanner), { ssr: false, loading: () => <Outline title="Pindai etiket obat" /> });
