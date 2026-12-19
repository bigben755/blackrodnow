import React, { useCallback, useEffect, useState } from "react";
import { HandHeart, Plus, Pencil, Pause, Play, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useApp } from "@/context/AppContext";
import { VolunteerFormDialog } from "@/components/VolunteerFormDialog";

const STATUS = {
    approved: { label: "Live", cls: "bg-secondary text-secondary-foreground" },
    pending: { label: "Awaiting approval", cls: "bg-amber-100 text-amber-800" },
    paused: { label: "Paused", cls: "bg-muted text-muted-foreground" },
    rejected: { label: "Not approved", cls: "bg-red-100 text-red-700" },
};

const today = () => new Date().toISOString().slice(0, 10);

const statusOf = (opp) => {
    if ((opp.status || "approved") === "approved" && opp.closing_date && opp.closing_date < today()) {
        return { label: "Closed", cls: "bg-muted text-muted-foreground" };
    }
    return STATUS[opp.status || "approved"] || STATUS.approved;
};

const errMsg = (e, fallback) => e?.response?.data?.detail || fallback;

const VolunteerRow = ({ opp, onEdit, onToggle, onRemove }) => {
    const st = statusOf(opp);
    const paused = opp.status === "paused";
    const btn = "inline-flex items-center gap-1 px-3 py-2 rounded-full border border-border text-xs font-semibold hover:bg-muted transition-colors";
    return (
        <div data-testid={`dash-volunteer-${opp.id}`} className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center gap-4">
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-display font-bold text-base">{opp.title}</h3>
                    <span data-testid={`dash-volunteer-status-${opp.id}`} className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${st.cls}`}>{st.label}</span>
                </div>
                <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{opp.description}</p>
                <p className="text-xs text-muted-foreground mt-1">
                    {[opp.time, opp.location, opp.closing_date && `Closes ${new Date(opp.closing_date).toLocaleDateString("en-GB")}`].filter(Boolean).join(" · ")}
                </p>
            </div>
            <div className="flex gap-2 flex-wrap">
                <button type="button" className={btn} onClick={() => onEdit(opp)} data-testid={`dash-volunteer-edit-${opp.id}`}><Pencil className="h-3.5 w-3.5" /> Edit</button>
                {opp.status !== "rejected" && (
                    <button type="button" className={btn} onClick={() => onToggle(opp)} data-testid={`dash-volunteer-toggle-${opp.id}`}>
                        {paused ? <><Play className="h-3.5 w-3.5" /> Resume</> : <><Pause className="h-3.5 w-3.5" /> Pause</>}
                    </button>
                )}
                <button type="button" className={`${btn} text-red-600`} onClick={() => onRemove(opp)} data-testid={`dash-volunteer-remove-${opp.id}`}><Trash2 className="h-3.5 w-3.5" /> Remove</button>
            </div>
        </div>
    );
};

export const OrgVolunteeringPanel = ({ slug }) => {
    const { refresh } = useApp();
    const [items, setItems] = useState([]);
    const [editing, setEditing] = useState(null);
    const [busy, setBusy] = useState(false);

    const load = useCallback(() => {
        if (!slug) return;
        api.orgVolunteers(slug).then(setItems).catch(() => setItems([]));
    }, [slug]);
    useEffect(load, [load]);

    const after = () => { load(); refresh?.(); };

    const save = async (form) => {
        setBusy(true);
        try {
            if (editing?.id) {
                const updated = await api.updateVolunteer(editing.id, form, slug);
                toast.success(editing.status === "rejected" && updated.status === "pending" ? "Resubmitted for approval" : "Opportunity updated");
            } else {
                const created = await api.createVolunteer({ ...form, orgSlug: slug });
                toast.success(created.status === "pending" ? "Sent for approval" : "Opportunity published", {
                    description: created.status === "pending" ? "It will go live once Blackrod Now approves it." : "It's now on your page and the volunteering page.",
                });
            }
            setEditing(null);
            after();
        } catch (e) {
            toast.error(errMsg(e, "Could not save the opportunity"));
        } finally {
            setBusy(false);
        }
    };

    const toggle = async (opp) => {
        try {
            const next = opp.status === "paused" ? "approved" : "paused";
            await api.updateVolunteer(opp.id, { status: next }, slug);
            toast.success(next === "paused" ? "Opportunity paused" : "Opportunity resumed");
            after();
        } catch (e) {
            toast.error(errMsg(e, "Could not update the opportunity"));
        }
    };

    const remove = async (opp) => {
        if (!window.confirm(`Remove “${opp.title}”? It will no longer appear anywhere on Blackrod Now.`)) return;
        try {
            await api.removeVolunteer(opp.id, slug);
            toast.success("Opportunity removed");
            after();
        } catch (e) {
            toast.error(errMsg(e, "Could not remove the opportunity"));
        }
    };

    return (
        <section className="mb-10" data-testid="org-volunteering-section">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-5">
                <div>
                    <span className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Volunteering</span>
                    <h2 className="font-display font-black text-2xl sm:text-3xl mt-2">Your volunteering opportunities</h2>
                    <p className="mt-1 text-sm text-muted-foreground">Shown on your organisation page and the Blackrod Now volunteering page.</p>
                </div>
                <button type="button" onClick={() => setEditing({})} data-testid="org-add-volunteer-btn" className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-primary text-primary-foreground text-sm font-semibold hover:scale-[1.03] transition-transform">
                    <Plus className="h-4 w-4" /> Add volunteering
                </button>
            </div>
            <div className="rounded-3xl border border-border bg-surface overflow-hidden">
                {items.length === 0 ? (
                    <div className="p-10 text-center" data-testid="org-volunteering-empty">
                        <HandHeart className="h-8 w-8 mx-auto text-muted-foreground" />
                        <h3 className="font-display font-bold text-lg mt-3">No volunteering opportunities yet</h3>
                        <p className="mt-1 text-sm text-muted-foreground">Looking for helpers, coaches or committee members? Add a role and local people can get in touch.</p>
                    </div>
                ) : (
                    <div className="divide-y divide-border">
                        {items.map((opp) => (
                            <VolunteerRow key={opp.id} opp={opp} onEdit={setEditing} onToggle={toggle} onRemove={remove} />
                        ))}
                    </div>
                )}
            </div>
            <VolunteerFormDialog open={!!editing} initial={editing} busy={busy} onClose={() => setEditing(null)} onSave={save} />
        </section>
    );
};
