import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { Megaphone } from "lucide-react";
import { api } from "@/lib/api";
import { useApp } from "@/context/AppContext";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

const DISMISSED_REVISION_KEY = "bn-site-popup-dismissed-revision";
const SETTINGS_POLL_MS = 30000;

function revisionKey(settings) {
    const value = Number(settings?.popup_revision || 0);
    return String(Number.isFinite(value) ? value : 0);
}

export default function SiteAnnouncementPopup() {
    const { siteSettings, setSiteSettings } = useApp();
    const location = useLocation();
    const [open, setOpen] = useState(false);

    const isAdminArea = useMemo(
        () =>
            location.pathname === "/admin" ||
            location.pathname.startsWith("/admin/"),
        [location.pathname]
    );

    const active = Boolean(
        siteSettings?.popup_enabled &&
        String(siteSettings?.popup_message || "").trim()
    );

    const refreshSettings = useCallback(async () => {
        try {
            const latest = await api.getSiteSettings();

            if (latest) {
                setSiteSettings(latest);
            }
        } catch {
            // Do not interrupt the visitor if a background settings refresh fails.
        }
    }, [setSiteSettings]);

    useEffect(() => {
        refreshSettings();

        const intervalId = window.setInterval(
            refreshSettings,
            SETTINGS_POLL_MS
        );

        const onFocus = () => refreshSettings();

        const onVisibilityChange = () => {
            if (document.visibilityState === "visible") {
                refreshSettings();
            }
        };

        window.addEventListener("focus", onFocus);

        document.addEventListener(
            "visibilitychange",
            onVisibilityChange
        );

        return () => {
            window.clearInterval(intervalId);

            window.removeEventListener(
                "focus",
                onFocus
            );

            document.removeEventListener(
                "visibilitychange",
                onVisibilityChange
            );
        };
    }, [refreshSettings]);

    useEffect(() => {
        if (isAdminArea || !active) {
            setOpen(false);
            return;
        }

        const currentRevision = revisionKey(siteSettings);

        let dismissedRevision = "";

        try {
            dismissedRevision =
                window.sessionStorage.getItem(
                    DISMISSED_REVISION_KEY
                ) || "";
        } catch {
            dismissedRevision = "";
        }

        setOpen(
            dismissedRevision !== currentRevision
        );
    }, [
        isAdminArea,
        active,
        siteSettings?.popup_revision,
        siteSettings?.popup_title,
        siteSettings?.popup_message,
    ]);

    const dismiss = useCallback(() => {
        try {
            window.sessionStorage.setItem(
                DISMISSED_REVISION_KEY,
                revisionKey(siteSettings)
            );
        } catch {
            // Session storage can be unavailable in some privacy modes.
        }

        setOpen(false);
    }, [siteSettings]);

    if (isAdminArea || !active) {
        return null;
    }

    const title =
        String(
            siteSettings?.popup_title || ""
        ).trim() || "Blackrod Now";

    const message = String(
        siteSettings?.popup_message || ""
    ).trim();

    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                if (nextOpen) {
                    setOpen(true);
                } else {
                    dismiss();
                }
            }}
        >
            <DialogContent
                className="overflow-hidden border-0 p-0 shadow-2xl sm:max-w-lg"
                data-testid="site-announcement-popup"
            >
                <div className="h-2 bg-[#D5FF00]" />

                <div className="p-6 sm:p-7">
                    <div className="mb-5 flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                            <Megaphone className="h-5 w-5" />
                        </div>

                        <div>
                            <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-primary">
                                Blackrod Now
                            </div>

                            <DialogHeader className="space-y-0 text-left">
                                <DialogTitle className="mt-1 text-xl font-extrabold leading-tight">
                                    {title}
                                </DialogTitle>
                            </DialogHeader>
                        </div>
                    </div>

                    <div className="whitespace-pre-wrap text-sm leading-6 text-foreground/85 sm:text-[15px]">
                        {message}
                    </div>

                    <div className="mt-6 flex justify-end">
                        <button
                            type="button"
                            onClick={dismiss}
                            className="inline-flex items-center justify-center rounded-full bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground transition hover:opacity-90"
                        >
                            Close
                        </button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}