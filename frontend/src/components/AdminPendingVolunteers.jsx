import React, { useCallback, useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useApp } from "@/context/AppContext";

export const AdminPendingVolunteers = ({ hideWhenEmpty = false, className = "mt-10" }) => {
    const { orgs, refresh } = useApp();
    const [items, setItems] = useState([]);
    const load = useCallback(() => {
        api.adminPendingVolunteers().then(setItems).catch(() => setItems([]));
    }, []);
    useEffect(load, [load]);
    const orgName = (slug) => orgs.find((o) => o.slug === slug)?.name || slug;

    const review = async (id, status) => {
        try {
            await api.reviewVolunteer(id, status);
            toast.success(status === "approved" ? "Volunteering opportunity approved" : "Volunteering opportunity rejected");
            load();
            refresh?.();
        } catch (e) {
            toast.error(e?.response?.data?.detail || "Could not review the opportunity");
        }
    };

    if (hideWhenEmpty && items.length === 0) return null;

    return (
        <section className={className} data-testid={hideWhenEmpty ? "control-centre-pending-volunteers" : "admin-pending-volunteers"}>
            <h2 className="font-display font-bold text-xl mb-3">Pending volunteering <span className="text-muted-foreground text-base">({items.length})</span></h2>
            {items.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-border p-6 text-sm text-muted-foreground">No volunteering opportunities waiting for approval.</div>
            ) : (
                <div className="grid gap-3">
                    {items.map((v) => (
                        <div key={v.id} data-testid={`admin-volunteer-${v.id}`} className="rounded-3xl border border-border bg-surface p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                            <div className="flex-1">
                                <span className="text-[10px] font-bold tracking-wider uppercase text-muted-foreground">{orgName(v.orgSlug)}</span>
                                <h3 className="font-display font-bold text-lg mt-1">{v.title}</h3>
                                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{v.description}</p>
                            </div>
                            <div className="flex gap-2">
                                <button data-testid={`approve-volunteer-${v.id}`} onClick={() => review(v.id, "approved")} className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-secondary text-secondary-foreground font-semibold text-xs"><Check className="h-3.5 w-3.5" /> Approve</button>
                                <button data-testid={`reject-volunteer-${v.id}`} onClick={() => review(v.id, "rejected")} className="inline-flex items-center gap-1 px-4 py-2 rounded-full border-2 border-foreground font-semibold text-xs"><X className="h-3.5 w-3.5" /> Reject</button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
};
