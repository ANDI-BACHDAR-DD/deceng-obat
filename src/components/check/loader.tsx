"use client";

import dynamic from "next/dynamic";
import { Outline } from "@/components/care/loader";

export const CheckerLoader = dynamic(() => import("./checker").then((module) => module.Checker), { ssr: false, loading: () => <Outline title="Cek interaksi obat" /> });
