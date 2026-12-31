"use client";

import dynamic from "next/dynamic";
import { Outline } from "@/components/care/loader";

export const AccountLoader = dynamic(() => import("./account-view").then((module) => module.AccountView), { ssr: false, loading: () => <Outline title="Satu jadwal di beberapa HP" /> });
export const CallbackLoader = dynamic(() => import("./callback").then((module) => module.Callback), { ssr: false });
