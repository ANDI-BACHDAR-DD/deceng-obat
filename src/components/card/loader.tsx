"use client";

import dynamic from "next/dynamic";
import { Outline } from "@/components/care/loader";

export const EmergencyLoader = dynamic(() => import("./emergency").then((module) => module.Emergency), { ssr: false, loading: () => <Outline title="Kartu obat darurat" /> });
